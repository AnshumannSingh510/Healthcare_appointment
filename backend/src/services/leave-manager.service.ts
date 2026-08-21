import { prisma } from '../config/prisma';
import { EmailService } from './email.service';

export interface LeaveConflictSummary {
  leaveId: string;
  doctorId: string;
  doctorName: string;
  startDate: string;
  endDate: string;
  conflictingAppointmentsCount: number;
  conflictingAppointments: Array<{
    id: string;
    appointmentDate: string;
    startTime: string;
    patientName: string;
    patientEmail: string;
  }>;
  notificationsEnqueued: number;
}

export class LeaveManagerService {
  /**
   * Preview conflicting appointments without applying leave
   */
  static async previewLeaveConflicts(
    doctorId: string,
    startDate: string,
    endDate: string
  ) {
    if (startDate > endDate) {
      throw { statusCode: 400, message: 'Start date cannot be after end date.' };
    }

    const conflictingAppointments = await prisma.appointment.findMany({
      where: {
        doctorId,
        appointmentDate: { gte: startDate, lte: endDate },
        status: { in: ['CONFIRMED', 'PENDING'] },
      },
      include: {
        patient: { select: { id: true, name: true, email: true, phone: true } },
      },
      orderBy: [{ appointmentDate: 'asc' }, { startTime: 'asc' }],
    });

    return {
      conflictsCount: conflictingAppointments.length,
      conflicts: conflictingAppointments.map((a) => ({
        id: a.id,
        appointmentDate: a.appointmentDate,
        startTime: a.startTime,
        endTime: a.endTime,
        patientName: a.patient.name,
        patientEmail: a.patient.email,
        patientPhone: a.patient.phone,
        urgencyLevel: a.urgencyLevel,
      })),
    };
  }

  /**
   * Apply doctor leave and automatically resolve conflicts by cancelling
   * overlapping appointments and notifying affected patients.
   */
  static async applyAndResolveDoctorLeave(
    doctorId: string,
    startDate: string,
    endDate: string,
    reason?: string,
    appliedByUserId?: string
  ): Promise<LeaveConflictSummary> {
    if (startDate > endDate) {
      throw { statusCode: 400, message: 'Start date cannot be after end date.' };
    }

    // 1. Verify doctor exists
    const doctor = await prisma.user.findFirst({
      where: { id: doctorId, role: 'DOCTOR' },
      include: { doctorProfile: true },
    });

    if (!doctor) {
      throw { statusCode: 404, message: 'Doctor not found.' };
    }

    // 2. Check for overlapping existing approved leaves
    const overlapping = await prisma.doctorLeave.findFirst({
      where: {
        doctorId,
        status: 'APPROVED',
        OR: [
          { startDate: { lte: endDate }, endDate: { gte: startDate } },
        ],
      },
    });

    if (overlapping) {
      throw {
        statusCode: 400,
        message: `An approved leave already exists for this doctor between ${overlapping.startDate} and ${overlapping.endDate}.`,
      };
    }

    // 3. Find all conflicting active appointments
    const conflictingAppointments = await prisma.appointment.findMany({
      where: {
        doctorId,
        appointmentDate: { gte: startDate, lte: endDate },
        status: { in: ['CONFIRMED', 'PENDING'] },
      },
      include: {
        patient: { select: { id: true, name: true, email: true } },
      },
    });

    // 4. Create DoctorLeave and update appointments inside a transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create leave record
      const leave = await tx.doctorLeave.create({
        data: {
          doctorId,
          startDate,
          endDate,
          reason,
          status: 'APPROVED',
          conflictResolved: true,
        },
      });

      // Update conflicting appointments status
      if (conflictingAppointments.length > 0) {
        await tx.appointment.updateMany({
          where: {
            id: { in: conflictingAppointments.map((a) => a.id) },
          },
          data: {
            status: 'CANCELLED_DOCTOR_LEAVE',
            cancellationReason: `Doctor marked on leave (${startDate} to ${endDate}): ${reason || 'Scheduled absence'}`,
          },
        });
      }

      // Record Audit Log
      await tx.auditLog.create({
        data: {
          actorId: appliedByUserId || doctorId,
          actorRole: 'SYSTEM_LEAVE_MANAGER',
          action: 'DOCTOR_LEAVE_APPROVED_WITH_CONFLICTS',
          entityType: 'DoctorLeave',
          entityId: leave.id,
          details: JSON.stringify({
            doctorId,
            doctorName: doctor.name,
            startDate,
            endDate,
            conflictsCount: conflictingAppointments.length,
            affectedAppointments: conflictingAppointments.map((a) => a.id),
          }),
        },
      });

      return leave;
    });

    // 5. Asynchronously trigger high-priority patient email notifications
    let notificationsEnqueued = 0;
    for (const appt of conflictingAppointments) {
      try {
        await EmailService.sendDoctorLeaveConflictAlert({
          id: appt.id,
          appointmentDate: appt.appointmentDate,
          startTime: appt.startTime,
          patient: { name: appt.patient.name, email: appt.patient.email },
          doctor: { name: doctor.name, specialization: doctor.doctorProfile?.specialization },
          reason,
        });
        notificationsEnqueued++;
      } catch (err: any) {
        console.error(`[LeaveManager] Failed to notify patient ${appt.patient.email}:`, err.message);
      }
    }

    return {
      leaveId: result.id,
      doctorId,
      doctorName: doctor.name,
      startDate,
      endDate,
      conflictingAppointmentsCount: conflictingAppointments.length,
      conflictingAppointments: conflictingAppointments.map((a) => ({
        id: a.id,
        appointmentDate: a.appointmentDate,
        startTime: a.startTime,
        patientName: a.patient.name,
        patientEmail: a.patient.email,
      })),
      notificationsEnqueued,
    };
  }
}
