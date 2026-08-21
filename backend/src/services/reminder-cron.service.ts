import cron from 'node-cron';
import nodemailer from 'nodemailer';
import { prisma } from '../config/prisma';
import { config } from '../config/env';
import { formatDateString, getScheduleSlotsForFrequency } from '../utils/helpers';
import { EmailService } from './email.service';
import { SlotLockService } from './slot-lock.service';

export class ReminderCronService {
  private static isRunning = false;

  /**
   * Start all background cron workers
   */
  static startWorkers() {
    if (this.isRunning) return;
    this.isRunning = true;

    console.log('[ReminderCronService] Starting background cron workers...');

    // 1. Slot Hold Cleanup - every 1 minute
    cron.schedule('*/1 * * * *', async () => {
      try {
        const cleaned = await SlotLockService.cleanupExpiredHolds();
        if (cleaned > 0) {
          console.log(`[Cron:SlotCleanup] Expired ${cleaned} stale slot holds.`);
        }
      } catch (err: any) {
        console.error('[Cron:SlotCleanup Error]', err.message);
      }
    });

    // 2. Notification Retry Worker - every 2 minutes
    cron.schedule('*/2 * * * *', async () => {
      try {
        await this.processFailedNotificationRetries();
      } catch (err: any) {
        console.error('[Cron:NotificationRetry Error]', err.message);
      }
    });

    // 3. Medication Reminders Dispatcher - every 30 minutes
    cron.schedule('*/30 * * * *', async () => {
      try {
        await this.processMedicationReminders();
      } catch (err: any) {
        console.error('[Cron:MedicationReminders Error]', err.message);
      }
    });

    // 4. Appointment Pre-Visit Reminders - every hour
    cron.schedule('0 * * * *', async () => {
      try {
        await this.processAppointmentReminders();
      } catch (err: any) {
        console.error('[Cron:AppointmentReminders Error]', err.message);
      }
    });
  }

  /**
   * Process medication reminders for active prescriptions
   */
  static async processMedicationReminders(): Promise<{ processedCount: number; emailsSent: number }> {
    const today = formatDateString(new Date());
    const currentHour = new Date().getHours();

    let targetSlot: 'MORNING' | 'AFTERNOON' | 'EVENING' | 'NIGHT' = 'MORNING';
    if (currentHour >= 5 && currentHour < 12) targetSlot = 'MORNING';
    else if (currentHour >= 12 && currentHour < 17) targetSlot = 'AFTERNOON';
    else if (currentHour >= 17 && currentHour < 21) targetSlot = 'EVENING';
    else targetSlot = 'NIGHT';

    // Find all active prescriptions valid today
    const activePrescriptions = await prisma.prescription.findMany({
      where: {
        isActive: true,
        startDate: { lte: today },
        endDate: { gte: today },
      },
      include: {
        patient: { select: { id: true, name: true, email: true } },
      },
    });

    let processedCount = 0;
    let emailsSent = 0;

    for (const rx of activePrescriptions) {
      const scheduledSlots = getScheduleSlotsForFrequency(rx.frequency);
      if (!scheduledSlots.includes(targetSlot)) continue;

      // Upsert MedicationLog for today and target slot
      const existingLog = await prisma.medicationLog.findUnique({
        where: {
          unique_prescription_log: {
            prescriptionId: rx.id,
            scheduledDate: today,
            scheduledSlot: targetSlot,
          },
        },
      });

      if (!existingLog) {
        await prisma.medicationLog.create({
          data: {
            prescriptionId: rx.id,
            patientId: rx.patientId,
            scheduledDate: today,
            scheduledSlot: targetSlot,
            status: 'PENDING',
          },
        });
        processedCount++;

        // Send email reminder
        try {
          await EmailService.sendMedicationReminder({
            patient: rx.patient,
            medicationName: rx.medicationName,
            dosage: rx.dosage,
            frequency: rx.frequency,
            timing: rx.timing,
            instructions: rx.instructions,
          });
          emailsSent++;
        } catch (err: any) {
          console.error(`[MedicationCron] Failed email to ${rx.patient.email}:`, err.message);
        }
      }
    }

    return { processedCount, emailsSent };
  }

  /**
   * Process 24-hour and 2-hour appointment reminders
   */
  static async processAppointmentReminders(): Promise<{ remindersSent: number }> {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = formatDateString(tomorrow);

    // Find appointments tomorrow
    const upcomingTomorrow = await prisma.appointment.findMany({
      where: {
        appointmentDate: tomorrowStr,
        status: 'CONFIRMED',
      },
      include: {
        patient: true,
        doctor: { include: { doctorProfile: true } },
      },
    });

    let remindersSent = 0;
    for (const appt of upcomingTomorrow) {
      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
          <h2 style="color: #0284c7;">Reminder: Your Consultation Tomorrow</h2>
          <p>Hello <strong>${appt.patient.name}</strong>,</p>
          <p>This is a reminder that you have an appointment tomorrow with <strong>${appt.doctor.name}</strong>.</p>
          <div style="background-color: #f0f9ff; padding: 12px; border-radius: 6px; margin: 15px 0;">
            <p style="margin: 4px 0;"><strong>Date:</strong> Tomorrow, ${appt.appointmentDate}</p>
            <p style="margin: 4px 0;"><strong>Time:</strong> ${appt.startTime} - ${appt.endTime}</p>
            <p style="margin: 4px 0;"><strong>Specialty:</strong> ${appt.doctor.doctorProfile?.specialization || 'General Consultation'}</p>
          </div>
          <p>Please arrive 10 minutes prior to your scheduled time.</p>
        </div>
      `;

      try {
        await EmailService.sendNotification({
          to: appt.patient.email,
          recipientName: appt.patient.name,
          subject: `Reminder: Doctor Consultation Tomorrow at ${appt.startTime}`,
          html,
          type: 'APPOINTMENT_REMINDER',
          metadata: { appointmentId: appt.id },
        });
        remindersSent++;
      } catch (err: any) {
        console.error('[AppointmentReminder Cron]', err.message);
      }
    }

    return { remindersSent };
  }

  /**
   * Process and retry failed notification queue items
   */
  static async processFailedNotificationRetries(): Promise<{ retriedCount: number; succeededCount: number }> {
    const now = new Date();

    const failedItems = await prisma.notificationQueue.findMany({
      where: {
        status: 'FAILED',
        retryCount: { lt: 5 },
        nextRetryAt: { lte: now },
      },
      take: 10,
    });

    let retriedCount = failedItems.length;
    let succeededCount = 0;

    for (const item of failedItems) {
      try {
        // Retry sending email
        const res = await EmailService.sendNotification({
          to: item.recipientEmail,
          recipientName: item.recipientName,
          recipientRole: item.recipientRole,
          subject: item.subject,
          html: item.bodyHtml,
          type: item.type as any,
        });

        if (res.success) {
          succeededCount++;
          // Mark original failed item as SENT or delete redundant retry
          await prisma.notificationQueue.update({
            where: { id: item.id },
            data: { status: 'SENT', sentAt: new Date() },
          });
        }
      } catch (err: any) {
        const nextRetryMinutes = Math.pow(2, item.retryCount + 1); // Exponential backoff: 2, 4, 8, 16 mins
        await prisma.notificationQueue.update({
          where: { id: item.id },
          data: {
            retryCount: { increment: 1 },
            lastError: err.message,
            nextRetryAt: new Date(Date.now() + nextRetryMinutes * 60 * 1000),
          },
        });
      }
    }

    return { retriedCount, succeededCount };
  }
}
