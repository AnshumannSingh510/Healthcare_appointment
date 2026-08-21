import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { DoctorCatalogItem } from '../../types';
import {
  ShieldAlert,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Clock,
  User,
  Plus,
} from 'lucide-react';

export const LeaveConflictResolverView: React.FC = () => {
  const [leaves, setLeaves] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<DoctorCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Form State
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    return d.toISOString().split('T')[0];
  });
  const [reason, setReason] = useState('Scheduled Clinic Absence / Leave');

  // Conflict Preview State
  const [conflicts, setConflicts] = useState<any[]>([]);
  const [checkedConflicts, setCheckedConflicts] = useState(false);
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchLeavesAndDoctors();
  }, []);

  const fetchLeavesAndDoctors = async () => {
    try {
      setLoading(true);
      const [leavesRes, docsRes] = await Promise.all([
        api.get('/leaves/all'),
        api.get('/doctors'),
      ]);

      if (leavesRes.data.success) {
        setLeaves(leavesRes.data.leaves || []);
      }
      if (docsRes.data.success && docsRes.data.doctors.length > 0) {
        setDoctors(docsRes.data.doctors);
        if (!selectedDoctorId) {
          setSelectedDoctorId(docsRes.data.doctors[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load leave records:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePreviewConflicts = async () => {
    if (!selectedDoctorId) return;
    try {
      setChecking(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const res = await api.post('/leaves/preview', {
        doctorId: selectedDoctorId,
        startDate,
        endDate,
      });

      if (res.data.success) {
        setConflicts(res.data.conflicts || []);
        setCheckedConflicts(true);
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to check conflicts.');
    } finally {
      setChecking(false);
    }
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoctorId) return;

    try {
      setSubmitting(true);
      setErrorMsg(null);

      const res = await api.post('/leaves/apply', {
        doctorId: selectedDoctorId,
        startDate,
        endDate,
        reason,
      });

      if (res.data.success) {
        setSuccessMsg(res.data.message);
        setCheckedConflicts(false);
        setConflicts([]);
        fetchLeavesAndDoctors();
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to apply leave.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card p-6">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold uppercase tracking-wider mb-2">
          <ShieldAlert className="w-3.5 h-3.5" /> Doctor Leave & Collision Resolution Center
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
          Leave Management & Patient Collision Handler
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          When a doctor is put on leave, the system atomically identifies all colliding patient appointments, marks them for rescheduling, and triggers priority alert emails.
        </p>
      </div>

      {/* Success / Error alerts */}
      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-xs flex items-center gap-2 animate-fade-in font-medium">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-900 text-xs flex items-center gap-2 animate-fade-in font-medium">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Leave Application & Conflict Scanner Form */}
      <div className="glass-card p-6 space-y-4">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-teal-600" />
          <span>Apply Doctor Leave & Detect Clashing Bookings</span>
        </h3>

        <form onSubmit={handleApplyLeave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Select Doctor</label>
              <select
                value={selectedDoctorId}
                onChange={(e) => {
                  setSelectedDoctorId(e.target.value);
                  setCheckedConflicts(false);
                }}
                className="glass-input text-xs font-medium"
              >
                {doctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name} ({doc.specialization})
                  </option>
                ))}
              </select>
            </div>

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

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Leave</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Annual Medical Conference, Emergency Surgery, Personal Leave"
              className="glass-input text-xs"
            />
          </div>

          {/* Action Row */}
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              disabled={checking}
              onClick={handlePreviewConflicts}
              className="btn-secondary text-xs py-2 px-4"
            >
              {checking ? 'Scanning Database...' : 'Scan Clashing Patient Bookings'}
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary text-xs py-2 px-4 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700"
            >
              {submitting ? 'Applying & Notifying Patients...' : 'Commit Leave & Dispatch Alerts'}
            </button>
          </div>
        </form>

        {/* Live Conflict Scan Results */}
        {checkedConflicts && (
          <div className="mt-4 pt-4 border-t border-slate-100 animate-fade-in space-y-3">
            {conflicts.length === 0 ? (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Zero patient conflicts detected for this period. Safe to apply.</span>
              </div>
            ) : (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl space-y-2.5">
                <div className="flex items-center gap-2 text-rose-900 font-bold text-xs">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>
                    Found {conflicts.length} Conflicting Patient Bookings during {startDate} to {endDate}:
                  </span>
                </div>

                <div className="border border-rose-200 rounded-xl overflow-hidden text-xs bg-white">
                  <table className="w-full text-left">
                    <thead className="bg-rose-100 text-rose-900 font-semibold border-b border-rose-200">
                      <tr>
                        <th className="p-2">Date & Time</th>
                        <th className="p-2">Patient</th>
                        <th className="p-2">Contact Email</th>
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
              </div>
            )}
          </div>
        )}
      </div>

      {/* Existing Approved Leaves Table */}
      <div className="glass-card p-6 space-y-4">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Clock className="w-4 h-4 text-teal-600" />
          <span>Active & Scheduled Clinic Leaves</span>
        </h3>

        {loading ? (
          <div className="p-12 text-center text-xs text-slate-500">Loading leave records...</div>
        ) : leaves.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">No scheduled doctor leaves found.</div>
        ) : (
          <div className="border border-slate-200 rounded-2xl overflow-hidden text-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3">Doctor</th>
                  <th className="p-3">Leave Range</th>
                  <th className="p-3">Reason</th>
                  <th className="p-3">Conflict Resolution</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {leaves.map((l) => (
                  <tr key={l.id}>
                    <td className="p-3 font-bold text-slate-900">{l.doctor?.name}</td>
                    <td className="p-3 text-slate-700 font-medium">
                      {l.startDate} to {l.endDate}
                    </td>
                    <td className="p-3 text-slate-600">{l.reason || '-'}</td>
                    <td className="p-3">
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full text-[10px]">
                        <CheckCircle2 className="w-3 h-3" /> Auto-Resolved
                      </span>
                    </td>
                    <td className="p-3">
                      <span className="font-bold text-teal-800 bg-teal-100 px-2 py-0.5 rounded-full text-[10px]">
                        {l.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
