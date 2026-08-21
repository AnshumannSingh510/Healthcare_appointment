import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { Appointment } from '../../types';
import { UrgencyBadge } from '../../components/UrgencyBadge';
import { ConsultationModal } from './ConsultationModal';
import { DoctorLeaveModal } from './DoctorLeaveModal';
import {
  Calendar,
  Clock,
  User,
  Stethoscope,
  HeartPulse,
  Sparkles,
  CheckCircle2,
  FileEdit,
  ShieldAlert,
  AlertCircle,
  PlusCircle,
} from 'lucide-react';

export const DoctorDashboard: React.FC = () => {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string>(
    () => new Date().toISOString().split('T')[0]
  );

  // Consultation Pad Modal State
  const [selectedApptForConsult, setSelectedApptForConsult] = useState<Appointment | null>(null);
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);

  useEffect(() => {
    fetchDoctorAppointments();
  }, [selectedDate]);

  const fetchDoctorAppointments = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/appointments/doctor?date=${selectedDate}`);
      if (res.data.success) {
        setAppointments(res.data.appointments);
      }
    } catch (err) {
      console.error('Failed to load doctor appointments:', err);
    } finally {
      setLoading(false);
    }
  };

  const highUrgencyCount = appointments.filter((a) => a.urgencyLevel === 'HIGH').length;
  const completedCount = appointments.filter((a) => a.status === 'COMPLETED').length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="glass-card p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-xs font-semibold uppercase tracking-wider mb-2">
            <Stethoscope className="w-3.5 h-3.5" /> Doctor Consultation Workspace
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Welcome, {user?.name || 'Doctor'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {user?.doctorProfile?.specialization || 'General Specialist'} • Working Hours:{' '}
            {user?.doctorProfile?.startHour || '09:00'} - {user?.doctorProfile?.endHour || '17:00'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setIsLeaveModalOpen(true)}
            className="btn-secondary text-xs py-2 px-3.5"
          >
            <Calendar className="w-3.5 h-3.5 text-teal-600" />
            <span>Manage Leave & Conflicts</span>
          </button>
        </div>
      </div>

      {/* Daily Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-card p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center font-bold">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Consultations Today
            </span>
            <p className="text-lg font-extrabold text-slate-900">{appointments.length}</p>
          </div>
        </div>

        <div className="glass-card p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center font-bold">
            <HeartPulse className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              High Urgency Triage
            </span>
            <p className="text-lg font-extrabold text-rose-700">{highUrgencyCount} Patients</p>
          </div>
        </div>

        <div className="glass-card p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Completed Consultations
            </span>
            <p className="text-lg font-extrabold text-emerald-700">{completedCount} Done</p>
          </div>
        </div>
      </div>

      {/* Date Navigation Filter */}
      <div className="glass-card p-4 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-teal-600" />
          <span className="text-xs font-bold text-slate-700">Schedule Date:</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="glass-input text-xs py-1 px-3 max-w-xs font-semibold"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setSelectedDate(new Date().toISOString().split('T')[0])}
            className="btn-secondary text-xs py-1.5 px-3"
          >
            Today
          </button>
          <button
            onClick={() => {
              const tmrw = new Date();
              tmrw.setDate(tmrw.getDate() + 1);
              setSelectedDate(tmrw.toISOString().split('T')[0]);
            }}
            className="btn-secondary text-xs py-1.5 px-3"
          >
            Tomorrow
          </button>
        </div>
      </div>

      {/* Patients Queue List */}
      {loading ? (
        <div className="p-16 text-center text-slate-500">
          <div className="w-8 h-8 border-3 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-medium">Loading patient appointment queue...</p>
        </div>
      ) : appointments.length === 0 ? (
        <div className="p-12 text-center glass-card">
          <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">No appointments scheduled for {selectedDate}</h3>
          <p className="text-xs text-slate-500 mt-1">You have open slots available during your working hours.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {appointments.map((appt) => {
            const isCompleted = appt.status === 'COMPLETED';

            return (
              <div
                key={appt.id}
                className={`glass-card p-5 transition-all duration-200 ${
                  appt.urgencyLevel === 'HIGH' && !isCompleted
                    ? 'border-rose-300 bg-rose-50/25 ring-1 ring-rose-200'
                    : ''
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Patient Info & Symptoms */}
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-3 flex-wrap">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-sm">
                        {appt.patient?.name.charAt(0)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-slate-900 text-base">{appt.patient?.name}</h3>
                          <UrgencyBadge level={appt.urgencyLevel} size="sm" />
                          {isCompleted && (
                            <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full">
                              COMPLETED
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 font-medium">
                          {appt.patient?.email} • {appt.patient?.phone || 'No phone'}
                        </p>
                      </div>
                    </div>

                    {/* Time Slot */}
                    <div className="flex items-center gap-2 text-xs font-semibold text-teal-800 bg-teal-50/80 px-3 py-1 rounded-lg w-fit">
                      <Clock className="w-3.5 h-3.5 text-teal-600" />
                      <span>
                        Time Slot: {appt.startTime} - {appt.endTime} ({appt.appointmentDate})
                      </span>
                    </div>

                    {/* Patient Symptoms */}
                    <p className="text-xs text-slate-700 bg-white p-2.5 rounded-lg border border-slate-100">
                      <span className="font-semibold text-slate-900">Symptoms: </span>
                      {appt.symptoms}
                    </p>

                    {/* AI Suggested Diagnostic Questions Accordion */}
                    {appt.suggestedQuestions && appt.suggestedQuestions.length > 0 && (
                      <div className="p-3 bg-teal-50/60 border border-teal-100 rounded-xl text-xs space-y-1">
                        <span className="font-bold text-teal-950 flex items-center gap-1.5 text-[11px]">
                          <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                          AI Suggested Diagnostic Questions for Consultation:
                        </span>
                        <ul className="pl-4 list-disc space-y-0.5 text-teal-900">
                          {appt.suggestedQuestions.map((q, i) => (
                            <li key={i}>{q}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Action Button: Open Consultation Pad */}
                  <div className="self-end lg:self-center shrink-0">
                    <button
                      onClick={() => setSelectedApptForConsult(appt)}
                      className={`btn-primary text-xs py-2.5 px-4 ${
                        isCompleted
                          ? 'bg-gradient-to-r from-slate-700 to-slate-800 hover:from-slate-800'
                          : 'bg-gradient-to-r from-teal-600 to-teal-700'
                      }`}
                    >
                      <FileEdit className="w-4 h-4" />
                      <span>{isCompleted ? 'Edit Care Notes & Rx' : 'Open Consultation Pad'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Consultation Pad Modal */}
      <ConsultationModal
        isOpen={!!selectedApptForConsult}
        onClose={() => setSelectedApptForConsult(null)}
        appointment={selectedApptForConsult}
        onConsultationCompleted={() => {
          fetchDoctorAppointments();
        }}
      />

      {/* Doctor Leave & Conflict Resolver Modal */}
      {user && (
        <DoctorLeaveModal
          isOpen={isLeaveModalOpen}
          onClose={() => setIsLeaveModalOpen(false)}
          doctorId={user.id}
          onLeaveApplied={() => {
            fetchDoctorAppointments();
          }}
        />
      )}
    </div>
  );
};
