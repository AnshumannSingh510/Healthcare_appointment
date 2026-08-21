import { google } from 'googleapis';
import ical, { ICalCalendarMethod } from 'ical-generator';
import { config } from '../config/env';

export interface CalendarEventPayload {
  summary: string;
  description: string;
  location?: string;
  startDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  patientName: string;
  patientEmail: string;
  doctorName: string;
  doctorEmail: string;
  appointmentId: string;
}

export class GoogleCalendarService {
  /**
   * Generates a direct "Add to Google Calendar" web link.
   * Works instantly without requiring OAuth setup!
   */
  static generateWebCalendarLink(event: CalendarEventPayload): string {
    const [startYear, startMonth, startDay] = event.startDate.split('-').map(Number);
    const [startHour, startMin] = event.startTime.split(':').map(Number);
    const [endHour, endMin] = event.endTime.split(':').map(Number);

    const startObj = new Date(Date.UTC(startYear, startMonth - 1, startDay, startHour, startMin));
    const endObj = new Date(Date.UTC(startYear, startMonth - 1, startDay, endHour, endMin));

    const formatUtc = (d: Date) => d.toISOString().replace(/-|:|\.\d+/g, '');

    const datesParam = `${formatUtc(startObj)}/${formatUtc(endObj)}`;
    const textParam = encodeURIComponent(event.summary);
    const detailsParam = encodeURIComponent(`${event.description}\n\nPatient: ${event.patientName}\nDoctor: ${event.doctorName}\nAppointment ID: ${event.appointmentId}`);
    const locationParam = encodeURIComponent(event.location || 'CareFlow Clinic / Teleconsultation');

    return `https://calendar.google.com/render?action=TEMPLATE&text=${textParam}&dates=${datesParam}&details=${detailsParam}&location=${locationParam}`;
  }

  /**
   * Generate an RFC 5545 compliant .ics iCalendar file content
   */
  static generateIcsContent(event: CalendarEventPayload): string {
    const [startYear, startMonth, startDay] = event.startDate.split('-').map(Number);
    const [startHour, startMin] = event.startTime.split(':').map(Number);
    const [endHour, endMin] = event.endTime.split(':').map(Number);

    const start = new Date(startYear, startMonth - 1, startDay, startHour, startMin);
    const end = new Date(startYear, startMonth - 1, startDay, endHour, endMin);

    const calendar = ical({
      name: 'CareFlow Health Appointments',
      method: ICalCalendarMethod.REQUEST,
    });

    calendar.createEvent({
      id: event.appointmentId,
      start,
      end,
      summary: event.summary,
      description: `${event.description}\n\nPatient: ${event.patientName}\nDoctor: ${event.doctorName}`,
      location: event.location || 'CareFlow Medical Center',
      organizer: {
        name: 'CareFlow Health Clinic',
        email: 'appointments@careflow-health.com',
      },
      attendees: [
        { name: event.patientName, email: event.patientEmail, rsvp: true },
        { name: event.doctorName, email: event.doctorEmail, rsvp: true },
      ],
      alarms: [
        { type: 'display' as any, trigger: 60 * 60 * 24 }, // 24h before
        { type: 'display' as any, trigger: 60 * 60 * 2 },  // 2h before
      ],
    });

    return calendar.toString();
  }

  /**
   * Optional OAuth2 Google Calendar API integration
   */
  static getOAuth2Client() {
    if (!config.googleClientId || !config.googleClientSecret) {
      return null;
    }
    return new google.auth.OAuth2(
      config.googleClientId,
      config.googleClientSecret,
      config.googleRedirectUri
    );
  }

  static generateAuthUrl(): string | null {
    const oauth2Client = this.getOAuth2Client();
    if (!oauth2Client) return null;

    return oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: ['https://www.googleapis.com/auth/calendar.events'],
      prompt: 'consent',
    });
  }

  static async syncEventWithOAuth(
    refreshToken: string,
    event: CalendarEventPayload
  ): Promise<{ eventId?: string; htmlLink?: string } | null> {
    const oauth2Client = this.getOAuth2Client();
    if (!oauth2Client || !refreshToken) return null;

    try {
      oauth2Client.setCredentials({ refresh_token: refreshToken });
      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

      const startDateTime = `${event.startDate}T${event.startTime}:00`;
      const endDateTime = `${event.startDate}T${event.endTime}:00`;

      const res = await calendar.events.insert({
        calendarId: 'primary',
        requestBody: {
          summary: event.summary,
          description: event.description,
          location: event.location || 'CareFlow Clinic',
          start: { dateTime: new Date(startDateTime).toISOString() },
          end: { dateTime: new Date(endDateTime).toISOString() },
          attendees: [{ email: event.patientEmail }, { email: event.doctorEmail }],
          reminders: {
            useDefault: false,
            overrides: [
              { method: 'email', minutes: 24 * 60 },
              { method: 'popup', minutes: 60 },
            ],
          },
        },
      });

      return {
        eventId: res.data.id || undefined,
        htmlLink: res.data.htmlLink || undefined,
      };
    } catch (error: any) {
      console.warn('[GoogleCalendarService] OAuth sync error:', error.message);
      return null;
    }
  }
}
