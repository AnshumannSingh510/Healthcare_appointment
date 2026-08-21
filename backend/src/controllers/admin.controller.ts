import { Response, NextFunction } from 'express';
import { prisma } from '../config/prisma';
import { hashPassword } from '../utils/helpers';
import { ReminderCronService } from '../services/reminder-cron.service';
import { SlotLockService } from '../services/slot-lock.service';
import { AuthenticatedRequest } from '../types';

export class AdminController {
  /**
   * Comprehensive Clinic Overview Analytics & Statistics
   */
  static async getAnalytics(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const [
        totalAppointments,
        completedAppointments,
        cancelledAppointments,
        totalPatients,
        totalDoctors,
        urgencyCounts,
        recentAppointments,
        notificationStats,
      ] = await Promise.all([
        prisma.appointment.count(),
        prisma.appointment.count({ where: { status: 'COMPLETED' } }),
        prisma.appointment.count({ where: { status: { in: ['CANCELLED', 'CANCELLED_DOCTOR_LEAVE'] } } }),
        prisma.user.count({ where: { role: 'PATIENT' } }),
        prisma.user.count({ where: { role: 'DOCTOR' } }),
        prisma.appointment.groupBy({
          by: ['urgencyLevel'],
          _count: { urgencyLevel: true },
        }),
        prisma.appointment.findMany({
          take: 8,
          orderBy: { createdAt: 'desc' },
          include: {
            patient: { select: { name: true, email: true } },
            doctor: { select: { name: true, doctorProfile: { select: { specialization: true } } } },
          },
        }),
        prisma.notificationQueue.groupBy({
          by: ['status'],
          _count: { status: true },
        }),
      ]);

      // Calculate estimated consultation revenue
      const completedList = await prisma.appointment.findMany({
        where: { status: 'COMPLETED' },
        include: { doctor: { include: { doctorProfile: true } } },
      });
      const totalRevenue = completedList.reduce(
        (sum, a) => sum + (a.doctor.doctorProfile?.consultationFee || 50),
        0
      );

      res.json({
        success: true,
        stats: {
          totalAppointments,
          completedAppointments,
          cancelledAppointments,
          totalPatients,
          totalDoctors,
          totalRevenue,
          completionRate: totalAppointments > 0 ? Math.round((completedAppointments / totalAppointments) * 100) : 0,
          urgencyBreakdown: {
            HIGH: urgencyCounts.find((u) => u.urgencyLevel === 'HIGH')?._count.urgencyLevel || 0,
            MEDIUM: urgencyCounts.find((u) => u.urgencyLevel === 'MEDIUM')?._count.urgencyLevel || 0,
            LOW: urgencyCounts.find((u) => u.urgencyLevel === 'LOW')?._count.urgencyLevel || 0,
          },
          notificationBreakdown: {
            SENT: notificationStats.find((n) => n.status === 'SENT')?._count.status || 0,
            FAILED: notificationStats.find((n) => n.status === 'FAILED')?._count.status || 0,
            PENDING: notificationStats.find((n) => n.status === 'PENDING')?._count.status || 0,
          },
        },
        recentAppointments,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get all appointments with filters
   */
  static async getAllAppointments(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { status, urgency, doctorId, date } = req.query;

      const whereClause: any = {};
      if (status && typeof status === 'string' && status !== 'ALL') whereClause.status = status;
      if (urgency && typeof urgency === 'string' && urgency !== 'ALL') whereClause.urgencyLevel = urgency;
      if (doctorId && typeof doctorId === 'string') whereClause.doctorId = doctorId;
      if (date && typeof date === 'string') whereClause.appointmentDate = date;

      const appointments = await prisma.appointment.findMany({
        where: whereClause,
        include: {
          patient: { select: { id: true, name: true, email: true, phone: true } },
          doctor: { select: { id: true, name: true, email: true, doctorProfile: true } },
          prescriptions: true,
        },
        orderBy: [{ appointmentDate: 'desc' }, { startTime: 'desc' }],
      });

      res.json({
        success: true,
        appointments: appointments.map((a) => ({
          ...a,
          suggestedQuestions: a.suggestedQuestions ? JSON.parse(a.suggestedQuestions) : [],
        })),
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin onboarding a new doctor
   */
  static async createDoctor(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const {
        email,
        password,
        name,
        phone,
        specialization,
        experienceYears,
        consultationFee,
        bio,
        slotDurationMinutes,
        workingDays,
        startHour,
        endHour,
      } = req.body;

      if (!email || !password || !name || !specialization) {
        res.status(400).json({ success: false, message: 'Email, password, name, and specialization are required.' });
        return;
      }

      const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
      if (existing) {
        res.status(409).json({ success: false, message: 'User with this email already exists.' });
        return;
      }

      const passwordHash = await hashPassword(password);

      const doctor = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: email.toLowerCase(),
            passwordHash,
            name,
            phone,
            role: 'DOCTOR',
          },
        });

        const profile = await tx.doctorProfile.create({
          data: {
            userId: user.id,
            specialization,
            experienceYears: Number(experienceYears) || 5,
            consultationFee: Number(consultationFee) || 50,
            bio: bio || `Specialist in ${specialization}`,
            slotDurationMinutes: Number(slotDurationMinutes) || 30,
            workingDays: Array.isArray(workingDays) ? workingDays.join(',') : (workingDays || 'Monday,Tuesday,Wednesday,Thursday,Friday'),
            startHour: startHour || '09:00',
            endHour: endHour || '17:00',
            isAcceptingNewPatients: true,
          },
        });

        return { user, profile };
      });

      res.status(201).json({
        success: true,
        message: 'Doctor account created successfully.',
        doctor: {
          id: doctor.user.id,
          name: doctor.user.name,
          email: doctor.user.email,
          role: doctor.user.role,
          doctorProfile: doctor.profile,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get notification queue audit log
   */
  static async getNotificationLogs(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const logs = await prisma.notificationQueue.findMany({
        take: 50,
        orderBy: { createdAt: 'desc' },
      });

      res.json({
        success: true,
        logs: logs.map((l) => ({
          ...l,
          metadata: l.metadataJson ? JSON.parse(l.metadataJson) : null,
        })),
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get system audit logs
   */
  static async getAuditLogs(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const logs = await prisma.auditLog.findMany({
        take: 50,
        orderBy: { createdAt: 'desc' },
        include: { actor: { select: { name: true, email: true, role: true } } },
      });

      res.json({
        success: true,
        logs: logs.map((l) => ({
          ...l,
          details: l.details ? JSON.parse(l.details) : null,
        })),
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Manually trigger background jobs for instant evaluation
   */
  static async triggerCronJob(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { jobName } = req.params;

      let result: any = {};
      if (jobName === 'medication-reminders') {
        result = await ReminderCronService.processMedicationReminders();
      } else if (jobName === 'appointment-reminders') {
        result = await ReminderCronService.processAppointmentReminders();
      } else if (jobName === 'retry-notifications') {
        result = await ReminderCronService.processFailedNotificationRetries();
      } else if (jobName === 'slot-cleanup') {
        const cleaned = await SlotLockService.cleanupExpiredHolds();
        result = { cleanedSlotHolds: cleaned };
      } else {
        res.status(400).json({ success: false, message: 'Unknown job name.' });
        return;
      }

      res.json({
        success: true,
        message: `Cron job '${jobName}' triggered successfully.`,
        result,
      });
    } catch (error) {
      next(error);
    }
  }
}
