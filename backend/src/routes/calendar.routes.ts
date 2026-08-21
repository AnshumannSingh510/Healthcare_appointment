import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../config/prisma';
import { GoogleCalendarService, CalendarEventPayload } from '../services/google-calendar.service';

const router = Router();

/**
 * Generate and download .ics file for an appointment directly
 */
router.get('/export-ics/:appointmentId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { appointmentId } = req.params;

    const appt = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        patient: true,
        doctor: { include: { doctorProfile: true } },
      },
    });

    if (!appt) {
      res.status(404).json({ success: false, message: 'Appointment not found.' });
      return;
    }

    const calEvent: CalendarEventPayload = {
      appointmentId: appt.id,
      summary: `Medical Consultation: ${appt.doctor.name} & ${appt.patient.name}`,
      description: `Consultation with ${appt.doctor.name} (${appt.doctor.doctorProfile?.specialization || 'Clinic'}).\nSymptoms: ${appt.symptoms}\nUrgency: ${appt.urgencyLevel}`,
      startDate: appt.appointmentDate,
      startTime: appt.startTime,
      endTime: appt.endTime,
      patientName: appt.patient.name,
      patientEmail: appt.patient.email,
      doctorName: appt.doctor.name,
      doctorEmail: appt.doctor.email,
    };

    const icsContent = GoogleCalendarService.generateIcsContent(calEvent);

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="appointment-${appt.id}.ics"`);
    res.send(icsContent);
  } catch (error) {
    next(error);
  }
});

/**
 * Google OAuth URL endpoint
 */
router.get('/oauth/url', (req: Request, res: Response) => {
  const url = GoogleCalendarService.generateAuthUrl();
  res.json({
    success: !!url,
    url,
    message: url ? 'OAuth URL generated' : 'Google OAuth credentials not configured in .env',
  });
});

export default router;
