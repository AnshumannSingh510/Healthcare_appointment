import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import api from '../../services/api';
import { MedicationLog, Prescription } from '../../types';
import {
  Pill,
  CheckCircle2,
  Clock,
  Calendar,
  AlertTriangle,
  Sun,
  Sunset,
  Moon,
  Coffee,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';

export const MedicationTracker: React.FC = () => {
  const [scheduleDate, setScheduleDate] = useState<string>(
    () => new Date().toISOString().split('T')[0]
  );
  const [logs, setLogs] = useState<MedicationLog[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [adherenceRate, setAdherenceRate] = useState<number>(100);
  const [totalDoses, setTotalDoses] = useState<number>(0);
  const [takenDoses, setTakenDoses] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMedications();
  }, [scheduleDate]);

  const fetchMedications = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/medications/schedule?date=${scheduleDate}`);
      if (res.data.success) {
        setLogs(res.data.logs);
        setAdherenceRate(res.data.adherenceRate);
        setTotalDoses(res.data.totalDoses);
        setTakenDoses(res.data.takenDoses);
        setPrescriptions(res.data.activePrescriptions || []);
      }
    } catch (err) {
      console.error('Failed to load medication schedule:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (logId: string, status: 'TAKEN' | 'SKIPPED') => {
    try {
      const res = await api.post(`/medications/logs/${logId}/status`, { status });
      if (res.data.success) {
        if (status === 'TAKEN') {
          confetti({
            particleCount: 50,
            spread: 60,
            origin: { y: 0.7 },
          });
        }
        fetchMedications();
      }
    } catch (err) {
      console.error('Failed to update dose status:', err);
    }
  };

  const slotIcons = {
    MORNING: { icon: Coffee, label: 'Morning Dose (8:00 AM)', color: 'text-amber-600 bg-amber-50 border-amber-200' },
    AFTERNOON: { icon: Sun, label: 'Afternoon Dose (1:00 PM)', color: 'text-orange-600 bg-orange-50 border-orange-200' },
    EVENING: { icon: Sunset, label: 'Evening Dose (7:00 PM)', color: 'text-indigo-600 bg-indigo-50 border-indigo-200' },
    NIGHT: { icon: Moon, label: 'Night / Bedtime Dose (10:00 PM)', color: 'text-purple-600 bg-purple-50 border-purple-200' },
  };

  const slotsOrder: ('MORNING' | 'AFTERNOON' | 'EVENING' | 'NIGHT')[] = [
    'MORNING',
    'AFTERNOON',
    'EVENING',
    'NIGHT',
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner & Adherence Score */}
      <div className="glass-card p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-xs font-semibold uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" /> Automated Background Reminders Active
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Daily Medication & Adherence Tracker
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Stay on track with prescription frequencies, timings, and automated health reminders.
          </p>
        </div>

        {/* Adherence Progress Metric */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 flex items-center gap-4 shrink-0">
          <div className="relative w-14 h-14 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
              <path
                className="text-slate-200"
                strokeWidth="3.5"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className="text-teal-600 transition-all duration-1000 ease-out"
                strokeDasharray={`${adherenceRate}, 100`}
                strokeWidth="3.5"
                strokeLinecap="round"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
            </svg>
            <span className="absolute text-xs font-extrabold text-slate-900">{adherenceRate}%</span>
          </div>

          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Today's Adherence
            </span>
            <p className="text-sm font-bold text-slate-800">
              {takenDoses} of {totalDoses} Doses Taken
            </p>
            <span className="text-[11px] text-teal-700 font-semibold">
              {totalDoses === 0 ? 'No doses today' : takenDoses === totalDoses ? '🌟 Perfect Streak!' : 'Keep going!'}
            </span>
          </div>
        </div>
      </div>

      {/* Date Picker */}
      <div className="flex items-center justify-between gap-4 glass-card p-4">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-teal-600" />
          <span className="text-xs font-bold text-slate-700">Schedule Date:</span>
          <input
            type="date"
            value={scheduleDate}
            onChange={(e) => setScheduleDate(e.target.value)}
            className="glass-input text-xs py-1.5 px-3 max-w-xs font-semibold"
          />
        </div>

        <button
          onClick={() => setScheduleDate(new Date().toISOString().split('T')[0])}
          className="btn-secondary text-xs py-1.5 px-3"
        >
          Today
        </button>
      </div>

      {/* Today's Medication Slots */}
      {loading ? (
        <div className="p-16 text-center text-slate-500">
          <div className="w-8 h-8 border-3 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-medium">Loading your prescription timetable...</p>
        </div>
      ) : logs.length === 0 ? (
        <div className="p-12 text-center glass-card">
          <Pill className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">No active medication logs</h3>
          <p className="text-xs text-slate-500 mt-1">
            You do not have any prescribed medications scheduled for {scheduleDate}.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {slotsOrder.map((slotKey) => {
            const slotLogs = logs.filter((l) => l.scheduledSlot === slotKey);
            if (slotLogs.length === 0) return null;

            const { icon: SlotIcon, label, color } = slotIcons[slotKey];

            return (
              <div key={slotKey} className="space-y-3">
                {/* Slot Header */}
                <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold ${color}`}>
                  <SlotIcon className="w-4 h-4" />
                  <span>{label}</span>
                </div>

                {/* Dose Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {slotLogs.map((log) => {
                    const isTaken = log.status === 'TAKEN';
                    const isSkipped = log.status === 'SKIPPED';

                    return (
                      <div
                        key={log.id}
                        className={`glass-card p-4 transition-all duration-200 flex flex-col justify-between ${
                          isTaken
                            ? 'border-emerald-300 bg-emerald-50/40'
                            : isSkipped
                            ? 'border-slate-300 bg-slate-100/50 opacity-60'
                            : 'hover:border-teal-300'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div
                                className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs ${
                                  isTaken
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-teal-50 text-teal-700'
                                }`}
                              >
                                <Pill className="w-5 h-5" />
                              </div>
                              <div>
                                <h4 className="font-bold text-slate-900 text-sm">
                                  {log.prescription?.medicationName}
                                </h4>
                                <p className="text-xs text-slate-500 font-medium">
                                  Dosage: <strong>{log.prescription?.dosage}</strong> •{' '}
                                  {log.prescription?.timing}
                                </p>
                              </div>
                            </div>

                            {/* Status Tag */}
                            {isTaken ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Taken
                              </span>
                            ) : isSkipped ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 bg-slate-200 px-2.5 py-0.5 rounded-full">
                                Skipped
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-100 px-2.5 py-0.5 rounded-full">
                                <Clock className="w-3.5 h-3.5" /> Pending
                              </span>
                            )}
                          </div>

                          {log.prescription?.instructions && (
                            <p className="text-xs text-slate-600 mt-3 p-2 bg-white rounded-lg border border-slate-100">
                              <span className="font-semibold text-slate-700">Instructions: </span>
                              {log.prescription.instructions}
                            </p>
                          )}
                        </div>

                        {/* Action Buttons */}
                        <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                          {!isTaken && (
                            <button
                              onClick={() => handleUpdateStatus(log.id, 'TAKEN')}
                              className="btn-primary text-xs py-1.5 px-3 bg-gradient-to-r from-emerald-600 to-teal-600"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Mark as Taken</span>
                            </button>
                          )}
                          {!isSkipped && !isTaken && (
                            <button
                              onClick={() => handleUpdateStatus(log.id, 'SKIPPED')}
                              className="btn-secondary text-xs py-1.5 px-3 text-slate-500 hover:text-slate-700"
                            >
                              Skip
                            </button>
                          )}
                          {isTaken && (
                            <button
                              onClick={() => handleUpdateStatus(log.id, 'TAKEN')}
                              className="text-xs text-slate-400 hover:text-slate-600 font-medium"
                            >
                              Undo
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Active Prescriptions Table */}
      {prescriptions.length > 0 && (
        <div className="glass-card p-5 space-y-3 mt-8">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-600" />
            <span>Active Prescription Regimens</span>
          </h3>

          <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-2.5">Medication</th>
                  <th className="p-2.5">Dosage</th>
                  <th className="p-2.5">Frequency</th>
                  <th className="p-2.5">Timing</th>
                  <th className="p-2.5">Valid Range</th>
                  <th className="p-2.5">Doctor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {prescriptions.map((rx) => (
                  <tr key={rx.id}>
                    <td className="p-2.5 font-bold text-slate-900">{rx.medicationName}</td>
                    <td className="p-2.5 text-slate-600">{rx.dosage}</td>
                    <td className="p-2.5 text-slate-600">{rx.frequency}</td>
                    <td className="p-2.5 text-slate-600">{rx.timing}</td>
                    <td className="p-2.5 text-slate-600">
                      {rx.startDate} to {rx.endDate} ({rx.durationDays}d)
                    </td>
                    <td className="p-2.5 text-slate-600">{rx.doctor?.name || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
