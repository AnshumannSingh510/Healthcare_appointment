import { Response, NextFunction } from 'express';
import { prisma } from '../config/prisma';
import { LLMService } from '../services/llm.service';
import { EmailService } from '../services/email.service';
import { AuthenticatedRequest, PrescriptionItem } from '../types';
import { formatDateString, addDaysToDate, getScheduleSlotsForFrequency } from '../utils/helpers';

export class ConsultationController {
  /**
   * Preview AI Post-Visit Summary before saving
   */
  static async previewSummary(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { appointmentId } = req.params;
      const { clinicalNotes, diagnosis, prescriptions, followUpDate } = req.body;

      if (!clinicalNotes) {
        res.status(400).json({ success: false, message: 'Clinical notes are required.' });
        return;
      }

      const summaryResult = await LLMService.generatePostVisitSummary(
        clinicalNotes,
        diagnosis,
        prescriptions,
        followUpDate
      );

      res.json({
        success: true,
        summary: summaryResult,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Complete Consultation, Save Clinical Notes & Prescriptions, Generate and Store AI Summary
   */
  static async completeConsultation(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { appointmentId } = req.params;
      const doctorId = req.user!.userId;
      const {
        clinicalNotes,
        diagnosis,
        prescriptions,
        followUpDate,
        customPostVisitSummary,
      }: {
        clinicalNotes: string;
        diagnosis?: string;
        prescriptions?: PrescriptionItem[];
        followUpDate?: string;
        customPostVisitSummary?: string;
      } = req.body;

      if (!clinicalNotes) {
        res.status(400).json({ success: false, message: 'Clinical notes are required.' });
        return;
      }

      // 1. Verify Appointment exists and belongs to doctor
      const appt = await prisma.appointment.findUnique({
        where: { id: appointmentId },
        include: { patient: true, doctor: true },
      });

      if (!appt) {
        res.status(404).json({ success: false, message: 'Appointment not found.' });
        return;
      }

      if (req.user?.role !== 'ADMIN' && appt.doctorId !== doctorId) {
        res.status(403).json({ success: false, message: 'Unauthorized to complete this consultation.' });
        return;
      }

      // 2. Generate or format AI Post-Visit Summary
      let postVisitSummaryText = customPostVisitSummary;
      let aiAnalysisResult = null;

      if (!postVisitSummaryText) {
        aiAnalysisResult = await LLMService.generatePostVisitSummary(
          clinicalNotes,
          diagnosis,
          prescriptions,
          followUpDate
        );

        postVisitSummaryText = `
### Care Summary & Diagnosis
${aiAnalysisResult.patientFriendlySummary}

### 💊 Medication & Treatment Schedule
${aiAnalysisResult.medicationScheduleNotes}

### 🥗 Lifestyle & Self-Care Guidance
${aiAnalysisResult.lifestyleDietAdvice.map((a) => `• ${a}`).join('\n')}

### 📅 Follow-up Steps
${aiAnalysisResult.followUpInstructions}

### ⚠️ When to Seek Urgent Medical Care
${aiAnalysisResult.warningSignsToSeekCare.map((w) => `• ${w}`).join('\n')}
`.trim();
      }

      const today = formatDateString(new Date());

      // 3. Atomically update Appointment, create Prescriptions, and generate Medication Logs
      const completedAppointment = await prisma.$transaction(async (tx) => {
        // Clear previous prescriptions for this appointment if editing
        await tx.prescription.deleteMany({
          where: { appointmentId },
        });

        // Update Appointment
        const updated = await tx.appointment.update({
          where: { id: appointmentId },
          data: {
            status: 'COMPLETED',
            clinicalNotes,
            diagnosis,
            postVisitSummary: postVisitSummaryText,
            llmPostVisitGeneratedAt: new Date(),
            followUpDate,
          },
        });

        // Insert new prescriptions
        if (prescriptions && prescriptions.length > 0) {
          for (const rx of prescriptions) {
            const duration = rx.durationDays || 7;
            const endDate = addDaysToDate(today, duration);

            const createdRx = await tx.prescription.create({
              data: {
                appointmentId,
                patientId: appt.patientId,
                doctorId: appt.doctorId,
                medicationName: rx.medicationName,
                dosage: rx.dosage,
                frequency: rx.frequency,
                timing: rx.timing,
                durationDays: duration,
                instructions: rx.instructions,
                startDate: today,
                endDate,
                isActive: true,
              },
            });

            // Generate first day's MedicationLogs
            const slots = getScheduleSlotsForFrequency(rx.frequency);
            for (const slot of slots) {
              await tx.medicationLog.create({
                data: {
                  prescriptionId: createdRx.id,
                  patientId: appt.patientId,
                  scheduledDate: today,
                  scheduledSlot: slot,
                  status: 'PENDING',
                },
              });
            }
          }
        }

        // Audit Log
        await tx.auditLog.create({
          data: {
            actorId: doctorId,
            actorRole: 'DOCTOR',
            action: 'CONSULTATION_COMPLETED',
            entityType: 'Appointment',
            entityId: appointmentId,
            details: JSON.stringify({
              diagnosis,
              prescriptionsCount: prescriptions?.length || 0,
              followUpDate,
            }),
          },
        });

        return updated;
      });

      // 4. Send Post-Visit Care Plan Email to Patient
      EmailService.sendPostVisitCarePlan({
        id: appt.id,
        patient: { name: appt.patient.name, email: appt.patient.email },
        doctor: { name: appt.doctor.name },
        appointmentDate: appt.appointmentDate,
        diagnosis,
        postVisitSummary: postVisitSummaryText,
      }).catch((err) => console.error('[ConsultationController] Email care plan failed:', err.message));

      res.json({
        success: true,
        message: 'Consultation finalized and patient-friendly care summary sent!',
        appointment: completedAppointment,
        aiAnalysisResult,
      });
    } catch (error) {
      next(error);
    }
  }
}
