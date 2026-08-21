import nodemailer, { Transporter } from 'nodemailer';
import { config } from '../config/env';
import { prisma } from '../config/prisma';
import { GoogleCalendarService, CalendarEventPayload } from './google-calendar.service';

export interface EmailOptions {
  to: string;
  recipientName: string;
  recipientRole?: string;
  subject: string;
  html: string;
  type: 'BOOKING_CONFIRMATION' | 'APPOINTMENT_REMINDER' | 'APPOINTMENT_CANCELLED' | 'DOCTOR_LEAVE_ALERT' | 'MEDICATION_REMINDER' | 'POST_VISIT_SUMMARY';
  icsAttachment?: { filename: string; content: string };
  metadata?: Record<string, any>;
}

export class EmailService {
  private static transporter: Transporter | null = null;
  private static etherealAccountCreated = false;

  private static async getTransporter(): Promise<Transporter> {
    if (this.transporter) return this.transporter;

    if (config.smtpUser && config.smtpPass && config.smtpHost !== 'smtp.ethereal.email') {
      this.transporter = nodemailer.createTransport({
        host: config.smtpHost,
        port: config.smtpPort,
        secure: config.smtpPort === 465,
        auth: {
          user: config.smtpUser,
          pass: config.smtpPass,
        },
      });
    } else {
      // Create automatic Ethereal test account for seamless local demo without requiring SMTP setup
      try {
        const testAccount = await nodemailer.createTestAccount();
        this.transporter = nodemailer.createTransport({
          host: 'smtp.ethereal.email',
          port: 587,
          secure: false,
          auth: {
            user: testAccount.user,
            pass: testAccount.pass,
          },
        });
        if (!this.etherealAccountCreated) {
          console.log(`[EmailService] Initialized Ethereal test email account: ${testAccount.user}`);
          this.etherealAccountCreated = true;
        }
      } catch (err: any) {
        console.warn('[EmailService] Failed to create Ethereal account. Using fallback mock transporter.', err.message);
        this.transporter = nodemailer.createTransport({
          jsonTransport: true,
        });
      }
    }

    return this.transporter;
  }

  /**
   * Enqueue and send an email notification with database audit logging and retry support.
   */
  static async sendNotification(options: EmailOptions): Promise<{ queueId: string; previewUrl?: string; success: boolean }> {
    // 1. Create entry in NotificationQueue
    const queueItem = await prisma.notificationQueue.create({
      data: {
        recipientEmail: options.to,
        recipientName: options.recipientName,
        recipientRole: options.recipientRole || 'PATIENT',
        type: options.type,
        subject: options.subject,
        bodyHtml: options.html,
        status: 'PENDING',
        metadataJson: options.metadata ? JSON.stringify(options.metadata) : null,
      },
    });

    try {
      const transporter = await this.getTransporter();

      const mailOptions: any = {
        from: config.emailFrom,
        to: options.to,
        subject: options.subject,
        html: options.html,
      };

      if (options.icsAttachment) {
        mailOptions.attachments = [
          {
            filename: options.icsAttachment.filename,
            content: options.icsAttachment.content,
            contentType: 'text/calendar; charset=utf-8; method=REQUEST',
          },
        ];
      }

      const info = await transporter.sendMail(mailOptions);
      const previewUrl = nodemailer.getTestMessageUrl(info) || undefined;

      if (previewUrl) {
        console.log(`[EmailService] Preview URL for ${options.to}: ${previewUrl}`);
      }

      // Update queue status to SENT
      await prisma.notificationQueue.update({
        where: { id: queueItem.id },
        data: {
          status: 'SENT',
          sentAt: new Date(),
          metadataJson: JSON.stringify({
            ...(options.metadata || {}),
            previewUrl,
            messageId: info.messageId,
          }),
        },
      });

      return { queueId: queueItem.id, previewUrl, success: true };
    } catch (error: any) {
      console.error(`[EmailService] Error sending email to ${options.to}:`, error.message);

      // Update queue item for retry
      const nextRetryAt = new Date(Date.now() + 60 * 1000); // retry in 1 minute
      await prisma.notificationQueue.update({
        where: { id: queueItem.id },
        data: {
          status: 'FAILED',
          retryCount: { increment: 1 },
          lastError: error.message,
          nextRetryAt,
        },
      });

      return { queueId: queueItem.id, success: false };
    }
  }

  /**
   * Booking Confirmation Notification (Sends to both Patient and Doctor)
   */
  static async sendBookingConfirmation(appointment: {
    id: string;
    appointmentDate: string;
    startTime: string;
    endTime: string;
    symptoms: string;
    urgencyLevel: string;
    patient: { name: string; email: string };
    doctor: { name: string; email: string; doctorProfile?: { specialization: string } | null };
  }) {
    const calEvent: CalendarEventPayload = {
      appointmentId: appointment.id,
      summary: `Medical Consultation: ${appointment.doctor.name} & ${appointment.patient.name}`,
      description: `Appointment for ${appointment.doctor.doctorProfile?.specialization || 'General Consultation'}.\nChief Symptoms: ${appointment.symptoms}\nUrgency: ${appointment.urgencyLevel}`,
      startDate: appointment.appointmentDate,
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      patientName: appointment.patient.name,
      patientEmail: appointment.patient.email,
      doctorName: appointment.doctor.name,
      doctorEmail: appointment.doctor.email,
    };

    const gcalUrl = GoogleCalendarService.generateWebCalendarLink(calEvent);
    const icsContent = GoogleCalendarService.generateIcsContent(calEvent);

    // 1. Send to Patient
    const patientHtml = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
        <div style="background: linear-gradient(135deg, #0d9488, #0284c7); padding: 20px; border-radius: 8px; text-align: center; color: #ffffff; margin-bottom: 24px;">
          <h1 style="margin: 0; font-size: 24px; font-weight: 700;">Appointment Confirmed!</h1>
          <p style="margin: 6px 0 0 0; opacity: 0.95; font-size: 14px;">CareFlow Healthcare Center</p>
        </div>

        <p style="font-size: 16px; color: #334155;">Hello <strong>${appointment.patient.name}</strong>,</p>
        <p style="color: #475569; line-height: 1.6;">Your healthcare appointment has been successfully scheduled. Here are the details:</p>

        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 18px; margin: 20px 0;">
          <table style="width: 100%; border-collapse: collapse; font-size: 15px; color: #334155;">
            <tr><td style="padding: 6px 0; color: #64748b; width: 140px;">Doctor:</td><td><strong>${appointment.doctor.name}</strong> (${appointment.doctor.doctorProfile?.specialization || 'Specialist'})</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;">Date:</td><td><strong>${appointment.appointmentDate}</strong></td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;">Time:</td><td><strong>${appointment.startTime} - ${appointment.endTime}</strong></td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;">Urgency Assessment:</td><td><span style="display: inline-block; padding: 2px 8px; border-radius: 4px; font-weight: 600; font-size: 12px; background-color: ${appointment.urgencyLevel === 'HIGH' ? '#fee2e2; color: #991b1b;' : appointment.urgencyLevel === 'MEDIUM' ? '#fef3c7; color: #92400e;' : '#dcfce7; color: #166534;'}">${appointment.urgencyLevel} PRIORITY</span></td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;">Symptoms Reported:</td><td>${appointment.symptoms}</td></tr>
          </table>
        </div>

        <div style="text-align: center; margin: 30px 0;">
          <a href="${gcalUrl}" target="_blank" style="background-color: #0284c7; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 14px; display: inline-block; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            📅 Add to Google Calendar
          </a>
        </div>

        <p style="color: #64748b; font-size: 13px; line-height: 1.5;">An official <code>.ics</code> calendar invite has also been attached to this email. You will receive an automated pre-visit reminder before your consultation.</p>
        
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
        <p style="color: #94a3b8; font-size: 12px; text-align: center;">CareFlow Health Platform • Transforming Patient Care</p>
      </div>
    `;

    await this.sendNotification({
      to: appointment.patient.email,
      recipientName: appointment.patient.name,
      recipientRole: 'PATIENT',
      subject: `Confirmed: Consultation with ${appointment.doctor.name} on ${appointment.appointmentDate}`,
      html: patientHtml,
      type: 'BOOKING_CONFIRMATION',
      icsAttachment: { filename: `appointment-${appointment.id}.ics`, content: icsContent },
      metadata: { appointmentId: appointment.id, doctorId: appointment.doctor.name },
    });

    // 2. Send to Doctor
    const doctorHtml = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
        <div style="background: linear-gradient(135deg, #0d9488, #0f766e); padding: 20px; border-radius: 8px; text-align: center; color: #ffffff; margin-bottom: 24px;">
          <h1 style="margin: 0; font-size: 22px; font-weight: 700;">New Appointment Booked</h1>
          <p style="margin: 6px 0 0 0; opacity: 0.95; font-size: 14px;">Doctor Schedule Update</p>
        </div>

        <p style="font-size: 16px; color: #334155;">Hello <strong>${appointment.doctor.name}</strong>,</p>
        <p style="color: #475569; line-height: 1.6;">A new patient consultation has been scheduled in your calendar:</p>

        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 18px; margin: 20px 0;">
          <table style="width: 100%; border-collapse: collapse; font-size: 15px; color: #334155;">
            <tr><td style="padding: 6px 0; color: #64748b; width: 140px;">Patient:</td><td><strong>${appointment.patient.name}</strong> (${appointment.patient.email})</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;">Date & Time:</td><td><strong>${appointment.appointmentDate} at ${appointment.startTime} - ${appointment.endTime}</strong></td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;">Urgency Assessment:</td><td><strong>${appointment.urgencyLevel}</strong></td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;">Reported Symptoms:</td><td>${appointment.symptoms}</td></tr>
          </table>
        </div>

        <p style="color: #475569; font-size: 14px;">Our AI Clinical Summary engine has prepared a pre-visit symptom triage and 3 diagnostic questions available on your Doctor Portal.</p>

        <div style="text-align: center; margin: 25px 0;">
          <a href="${gcalUrl}" target="_blank" style="background-color: #0d9488; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 14px; display: inline-block;">
            📅 Add to Google Calendar
          </a>
        </div>
      </div>
    `;

    await this.sendNotification({
      to: appointment.doctor.email,
      recipientName: appointment.doctor.name,
      recipientRole: 'DOCTOR',
      subject: `New Patient Booked: ${appointment.patient.name} on ${appointment.appointmentDate} (${appointment.startTime})`,
      html: doctorHtml,
      type: 'BOOKING_CONFIRMATION',
      icsAttachment: { filename: `appointment-${appointment.id}.ics`, content: icsContent },
      metadata: { appointmentId: appointment.id, patientId: appointment.patient.name },
    });
  }

  /**
   * Doctor Leave Alert Notification (Notifies affected patients when doctor takes leave)
   */
  static async sendDoctorLeaveConflictAlert(appointment: {
    id: string;
    appointmentDate: string;
    startTime: string;
    patient: { name: string; email: string };
    doctor: { name: string; specialization?: string };
    reason?: string;
  }) {
    const html = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #fee2e2; border-radius: 12px; background-color: #ffffff;">
        <div style="background: linear-gradient(135deg, #dc2626, #b91c1c); padding: 20px; border-radius: 8px; text-align: center; color: #ffffff; margin-bottom: 24px;">
          <h1 style="margin: 0; font-size: 22px; font-weight: 700;">⚠️ Appointment Schedule Update</h1>
          <p style="margin: 6px 0 0 0; opacity: 0.95; font-size: 14px;">Urgent Notice Regarding Your Consultation</p>
        </div>

        <p style="font-size: 16px; color: #334155;">Dear <strong>${appointment.patient.name}</strong>,</p>
        <p style="color: #475569; line-height: 1.6;">We regret to inform you that <strong>${appointment.doctor.name}</strong> is unavailable due to an unexpected/approved schedule leave on <strong>${appointment.appointmentDate}</strong>.</p>

        <div style="background-color: #fff1f2; border: 1px solid #fecdd3; border-radius: 8px; padding: 16px; margin: 20px 0;">
          <p style="margin: 0; color: #9f1239; font-weight: 600;">Affected Appointment:</p>
          <p style="margin: 6px 0 0 0; color: #881337; font-size: 14px;">Doctor: ${appointment.doctor.name} | Date: ${appointment.appointmentDate} at ${appointment.startTime}</p>
          ${appointment.reason ? `<p style="margin: 6px 0 0 0; color: #9f1239; font-size: 13px;">Reason: ${appointment.reason}</p>` : ''}
        </div>

        <p style="color: #475569; line-height: 1.6;">Your care is our top priority. We have granted you <strong>Priority Rescheduling Status</strong> on your CareFlow Portal.</p>

        <div style="text-align: center; margin: 28px 0;">
          <a href="${config.clientUrl}/appointments" style="background-color: #dc2626; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 14px; display: inline-block;">
            🔄 Reschedule With Priority Slot
          </a>
        </div>

        <p style="color: #64748b; font-size: 13px;">If you require urgent assistance, please contact clinic support or visit your nearest emergency facility.</p>
      </div>
    `;

    return this.sendNotification({
      to: appointment.patient.email,
      recipientName: appointment.patient.name,
      recipientRole: 'PATIENT',
      subject: `Urgent: Reschedule Required for Appointment on ${appointment.appointmentDate} (${appointment.doctor.name})`,
      html,
      type: 'DOCTOR_LEAVE_ALERT',
      metadata: { appointmentId: appointment.id, doctor: appointment.doctor.name },
    });
  }

  /**
   * Medication Reminder Notification
   */
  static async sendMedicationReminder(prescription: {
    patient: { name: string; email: string };
    medicationName: string;
    dosage: string;
    frequency: string;
    timing: string;
    instructions?: string | null;
  }) {
    const html = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e0e7ff; border-radius: 12px; background-color: #ffffff;">
        <div style="background: linear-gradient(135deg, #4f46e5, #6366f1); padding: 20px; border-radius: 8px; text-align: center; color: #ffffff; margin-bottom: 24px;">
          <h1 style="margin: 0; font-size: 22px; font-weight: 700;">💊 Medication Reminder</h1>
          <p style="margin: 6px 0 0 0; opacity: 0.95; font-size: 14px;">CareFlow Health Tracker</p>
        </div>

        <p style="font-size: 16px; color: #334155;">Hello <strong>${prescription.patient.name}</strong>,</p>
        <p style="color: #475569; line-height: 1.6;">It is time to take your scheduled dose:</p>

        <div style="background-color: #eef2ff; border: 1px solid #c7d2fe; border-radius: 8px; padding: 18px; margin: 20px 0;">
          <h3 style="margin: 0 0 10px 0; color: #3730a3; font-size: 18px;">${prescription.medicationName}</h3>
          <p style="margin: 4px 0; color: #4338ca; font-size: 14px;"><strong>Dosage:</strong> ${prescription.dosage}</p>
          <p style="margin: 4px 0; color: #4338ca; font-size: 14px;"><strong>Schedule:</strong> ${prescription.frequency} (${prescription.timing})</p>
          ${prescription.instructions ? `<p style="margin: 4px 0; color: #4338ca; font-size: 14px;"><strong>Instructions:</strong> ${prescription.instructions}</p>` : ''}
        </div>

        <div style="text-align: center; margin: 25px 0;">
          <a href="${config.clientUrl}/medications" style="background-color: #4f46e5; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 14px; display: inline-block;">
            ✅ Mark Dose as Taken
          </a>
        </div>
      </div>
    `;

    return this.sendNotification({
      to: prescription.patient.email,
      recipientName: prescription.patient.name,
      recipientRole: 'PATIENT',
      subject: `Medication Reminder: Time for your ${prescription.medicationName} (${prescription.dosage})`,
      html,
      type: 'MEDICATION_REMINDER',
    });
  }

  /**
   * Post-Visit Summary & Care Plan Notification
   */
  static async sendPostVisitCarePlan(appointment: {
    id: string;
    patient: { name: string; email: string };
    doctor: { name: string };
    appointmentDate: string;
    diagnosis?: string | null;
    postVisitSummary: string;
  }) {
    const html = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
        <div style="background: linear-gradient(135deg, #0d9488, #059669); padding: 20px; border-radius: 8px; text-align: center; color: #ffffff; margin-bottom: 24px;">
          <h1 style="margin: 0; font-size: 22px; font-weight: 700;">📋 Post-Visit Care Summary</h1>
          <p style="margin: 6px 0 0 0; opacity: 0.95; font-size: 14px;">Consultation on ${appointment.appointmentDate}</p>
        </div>

        <p style="font-size: 16px; color: #334155;">Hello <strong>${appointment.patient.name}</strong>,</p>
        <p style="color: #475569; line-height: 1.6;">Thank you for consulting with <strong>${appointment.doctor.name}</strong>. Here is your personalized, AI-generated patient-friendly care summary:</p>

        ${appointment.diagnosis ? `<div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 14px; margin: 16px 0; color: #166534;"><strong>Diagnosis:</strong> ${appointment.diagnosis}</div>` : ''}

        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 18px; margin: 20px 0; color: #334155; line-height: 1.6; font-size: 14px; white-space: pre-line;">
          ${appointment.postVisitSummary}
        </div>

        <div style="text-align: center; margin: 25px 0;">
          <a href="${config.clientUrl}/appointments" style="background-color: #0d9488; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 14px; display: inline-block;">
            🏥 View Full Care Plan & Prescriptions
          </a>
        </div>
      </div>
    `;

    return this.sendNotification({
      to: appointment.patient.email,
      recipientName: appointment.patient.name,
      recipientRole: 'PATIENT',
      subject: `Your Post-Visit Summary & Care Plan (${appointment.doctor.name} - ${appointment.appointmentDate})`,
      html,
      type: 'POST_VISIT_SUMMARY',
      metadata: { appointmentId: appointment.id },
    });
  }
}
