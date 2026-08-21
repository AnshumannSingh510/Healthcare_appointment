import { Response, NextFunction } from 'express';
import { prisma } from '../config/prisma';
import { SlotLockService } from '../services/slot-lock.service';
import { AppointmentService } from '../services/appointment.service';
import { AuthenticatedRequest } from '../types';

export class AppointmentController {
  /**
   * Temporary 5-minute slot hold
   */
  static async holdSlot(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { doctorId, appointmentDate, startTime, endTime } = req.body;
      const patientId = req.user!.userId;

      if (!doctorId || !appointmentDate || !startTime) {
        res.status(400).json({ success: false, message: 'doctorId, appointmentDate, and startTime are required.' });
        return;
      }

      const holdResult = await SlotLockService.holdSlot(
        doctorId,
        appointmentDate,
        startTime,
        endTime || startTime,
        patientId
      );

      res.status(200).json({
        success: true,
        message: 'Slot held for 5 minutes during checkout.',
        ...holdResult,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Release active slot hold
   */
  static async releaseHold(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { holdToken } = req.body;
      const patientId = req.user!.userId;

      if (!holdToken) {
        res.status(400).json({ success: false, message: 'holdToken is required.' });
        return;
      }

      const released = await SlotLockService.releaseHold(holdToken, patientId);
      res.json({ success: true, released });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Book appointment with AI Pre-visit Triage
   */
  static async bookAppointment(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { doctorId, appointmentDate, startTime, symptoms, symptomsMetadata, holdToken } = req.body;
      const patientId = req.user!.userId;

      if (!doctorId || !appointmentDate || !startTime || !symptoms) {
        res.status(400).json({
          success: false,
          message: 'doctorId, appointmentDate, startTime, and symptoms are required.',
        });
        return;
      }

      const result = await AppointmentService.bookAppointment({
        patientId,
        doctorId,
        appointmentDate,
        startTime,
        symptoms,
        symptomsMetadata,
        holdToken,
      });

      res.status(201).json({
        success: true,
        message: 'Appointment successfully booked and confirmed!',
        ...result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get all appointments for logged-in Patient
   */
  static async getPatientAppointments(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const patientId = req.user!.userId;

      const appointments = await prisma.appointment.findMany({
        where: { patientId },
        include: {
          doctor: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              avatarUrl: true,
              doctorProfile: true,
            },
          },
          prescriptions: true,
        },
        orderBy: [{ appointmentDate: 'desc' }, { startTime: 'desc' }],
      });

      const formatted = appointments.map((appt) => ({
        ...appt,
        suggestedQuestions: appt.suggestedQuestions ? JSON.parse(appt.suggestedQuestions) : [],
        symptomsMetadata: appt.symptomsMetadata ? JSON.parse(appt.symptomsMetadata) : null,
      }));

      res.json({
        success: true,
        appointments: formatted,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get all appointments for logged-in Doctor
   */
  static async getDoctorAppointments(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const doctorId = req.user!.userId;
      const { date } = req.query;

      const whereClause: any = { doctorId };
      if (date && typeof date === 'string') {
        whereClause.appointmentDate = date;
      }

      const appointments = await prisma.appointment.findMany({
        where: whereClause,
        include: {
          patient: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              avatarUrl: true,
            },
          },
          prescriptions: true,
        },
        orderBy: [{ appointmentDate: 'asc' }, { startTime: 'asc' }],
      });

      const formatted = appointments.map((appt) => ({
        ...appt,
        suggestedQuestions: appt.suggestedQuestions ? JSON.parse(appt.suggestedQuestions) : [],
        symptomsMetadata: appt.symptomsMetadata ? JSON.parse(appt.symptomsMetadata) : null,
      }));

      res.json({
        success: true,
        appointments: formatted,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get single appointment details
   */
  static async getAppointmentById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;

      const appt = await prisma.appointment.findUnique({
        where: { id },
        include: {
          patient: true,
          doctor: { include: { doctorProfile: true } },
          prescriptions: true,
        },
      });

      if (!appt) {
        res.status(404).json({ success: false, message: 'Appointment not found.' });
        return;
      }

      // Check access permission
      const user = req.user!;
      if (user.role === 'PATIENT' && appt.patientId !== user.userId) {
        res.status(403).json({ success: false, message: 'Unauthorized' });
        return;
      }
      if (user.role === 'DOCTOR' && appt.doctorId !== user.userId) {
        res.status(403).json({ success: false, message: 'Unauthorized' });
        return;
      }

      res.json({
        success: true,
        appointment: {
          ...appt,
          suggestedQuestions: appt.suggestedQuestions ? JSON.parse(appt.suggestedQuestions) : [],
          symptomsMetadata: appt.symptomsMetadata ? JSON.parse(appt.symptomsMetadata) : null,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Cancel an appointment
   */
  static async cancelAppointment(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      const actorId = req.user!.userId;

      const cancelled = await AppointmentService.cancelAppointment(id, actorId, reason);

      res.json({
        success: true,
        message: 'Appointment cancelled successfully.',
        appointment: cancelled,
      });
    } catch (error) {
      next(error);
    }
  }
}
