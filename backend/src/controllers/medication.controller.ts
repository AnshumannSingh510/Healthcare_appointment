import { Response, NextFunction } from 'express';
import { prisma } from '../config/prisma';
import { AuthenticatedRequest } from '../types';
import { formatDateString } from '../utils/helpers';

export class MedicationController {
  /**
   * Get all active prescriptions for the logged-in patient
   */
  static async getPatientPrescriptions(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const patientId = req.user!.userId;

      const prescriptions = await prisma.prescription.findMany({
        where: { patientId },
        include: {
          doctor: {
            select: {
              id: true,
              name: true,
              doctorProfile: { select: { specialization: true } },
            },
          },
          appointment: {
            select: {
              id: true,
              appointmentDate: true,
              diagnosis: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      res.json({
        success: true,
        prescriptions,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get today's medication schedule and logs with adherence statistics
   */
  static async getSchedule(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const patientId = req.user!.userId;
      const targetDate = (req.query.date as string) || formatDateString(new Date());

      // Fetch or generate logs for active prescriptions on targetDate
      const activePrescriptions = await prisma.prescription.findMany({
        where: {
          patientId,
          isActive: true,
          startDate: { lte: targetDate },
          endDate: { gte: targetDate },
        },
        include: {
          doctor: { select: { name: true } },
        },
      });

      // Find existing logs for targetDate
      const existingLogs = await prisma.medicationLog.findMany({
        where: {
          patientId,
          scheduledDate: targetDate,
        },
        include: {
          prescription: {
            include: { doctor: { select: { name: true } } },
          },
        },
        orderBy: { scheduledSlot: 'asc' },
      });

      // Adherence calculation
      const totalDoses = existingLogs.length;
      const takenDoses = existingLogs.filter((l) => l.status === 'TAKEN').length;
      const adherenceRate = totalDoses > 0 ? Math.round((takenDoses / totalDoses) * 100) : 100;

      res.json({
        success: true,
        date: targetDate,
        totalDoses,
        takenDoses,
        adherenceRate,
        logs: existingLogs,
        activePrescriptions,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Mark a medication dose as TAKEN or SKIPPED
   */
  static async updateLogStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { logId } = req.params;
      const { status, notes } = req.body;
      const patientId = req.user!.userId;

      if (!['TAKEN', 'SKIPPED', 'PENDING'].includes(status)) {
        res.status(400).json({ success: false, message: 'Invalid status. Must be TAKEN, SKIPPED, or PENDING.' });
        return;
      }

      const log = await prisma.medicationLog.findUnique({
        where: { id: logId },
      });

      if (!log || log.patientId !== patientId) {
        res.status(404).json({ success: false, message: 'Medication log not found.' });
        return;
      }

      const updated = await prisma.medicationLog.update({
        where: { id: logId },
        data: {
          status,
          takenAt: status === 'TAKEN' ? new Date() : null,
          notes,
        },
        include: { prescription: true },
      });

      res.json({
        success: true,
        message: `Dose marked as ${status.toLowerCase()}.`,
        log: updated,
      });
    } catch (error) {
      next(error);
    }
  }
}
