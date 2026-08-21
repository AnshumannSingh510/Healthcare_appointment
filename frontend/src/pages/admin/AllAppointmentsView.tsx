import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Appointment } from '../../types';
import { UrgencyBadge } from '../../components/UrgencyBadge';
import { AddCalendarButton } from '../../components/AddCalendarButton';
import {
  Calendar,
  Clock,
  Search,
  Filter,
  Stethoscope,
  User,
  HeartPulse,
  Sparkles,
} from 'lucide-react';

export const AllAppointmentsView: React.FC = () => {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [urgencyFilter, setUrgencyFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchAppointments();
  }, [statusFilter, urgencyFilter]);

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.append('status', statusFilter);
      if (urgencyFilter !== 'ALL') params.append('urgency', urgencyFilter);

      const res = await api.get(`/admin/appointments?${params.toString()}`);
      if (res.data.success) {
        setAppointments(res.data.appointments);
      }
    } catch (err) {
      console.error('Failed to load appointments:', err);
    } finally {
      setLoading(false);
    }
  };

  const filtered = appointments.filter((a) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      a.patient?.name.toLowerCase().includes(query) ||
      a.doctor?.name.toLowerCase().includes(query) ||
      a.symptoms.toLowerCase().includes(query)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">All Clinic Appointments & Logs</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Global clinic oversight of all patient bookings, AI triage urgency ratings, and care notes.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="glass-card p-4 flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search patient name, doctor, symptoms..."
            className="glass-input pl-10 text-xs"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="glass-input text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="CANCELLED_DOCTOR_LEAVE">Cancelled (Doctor Leave)</option>
          </select>

          <select
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value)}
            className="glass-input text-xs"
          >
            <option value="ALL">All Urgencies</option>
            <option value="HIGH">High Urgency</option>
            <option value="MEDIUM">Medium Priority</option>
            <option value="LOW">Low Priority</option>
          </select>
        </div>
      </div>

      {/* Appointments Table */}
      {loading ? (
        <div className="p-16 text-center text-slate-500">
          <div className="w-8 h-8 border-3 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-medium">Loading appointments record...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 text-center glass-card">
          <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">No appointments match query</h3>
          <p className="text-xs text-slate-500 mt-1">Try resetting the filter criteria.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((appt) => (
            <div key={appt.id} className="glass-card p-4 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-3">
                  <span className="font-bold text-slate-900 text-sm">
                    {appt.patient?.name} ➔ {appt.doctor?.name}
                  </span>
                  <span className="text-xs text-slate-500">
                    ({appt.doctor?.doctorProfile?.specialization || 'Clinic'})
                  </span>
                  <UrgencyBadge level={appt.urgencyLevel} size="sm" />
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      appt.status === 'COMPLETED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : appt.status === 'CONFIRMED'
                        ? 'bg-teal-100 text-teal-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {appt.status}
                  </span>
                  <AddCalendarButton appointment={appt} size="sm" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600">
                <div>
                  <span className="font-semibold text-slate-800">Date & Slot: </span>
                  {appt.appointmentDate} at {appt.startTime} - {appt.endTime}
                </div>
                <div className="sm:col-span-2">
                  <span className="font-semibold text-slate-800">Symptoms: </span>
                  {appt.symptoms}
                </div>
              </div>

              {appt.diagnosis && (
                <div className="text-xs text-emerald-900 bg-emerald-50/70 p-2 rounded-lg border border-emerald-100">
                  <strong>Diagnosis: </strong>
                  {appt.diagnosis}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
