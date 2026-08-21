import { prisma } from '../config/prisma';
import { generateTimeSlots, isDateTodayOrFuture } from '../utils/helpers';
import { SlotLockService } from './slot-lock.service';
import { LLMService } from './llm.service';
import { EmailService } from './email.service';
import { GoogleCalendarService, CalendarEventPayload } from './google-calendar.service';
import { TimeSlot } from '../types';

export interface BookAppointmentInput {
  patientId: string;
  doctorId: string;
  appointmentDate: string; // YYYY-MM-DD
  startTime: string;       // HH:mm
  symptoms: string;
  symptomsMetadata?: {
    duration?: string;
    severity?: string;
    allergies?: string;
    priorTreatments?: string;
  };
  holdToken?: string;
}

export class AppointmentService {
  /**
   * Calculate real-time available time slots for a doctor on a specific date
   */
  static async getDoctorAvailableSlots(
    doctorId: string,
    date: string,
    requestingPatientId?: string
  ): Promise<{
    date: string;
    doctorId: string;
    doctorName: string;
    isDoctorOnLeave: boolean;
    isWorkingDay: boolean;
    slotDurationMinutes: number;
    slots: TimeSlot[];
  }> {
    const doctor = await prisma.user.findFirst({
      where: { id: doctorId, role: 'DOCTOR' },
      include: { doctorProfile: true },
    });

    if (!doctor || !doctor.doctorProfile) {
      throw { statusCode: 404, message: 'Doctor not found.' };
    }

    const profile = doctor.doctorProfile;

    // Check if doctor is on approved leave
    const leave = await prisma.doctorLeave.findFirst({
      where: {
        doctorId,
        status: 'APPROVED',
        startDate: { lte: date },
        endDate: { gte: date },
      },
    });

    if (leave) {
      return {
        date,
        doctorId,
        doctorName: doctor.name,
        isDoctorOnLeave: true,
        isWorkingDay: false,
        slotDurationMinutes: profile.slotDurationMinutes,
        slots: [],
      };
    }

    // Check if day of week is a working day
    const dayOfWeek = new Date(`${date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long' });
    const workingDaysArray = profile.workingDays.split(',').map((d) => d.trim().toLowerCase());
    const isWorkingDay = workingDaysArray.includes(dayOfWeek.toLowerCase());

    if (!isWorkingDay) {
      return {
        date,
        doctorId,
        doctorName: doctor.name,
        isDoctorOnLeave: false,
        isWorkingDay: false,
        slotDurationMinutes: profile.slotDurationMinutes,
        slots: [],
      };
    }

    // Generate full base slots for doctor's working hours
    const baseSlots = generateTimeSlots(
      profile.startHour,
      profile.endHour,
      profile.slotDurationMinutes
    );

    // Fetch existing booked appointments
    const bookedAppointments = await prisma.appointment.findMany({
      where: {
        doctorId,
        appointmentDate: date,
        status: { in: ['CONFIRMED', 'PENDING', 'IN_PROGRESS'] },
      },
      select: { startTime: true },
    });
    const bookedSet = new Set(bookedAppointments.map((a) => a.startTime));

    // Fetch active slot holds
    const now = new Date();
    const activeHolds = await prisma.slotHold.findMany({
      where: {
        doctorId,
        appointmentDate: date,
        status: 'ACTIVE',
        expiresAt: { gt: now },
      },
    });
    const holdMap = new Map(activeHolds.map((h) => [h.startTime, h]));

    // Map each slot
    const slots: TimeSlot[] = baseSlots.map((slot) => {
      if (bookedSet.has(slot.startTime)) {
        return {
          startTime: slot.startTime,
          endTime: slot.endTime,
          status: 'BOOKED',
        };
      }

      const hold = holdMap.get(slot.startTime);
      if (hold) {
        const isCurrentUser = requestingPatientId && hold.patientId === requestingPatientId;
        return {
          startTime: slot.startTime,
          endTime: slot.endTime,
          status: isCurrentUser ? 'AVAILABLE' : 'HELD',
          holdExpiresAt: hold.expiresAt.toISOString(),
          isCurrentUserHold: !!isCurrentUser,
        };
      }

      return {
        startTime: slot.startTime,
        endTime: slot.endTime,
        status: 'AVAILABLE',
      };
    });

    return {
      date,
      doctorId,
      doctorName: doctor.name,
      isDoctorOnLeave: false,
      isWorkingDay: true,
      slotDurationMinutes: profile.slotDurationMinutes,
      slots,
    };
  }

  /**
   * Concurrency-safe appointment booking with AI Pre-visit Triage
   */
  static async bookAppointment(input: BookAppointmentInput) {
    if (!isDateTodayOrFuture(input.appointmentDate)) {
      throw { statusCode: 400, message: 'Appointment date must be today or in the future.' };
    }

    // 1. Fetch Doctor details & verify
    const doctor = await prisma.user.findFirst({
      where: { id: input.doctorId, role: 'DOCTOR' },
      include: { doctorProfile: true },
    });

    if (!doctor || !doctor.doctorProfile) {
      throw { statusCode: 404, message: 'Doctor not found.' };
    }

    // 2. Fetch Patient details
    const patient = await prisma.user.findFirst({
      where: { id: input.patientId, role: 'PATIENT' },
    });

    if (!patient) {
      throw { statusCode: 404, message: 'Patient not found.' };
    }

    // 3. Compute slot end time
    const [startH, startM] = input.startTime.split(':').map(Number);
    const endMinutes = startH * 60 + startM + doctor.doctorProfile.slotDurationMinutes;
    const endHourStr = String(Math.floor(endMinutes / 60)).padStart(2, '0');
    const endMinStr = String(endMinutes % 60).padStart(2, '0');
    const endTime = `${endHourStr}:${endMinStr}`;

    // 4. Verify Hold Lock
    const isHoldValid = await SlotLockService.validateHold(
      input.doctorId,
      input.appointmentDate,
      input.startTime,
      input.patientId,
      input.holdToken
    );

    if (!isHoldValid) {
      throw {
        statusCode: 409,
        message: 'This slot is currently held by another patient. Please select another slot.',
        code: 'SLOT_HELD_BY_OTHER',
      };
    }

    // 5. Generate AI Pre-Visit Triage Summary
    const preVisitAnalysis = await LLMService.generatePreVisitSummary(
      input.symptoms,
      input.symptomsMetadata
    );

    // 6. Execute atomic DB transaction
    const appointment = await prisma.$transaction(async (tx) => {
      // Check leave inside transaction
      const leave = await tx.doctorLeave.findFirst({
        where: {
          doctorId: input.doctorId,
          status: 'APPROVED',
          startDate: { lte: input.appointmentDate },
          endDate: { gte: input.appointmentDate },
        },
      });

      if (leave) {
        throw { statusCode: 400, message: 'Doctor is on scheduled leave on this date.' };
      }

      // Check existing booking inside transaction
      const existing = await tx.appointment.findFirst({
        where: {
          doctorId: input.doctorId,
          appointmentDate: input.appointmentDate,
          startTime: input.startTime,
          status: { in: ['CONFIRMED', 'PENDING', 'IN_PROGRESS'] },
        },
      });

      if (existing) {
        throw {
          statusCode: 409,
          message: 'Conflict: This slot has already been booked by another patient.',
          code: 'DUPLICATE_SLOT_CONFLICT',
        };
      }

      // Create Appointment record
      const createdAppt = await tx.appointment.create({
        data: {
          patientId: input.patientId,
          doctorId: input.doctorId,
          appointmentDate: input.appointmentDate,
          startTime: input.startTime,
          endTime,
          status: 'CONFIRMED',
          symptoms: input.symptoms,
          symptomsMetadata: input.symptomsMetadata ? JSON.stringify(input.symptomsMetadata) : null,
          preVisitSummary: preVisitAnalysis.chiefComplaint,
          urgencyLevel: preVisitAnalysis.urgencyLevel,
          suggestedQuestions: JSON.stringify(preVisitAnalysis.suggestedQuestions),
          llmPreVisitGeneratedAt: new Date(),
        },
      });

      // Convert slot hold
      if (input.holdToken) {
        await tx.slotHold.updateMany({
          where: { holdToken: input.holdToken },
          data: { status: 'CONVERTED' },
        });
      } else {
        await tx.slotHold.updateMany({
          where: {
            doctorId: input.doctorId,
            appointmentDate: input.appointmentDate,
            startTime: input.startTime,
            patientId: input.patientId,
            status: 'ACTIVE',
          },
          data: { status: 'CONVERTED' },
        });
      }

      // Record Audit Log
      await tx.auditLog.create({
        data: {
          actorId: input.patientId,
          actorRole: 'PATIENT',
          action: 'APPOINTMENT_BOOKED',
          entityType: 'Appointment',
          entityId: createdAppt.id,
          details: JSON.stringify({
            doctorId: input.doctorId,
            date: input.appointmentDate,
            startTime: input.startTime,
            urgencyLevel: preVisitAnalysis.urgencyLevel,
          }),
        },
      });

      return createdAppt;
    });

    // 7. Generate Google Calendar web link
    const calEvent: CalendarEventPayload = {
      appointmentId: appointment.id,
      summary: `Consultation with ${doctor.name}`,
      description: `Appointment with ${doctor.name} (${doctor.doctorProfile.specialization}).\nUrgency: ${preVisitAnalysis.urgencyLevel}\nSymptoms: ${input.symptoms}`,
      startDate: input.appointmentDate,
      startTime: input.startTime,
      endTime,
      patientName: patient.name,
      patientEmail: patient.email,
      doctorName: doctor.name,
      doctorEmail: doctor.email,
    };

    const googleCalendarUrl = GoogleCalendarService.generateWebCalendarLink(calEvent);

    // 8. Send booking confirmation emails asynchronously
    EmailService.sendBookingConfirmation({
      id: appointment.id,
      appointmentDate: appointment.appointmentDate,
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      symptoms: appointment.symptoms,
      urgencyLevel: appointment.urgencyLevel,
      patient: { name: patient.name, email: patient.email },
      doctor: { name: doctor.name, email: doctor.email, doctorProfile: { specialization: doctor.doctorProfile.specialization } },
    }).catch((err) => console.error('[AppointmentService] Email confirmation failed:', err.message));

    return {
      appointment: {
        ...appointment,
        suggestedQuestions: preVisitAnalysis.suggestedQuestions,
      },
      preVisitAnalysis,
      googleCalendarUrl,
    };
  }

  /**
   * Cancel an appointment
   */
  static async cancelAppointment(appointmentId: string, actorId: string, reason?: string) {
    const appt = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        patient: true,
        doctor: { include: { doctorProfile: true } },
      },
    });

    if (!appt) {
      throw { statusCode: 404, message: 'Appointment not found.' };
    }

    const updated = await prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: 'CANCELLED',
        cancellationReason: reason || 'Cancelled by user',
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId,
        action: 'APPOINTMENT_CANCELLED',
        entityType: 'Appointment',
        entityId: appointmentId,
        details: JSON.stringify({ reason }),
      },
    });

    // Send cancellation notice
    const cancelHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #b91c1c;">Appointment Cancelled</h2>
        <p>Your appointment on <strong>${appt.appointmentDate} at ${appt.startTime}</strong> with <strong>${appt.doctor.name}</strong> has been cancelled.</p>
        ${reason ? `<p><strong>Reason:</strong> ${reason}</p>` : ''}
        <p>If you wish to rebook, please visit your CareFlow dashboard.</p>
      </div>
    `;

    EmailService.sendNotification({
      to: appt.patient.email,
      recipientName: appt.patient.name,
      subject: `Appointment Cancelled (${appt.appointmentDate})`,
      html: cancelHtml,
      type: 'APPOINTMENT_CANCELLED',
    }).catch(() => {});

    return updated;
  }
}
