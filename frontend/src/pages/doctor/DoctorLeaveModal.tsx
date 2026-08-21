import React, { useState } from 'react';
import { Modal } from '../../components/Modal';
import api from '../../services/api';
import { AlertCircle, Calendar, ShieldAlert, CheckCircle2, User, Clock } from 'lucide-react';

interface DoctorLeaveModalProps {
  isOpen: boolean;
  onClose: () => void;
  doctorId: string;
  onLeaveApplied: () => void;
}

export const DoctorLeaveModal: React.FC<DoctorLeaveModalProps> = ({
  isOpen,
  onClose,
  doctorId,
  onLeaveApplied,
}) => {
  const [startDate, setStartDate] = useState(() => {
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 5);
    return nextWeek.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => {
    const nextWeekEnd = new Date();
    nextWeekEnd.setDate(nextWeekEnd.getDate() + 7);
    return nextWeekEnd.toISOString().split('T')[0];
  });
  const [reason, setReason] = useState('Medical Conference / Continuing Education');

  // Conflicts Preview state
  const [conflicts, setConflicts] = useState<any[]>([]);
  const [checkedConflicts, setCheckedConflicts] = useState(false);
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handlePreviewConflicts = async () => {
    try {
      setChecking(true);
      setErrorMsg(null);

      const res = await api.post('/leaves/preview', {
        doctorId,
        startDate,
        endDate,
      });

      if (res.data.success) {
        setConflicts(res.data.conflicts || []);
        setCheckedConflicts(true);
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to check leave conflicts.');
    } finally {
      setChecking(false);
    }
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      setSubmitting(true);
      setErrorMsg(null);

      const res = await api.post('/leaves/apply', {
        doctorId,
        startDate,
        endDate,
        reason,
      });

      if (res.data.success) {
        onLeaveApplied();
        onClose();
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to apply leave.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="📅 Schedule Doctor Leave & Manage Conflicts"
      subtitle="Mark unavailable dates. Existing patient bookings will be notified with priority rescheduling."
      maxWidth="2xl"
    >
      <form onSubmit={handleApplyLeave} className="space-y-5">
        {/* Error Alert */}
        {errorMsg && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Date Range Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Leave Start Date</label>
            <input
              type="date"
              min={new Date().toISOString().split('T')[0]}
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setCheckedConflicts(false);
              }}
              className="glass-input text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Leave End Date</label>
            <input
              type="date"
              min={startDate}
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setCheckedConflicts(false);
              }}
              className="glass-input text-xs"
            />
          </div>
        </div>

        {/* Reason */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Leave</label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Annual leave, Medical conference, Personal emergency"
            className="glass-input text-xs"
          />
        </div>

        {/* Check Overlapping Appointments Button */}
        <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl">
          <div className="text-xs text-slate-600">
            <span className="font-semibold text-slate-800">Conflict Detection Engine</span>
            <p className="text-[11px] text-slate-500">Scan database for patient bookings during this date range</p>
          </div>
          <button
            type="button"
            disabled={checking}
            onClick={handlePreviewConflicts}
            className="btn-secondary text-xs py-1.5 px-3"
          >
            {checking ? 'Scanning...' : 'Scan Overlaps'}
          </button>
        </div>

        {/* Conflicts Preview Section */}
        {checkedConflicts && (
          <div className="space-y-3 animate-fade-in">
            {conflicts.length === 0 ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>No existing patient bookings will be impacted during this leave period.</span>
              </div>
            ) : (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl space-y-3">
                <div className="flex items-center gap-2 text-rose-900 font-bold text-xs">
                  <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
                  <span>
                    ⚠️ {conflicts.length} Active Patient Bookings Will Be Cancelled & Notified:
                  </span>
                </div>

                <div className="border border-rose-200/80 rounded-xl overflow-hidden text-xs max-h-48 overflow-y-auto bg-white">
                  <table className="w-full text-left">
                    <thead className="bg-rose-100/70 text-rose-900 font-semibold border-b border-rose-200">
                      <tr>
                        <th className="p-2">Date & Time</th>
                        <th className="p-2">Patient</th>
                        <th className="p-2">Contact</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rose-100">
                      {conflicts.map((c) => (
                        <tr key={c.id}>
                          <td className="p-2 font-semibold text-slate-800">
                            {c.appointmentDate} at {c.startTime}
                          </td>
                          <td className="p-2 text-slate-700">{c.patientName}</td>
                          <td className="p-2 text-slate-500">{c.patientEmail}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="text-[11px] text-rose-800">
                  By submitting, these appointments will be marked as cancelled due to leave, and automated email alerts with priority rebooking links will be dispatched immediately.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Action Controls */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
          <button type="button" onClick={onClose} className="btn-secondary text-xs">
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary text-xs py-2 px-4 bg-gradient-to-r from-teal-600 to-teal-700"
          >
            {submitting ? 'Applying & Notifying...' : 'Confirm & Apply Leave'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
