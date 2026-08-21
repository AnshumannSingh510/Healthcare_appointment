import { Response, NextFunction } from 'express';
import { prisma } from '../config/prisma';
import { LeaveManagerService } from '../services/leave-manager.service';
import { AuthenticatedRequest } from '../types';

export class LeaveController {
  /**
   * Preview conflicting bookings before submitting leave
   */
  static async previewConflicts(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { doctorId, startDate, endDate } = req.body;
      const targetDoctorId = doctorId || (req.user?.role === 'DOCTOR' ? req.user.userId : null);

      if (!targetDoctorId || !startDate || !endDate) {
        res.status(400).json({ success: false, message: 'doctorId, startDate, and endDate are required.' });
        return;
      }

      const preview = await LeaveManagerService.previewLeaveConflicts(
        targetDoctorId,
        startDate,
        endDate
      );

      res.json({
        success: true,
        ...preview,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Apply doctor leave & auto-resolve conflicting bookings with patient alerts
   */
  static async applyLeave(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { doctorId, startDate, endDate, reason } = req.body;
      const targetDoctorId = doctorId || (req.user?.role === 'DOCTOR' ? req.user.userId : null);

      if (!targetDoctorId || !startDate || !endDate) {
        res.status(400).json({ success: false, message: 'doctorId, startDate, and endDate are required.' });
        return;
      }

      // Authorization check
      if (req.user?.role === 'DOCTOR' && req.user.userId !== targetDoctorId) {
        res.status(403).json({ success: false, message: 'Unauthorized to apply leave for another doctor.' });
        return;
      }

      const result = await LeaveManagerService.applyAndResolveDoctorLeave(
        targetDoctorId,
        startDate,
        endDate,
        reason,
        req.user?.userId
      );

      res.status(201).json({
        success: true,
        message: `Doctor leave approved. ${result.conflictingAppointmentsCount} conflicting appointments were automatically cancelled and patients notified.`,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get all leaves for a doctor
   */
  static async getDoctorLeaves(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { doctorId } = req.params;
      const targetDoctorId = doctorId || req.user?.userId;

      const leaves = await prisma.doctorLeave.findMany({
        where: { doctorId: targetDoctorId },
        orderBy: { startDate: 'desc' },
      });

      res.json({
        success: true,
        leaves,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get all clinic leaves (Admin)
   */
  static async getAllLeaves(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const leaves = await prisma.doctorLeave.findMany({
        include: {
          doctor: {
            select: { id: true, name: true, email: true, doctorProfile: true },
          },
        },
        orderBy: { startDate: 'desc' },
      });

      res.json({
        success: true,
        leaves,
      });
    } catch (error) {
      next(error);
    }
  }
}
