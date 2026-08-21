import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { Appointment } from '../../types';
import { UrgencyBadge } from '../../components/UrgencyBadge';
import { AddCalendarButton } from '../../components/AddCalendarButton';
import { Modal } from '../../components/Modal';
import {
  Calendar,
  Clock,
  Stethoscope,
  Pill,
  FileText,
  AlertCircle,
  CheckCircle2,
  XCircle,
  PlusCircle,
  ChevronRight,
  Sparkles,
} from 'lucide-react';

export const PatientDashboard: React.FC = () => {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'UPCOMING' | 'COMPLETED' | 'CANCELLED'>('UPCOMING');

  // Care Summary Modal state
  const [selectedApptForSummary, setSelectedApptForSummary] = useState<Appointment | null>(null);

  // Cancellation Modal state
  const [apptToCancel, setApptToCancel] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelLoading, setCancelLoading] = useState(false);

  useEffect(() => {
    fetchAppointments();
  }, []);

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const res = await api.get('/appointments/patient');
      if (res.data.success) {
        setAppointments(res.data.appointments);
      }
    } catch (err) {
      console.error('Failed to load patient appointments:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apptToCancel) return;

    try {
      setCancelLoading(true);
      const res = await api.post(`/appointments/${apptToCancel.id}/cancel`, {
        reason: cancelReason || 'Cancelled by patient',
      });
      if (res.data.success) {
        setApptToCancel(null);
        setCancelReason('');
        fetchAppointments();
      }
    } catch (err) {
      console.error('Failed to cancel appointment:', err);
    } finally {
      setCancelLoading(false);
    }
  };

  const filteredAppointments = appointments.filter((appt) => {
    if (activeTab === 'UPCOMING') {
      return ['CONFIRMED', 'PENDING', 'IN_PROGRESS'].includes(appt.status);
    }
    if (activeTab === 'COMPLETED') {
      return appt.status === 'COMPLETED';
    }
    return ['CANCELLED', 'CANCELLED_DOCTOR_LEAVE', 'RESCHEDULE_REQUESTED'].includes(appt.status);
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass-card p-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">My Appointments & Care Center</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Track upcoming consultations, AI triage summaries, and doctor care plans.
          </p>
        </div>
        <Link to="/doctors" className="btn-primary text-xs py-2.5 px-4 self-start sm:self-auto">
          <PlusCircle className="w-4 h-4" />
          <span>Book New Consultation</span>
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('UPCOMING')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'UPCOMING'
              ? 'bg-teal-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          Upcoming (
          {appointments.filter((a) => ['CONFIRMED', 'PENDING', 'IN_PROGRESS'].includes(a.status)).length}
          )
        </button>

        <button
          onClick={() => setActiveTab('COMPLETED')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'COMPLETED'
              ? 'bg-teal-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          Completed Care Plans (
          {appointments.filter((a) => a.status === 'COMPLETED').length}
          )
        </button>

        <button
          onClick={() => setActiveTab('CANCELLED')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'CANCELLED'
              ? 'bg-teal-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          Past / Cancelled (
          {
            appointments.filter((a) =>
              ['CANCELLED', 'CANCELLED_DOCTOR_LEAVE', 'RESCHEDULE_REQUESTED'].includes(a.status)
            ).length
          }
          )
        </button>
      </div>

      {/* Appointments List */}
      {loading ? (
        <div className="p-16 text-center text-slate-500">
          <div className="w-8 h-8 border-3 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-medium">Loading your consultations...</p>
        </div>
      ) : filteredAppointments.length === 0 ? (
        <div className="p-12 text-center glass-card">
          <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">No {activeTab.toLowerCase()} appointments</h3>
          <p className="text-xs text-slate-500 mt-1">
            {activeTab === 'UPCOMING'
              ? 'You have no scheduled appointments. Find a doctor to book a slot.'
              : 'No records found in this category.'}
          </p>
          {activeTab === 'UPCOMING' && (
            <Link to="/doctors" className="btn-primary text-xs mt-4 inline-flex">
              Browse Doctors
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAppointments.map((appt) => {
            const isDoctorLeaveCancelled = appt.status === 'CANCELLED_DOCTOR_LEAVE';

            return (
              <div
                key={appt.id}
                className={`glass-card p-5 sm:p-6 transition-all duration-200 ${
                  isDoctorLeaveCancelled ? 'border-rose-300 bg-rose-50/40' : ''
                }`}
              >
                {/* Doctor Leave Alert Notice if impacted */}
                {isDoctorLeaveCancelled && (
                  <div className="mb-4 p-3 bg-rose-100/80 border border-rose-200 rounded-xl text-rose-900 text-xs flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
                    <div className="flex-1">
                      <p className="font-bold">⚠️ Doctor On Scheduled Leave</p>
                      <p className="text-rose-800 mt-0.5">
                        {appt.cancellationReason || 'Doctor marked on leave. Priority rescheduling is enabled.'}
                      </p>
                      <Link
                        to="/doctors"
                        className="inline-flex items-center gap-1 font-bold text-rose-700 underline mt-1.5 hover:text-rose-900"
                      >
                        <span>Rebook with another doctor now</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                )}

                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Doctor & Date info */}
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-teal-100 text-teal-800 flex items-center justify-center font-bold text-base shrink-0">
                      <Stethoscope className="w-6 h-6" />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="font-bold text-slate-900 text-base">{appt.doctor?.name}</h3>
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-100">
                          {appt.doctor?.doctorProfile?.specialization || 'Specialist'}
                        </span>
                        <UrgencyBadge level={appt.urgencyLevel} size="sm" />
                      </div>

                      <div className="flex items-center gap-4 text-xs font-medium text-slate-600 flex-wrap">
                        <span className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-teal-600" />
                          <span>{appt.appointmentDate}</span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-teal-600" />
                          <span>{appt.startTime} - {appt.endTime}</span>
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 pt-1">
                        <span className="font-semibold text-slate-700">Symptoms: </span>
                        {appt.symptoms}
                      </p>
                    </div>
                  </div>

                  {/* Actions according to Status */}
                  <div className="flex items-center gap-2.5 flex-wrap self-end lg:self-center">
                    {appt.status === 'CONFIRMED' && (
                      <>
                        <AddCalendarButton appointment={appt} size="sm" />
                        <button
                          onClick={() => setApptToCancel(appt)}
                          className="btn-secondary text-xs py-1.5 text-rose-700 hover:bg-rose-50 hover:border-rose-300"
                        >
                          Cancel
                        </button>
                      </>
                    )}

                    {appt.status === 'COMPLETED' && (
                      <button
                        onClick={() => setSelectedApptForSummary(appt)}
                        className="btn-primary text-xs py-2 px-3.5 bg-gradient-to-r from-emerald-600 to-teal-600"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>View AI Care Plan & Rx</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* AI Pre-visit questions preview if upcoming */}
                {appt.status === 'CONFIRMED' && appt.suggestedQuestions && appt.suggestedQuestions.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-slate-100 bg-slate-50/70 p-3 rounded-xl">
                    <p className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                      <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                      <span>AI Pre-Visit Diagnostic Questions (Prepared for Doctor):</span>
                    </p>
                    <ul className="text-xs text-slate-600 space-y-0.5 pl-4 list-disc">
                      {appt.suggestedQuestions.map((q, idx) => (
                        <li key={idx}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Post-Visit AI Care Plan Modal */}
      <Modal
        isOpen={!!selectedApptForSummary}
        onClose={() => setSelectedApptForSummary(null)}
        title="🏥 Post-Visit Clinical Summary & Care Plan"
        subtitle={`Consultation on ${selectedApptForSummary?.appointmentDate} with ${selectedApptForSummary?.doctor?.name}`}
        maxWidth="3xl"
      >
        {selectedApptForSummary && (
          <div className="space-y-5">
            {/* Diagnosis Banner */}
            {selectedApptForSummary.diagnosis && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-950 text-xs">
                <span className="font-bold text-emerald-800 uppercase tracking-wider block text-[10px]">
                  Clinical Diagnosis
                </span>
                <span className="text-sm font-bold mt-0.5 block">{selectedApptForSummary.diagnosis}</span>
              </div>
            )}

            {/* AI Patient Friendly Summary */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80">
              <div className="prose prose-sm max-w-none text-slate-800 text-xs sm:text-sm leading-relaxed whitespace-pre-line">
                {selectedApptForSummary.postVisitSummary || selectedApptForSummary.clinicalNotes}
              </div>
            </div>

            {/* Prescriptions Table */}
            {selectedApptForSummary.prescriptions && selectedApptForSummary.prescriptions.length > 0 && (
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Pill className="w-4 h-4 text-teal-600" /> Prescribed Medications
                </h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="p-2.5">Medication</th>
                        <th className="p-2.5">Dosage</th>
                        <th className="p-2.5">Frequency & Timing</th>
                        <th className="p-2.5">Duration</th>
                        <th className="p-2.5">Instructions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {selectedApptForSummary.prescriptions.map((rx) => (
                        <tr key={rx.id}>
                          <td className="p-2.5 font-bold text-slate-900">{rx.medicationName}</td>
                          <td className="p-2.5 text-slate-600">{rx.dosage}</td>
                          <td className="p-2.5 text-slate-600">
                            {rx.frequency} ({rx.timing})
                          </td>
                          <td className="p-2.5 text-slate-600">{rx.durationDays} days</td>
                          <td className="p-2.5 text-slate-500">{rx.instructions || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Follow-up Note */}
            {selectedApptForSummary.followUpDate && (
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 text-xs flex items-center justify-between">
                <span>
                  <strong>Scheduled Follow-up: </strong>
                  {selectedApptForSummary.followUpDate}
                </span>
                <Link to="/doctors" className="font-bold text-blue-700 underline hover:text-blue-900">
                  Book Follow-up Slot
                </Link>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Cancel Appointment Confirmation Modal */}
      <Modal
        isOpen={!!apptToCancel}
        onClose={() => setApptToCancel(null)}
        title="Cancel Appointment"
        subtitle="Please provide a reason for cancellation"
        maxWidth="md"
      >
        {apptToCancel && (
          <form onSubmit={handleCancel} className="space-y-4">
            <p className="text-xs text-slate-600">
              Are you sure you want to cancel your appointment with{' '}
              <strong>{apptToCancel.doctor?.name}</strong> on{' '}
              <strong>{apptToCancel.appointmentDate} at {apptToCancel.startTime}</strong>?
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Cancellation</label>
              <textarea
                rows={2}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Conflict in schedule, feeling better..."
                className="glass-input text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setApptToCancel(null)}
                className="btn-secondary text-xs"
              >
                Keep Appointment
              </button>
              <button
                type="submit"
                disabled={cancelLoading}
                className="btn-danger text-xs"
              >
                {cancelLoading ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
