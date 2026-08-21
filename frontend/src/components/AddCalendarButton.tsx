import React from 'react';
import { Calendar, Download } from 'lucide-react';
import { Appointment } from '../types';

interface AddCalendarButtonProps {
  appointment: Appointment;
  googleCalendarUrl?: string;
  size?: 'sm' | 'md';
}

export const AddCalendarButton: React.FC<AddCalendarButtonProps> = ({
  appointment,
  googleCalendarUrl,
  size = 'md',
}) => {
  // Generate Google Calendar Link if not passed
  const getGoogleCalendarLink = () => {
    if (googleCalendarUrl) return googleCalendarUrl;

    const [startYear, startMonth, startDay] = appointment.appointmentDate.split('-').map(Number);
    const [startHour, startMin] = appointment.startTime.split(':').map(Number);
    const [endHour, endMin] = appointment.endTime.split(':').map(Number);

    const startObj = new Date(Date.UTC(startYear, startMonth - 1, startDay, startHour, startMin));
    const endObj = new Date(Date.UTC(startYear, startMonth - 1, startDay, endHour, endMin));

    const formatUtc = (d: Date) => d.toISOString().replace(/-|:|\.\d+/g, '');

    const dates = `${formatUtc(startObj)}/${formatUtc(endObj)}`;
    const text = encodeURIComponent(`Consultation: ${appointment.doctor?.name || 'Doctor'}`);
    const details = encodeURIComponent(
      `Medical consultation with ${appointment.doctor?.name}.\nSpecialization: ${appointment.doctor?.doctorProfile?.specialization || 'General'}\nUrgency: ${appointment.urgencyLevel}\nSymptoms: ${appointment.symptoms}`
    );
    const location = encodeURIComponent('CareFlow Healthcare Center / Teleconsultation');

    return `https://calendar.google.com/render?action=TEMPLATE&text=${text}&dates=${dates}&details=${details}&location=${location}`;
  };

  const handleDownloadIcs = () => {
    window.open(`/api/calendar/export-ics/${appointment.id}`, '_blank');
  };

  const btnClasses = size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-sm';

  return (
    <div className="inline-flex items-center gap-2">
      <a
        href={getGoogleCalendarLink()}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center gap-1.5 font-medium rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 shadow-2xs transition-colors ${btnClasses}`}
        title="Add directly to your Google Calendar"
      >
        <Calendar className="w-3.5 h-3.5 text-blue-600" />
        <span>Google Calendar</span>
      </a>

      <button
        onClick={handleDownloadIcs}
        className={`inline-flex items-center gap-1.5 font-medium rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs transition-colors ${btnClasses}`}
        title="Download .ics Calendar Invite for Apple / Outlook Calendar"
      >
        <Download className="w-3.5 h-3.5 text-slate-500" />
        <span>.ICS</span>
      </button>
    </div>
  );
};
