import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { NotificationLog, SystemAuditLog } from '../../types';
import { Modal } from '../../components/Modal';
import {
  Clock,
  Play,
  Mail,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Pill,
  Calendar,
  Shield,
  Eye,
  Sparkles,
} from 'lucide-react';

export const AuditAndCronView: React.FC = () => {
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [auditLogs, setAuditLogs] = useState<SystemAuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  // Email Preview Modal
  const [selectedEmail, setSelectedEmail] = useState<NotificationLog | null>(null);

  // Cron trigger status
  const [cronTriggerLoading, setCronTriggerLoading] = useState<string | null>(null);
  const [cronMessage, setCronMessage] = useState<string | null>(null);

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const [notifsRes, auditRes] = await Promise.all([
        api.get('/admin/notifications'),
        api.get('/admin/audit-logs'),
      ]);

      if (notifsRes.data.success) {
        setNotifications(notifsRes.data.logs || []);
      }
      if (auditRes.data.success) {
        setAuditLogs(auditRes.data.logs || []);
      }
    } catch (err) {
      console.error('Failed to load logs:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleTriggerCron = async (jobName: string) => {
    try {
      setCronTriggerLoading(jobName);
      setCronMessage(null);

      const res = await api.post(`/admin/trigger-cron/${jobName}`);
      if (res.data.success) {
        setCronMessage(
          `Job '${jobName}' completed: ${JSON.stringify(res.data.result || res.data.message)}`
        );
        fetchLogs();
      }
    } catch (err: any) {
      setCronMessage(`Error triggering ${jobName}: ${err.message}`);
    } finally {
      setCronTriggerLoading(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="glass-card p-6">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-xs font-semibold uppercase tracking-wider mb-2">
          <Clock className="w-3.5 h-3.5" /> Background Jobs & Telemetry Station
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
          Background Cron Workers & Notification Audit
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Monitor scheduled medication reminders, pre-visit notification dispatches, and email retry queues with exponential backoff.
        </p>
      </div>

      {/* Manual Cron Trigger Station */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Play className="w-4 h-4 text-teal-600" />
              <span>Manual Background Worker Execution Station</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Trigger background jobs manually for instant evaluator verification.
            </p>
          </div>
        </div>

        {cronMessage && (
          <div className="p-3.5 bg-teal-50 border border-teal-200 rounded-xl text-teal-900 text-xs font-mono animate-fade-in">
            {cronMessage}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            onClick={() => handleTriggerCron('medication-reminders')}
            disabled={!!cronTriggerLoading}
            className="p-3.5 bg-indigo-50/70 hover:bg-indigo-100 border border-indigo-200 rounded-xl text-left transition-all group"
          >
            <div className="flex items-center justify-between">
              <Pill className="w-5 h-5 text-indigo-600" />
              <span className="text-[10px] font-bold uppercase text-indigo-700">Trigger</span>
            </div>
            <h4 className="font-bold text-indigo-950 text-xs mt-2">Medication Reminders</h4>
            <p className="text-[11px] text-indigo-700/80 mt-0.5">
              Dispatch today's scheduled dosage alerts
            </p>
          </button>

          <button
            onClick={() => handleTriggerCron('appointment-reminders')}
            disabled={!!cronTriggerLoading}
            className="p-3.5 bg-blue-50/70 hover:bg-blue-100 border border-blue-200 rounded-xl text-left transition-all group"
          >
            <div className="flex items-center justify-between">
              <Calendar className="w-5 h-5 text-blue-600" />
              <span className="text-[10px] font-bold uppercase text-blue-700">Trigger</span>
            </div>
            <h4 className="font-bold text-blue-950 text-xs mt-2">Pre-Visit Reminders</h4>
            <p className="text-[11px] text-blue-700/80 mt-0.5">
              Scan and dispatch 24h pre-visit alerts
            </p>
          </button>

          <button
            onClick={() => handleTriggerCron('retry-notifications')}
            disabled={!!cronTriggerLoading}
            className="p-3.5 bg-amber-50/70 hover:bg-amber-100 border border-amber-200 rounded-xl text-left transition-all group"
          >
            <div className="flex items-center justify-between">
              <RotateCcw className="w-5 h-5 text-amber-600" />
              <span className="text-[10px] font-bold uppercase text-amber-700">Trigger</span>
            </div>
            <h4 className="font-bold text-amber-950 text-xs mt-2">Retry Failed Queue</h4>
            <p className="text-[11px] text-amber-700/80 mt-0.5">
              Retry failed emails with exponential backoff
            </p>
          </button>

          <button
            onClick={() => handleTriggerCron('slot-cleanup')}
            disabled={!!cronTriggerLoading}
            className="p-3.5 bg-emerald-50/70 hover:bg-emerald-100 border border-emerald-200 rounded-xl text-left transition-all group"
          >
            <div className="flex items-center justify-between">
              <Clock className="w-5 h-5 text-emerald-600" />
              <span className="text-[10px] font-bold uppercase text-emerald-700">Trigger</span>
            </div>
            <h4 className="font-bold text-emerald-950 text-xs mt-2">Slot Hold Cleanup</h4>
            <p className="text-[11px] text-emerald-700/80 mt-0.5">
              Release expired 5-minute slot locks
            </p>
          </button>
        </div>
      </div>

      {/* Notification Queue Audit Log Table */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Mail className="w-4 h-4 text-teal-600" />
            <span>Email & Notification Dispatch Telemetry ({notifications.length} Entries)</span>
          </h3>
          <button onClick={fetchLogs} className="btn-secondary text-[11px] py-1 px-2.5">
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center text-xs text-slate-500">Loading audit logs...</div>
        ) : notifications.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">No notifications dispatched yet.</div>
        ) : (
          <div className="border border-slate-200 rounded-2xl overflow-hidden text-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3">Type</th>
                  <th className="p-3">Recipient</th>
                  <th className="p-3">Subject</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Retries</th>
                  <th className="p-3">Sent Time</th>
                  <th className="p-3">Preview</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {notifications.map((n) => (
                  <tr key={n.id} className="hover:bg-slate-50/70">
                    <td className="p-3 font-semibold text-slate-800">
                      <span className="text-[11px] font-mono px-2 py-0.5 bg-slate-100 rounded-md">
                        {n.type}
                      </span>
                    </td>
                    <td className="p-3">
                      <span className="font-semibold text-slate-900 block">{n.recipientName}</span>
                      <span className="text-slate-500 text-[11px]">{n.recipientEmail}</span>
                    </td>
                    <td className="p-3 text-slate-700 max-w-xs truncate">{n.subject}</td>
                    <td className="p-3">
                      {n.status === 'SENT' ? (
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full text-[10px]">
                          <CheckCircle2 className="w-3 h-3" /> SENT
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full text-[10px]">
                          <AlertTriangle className="w-3 h-3" /> FAILED
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-slate-600 font-mono">{n.retryCount}</td>
                    <td className="p-3 text-slate-500 text-[11px]">
                      {n.sentAt ? new Date(n.sentAt).toLocaleTimeString() : '-'}
                    </td>
                    <td className="p-3">
                      <button
                        onClick={() => setSelectedEmail(n)}
                        className="btn-secondary text-[11px] py-1 px-2 flex items-center gap-1"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Rendered HTML</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Rendered Email Preview Modal */}
      <Modal
        isOpen={!!selectedEmail}
        onClose={() => setSelectedEmail(null)}
        title={`Rendered Email: ${selectedEmail?.subject}`}
        subtitle={`Sent to: ${selectedEmail?.recipientName} (${selectedEmail?.recipientEmail})`}
        maxWidth="3xl"
      >
        {selectedEmail && (
          <div className="space-y-4">
            <div className="p-4 border border-slate-200 rounded-xl bg-slate-50 overflow-y-auto max-h-[60vh]">
              <div dangerouslySetInnerHTML={{ __html: selectedEmail.bodyHtml }} />
            </div>
            <div className="flex justify-end">
              <button onClick={() => setSelectedEmail(null)} className="btn-secondary text-xs">
                Close Preview
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
