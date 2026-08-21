import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { AdminAnalyticsStats, DoctorCatalogItem, Appointment } from '../../types';
import { UrgencyBadge } from '../../components/UrgencyBadge';
import { AddDoctorModal } from './AddDoctorModal';
import {
  Activity,
  Users,
  Calendar,
  DollarSign,
  HeartPulse,
  Clock,
  ShieldCheck,
  PlusCircle,
  TrendingUp,
  Mail,
  AlertCircle,
  FileText,
  ChevronRight,
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const [stats, setStats] = useState<AdminAnalyticsStats | null>(null);
  const [recentAppointments, setRecentAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<DoctorCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddDoctorOpen, setIsAddDoctorOpen] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [analyticsRes, doctorsRes] = await Promise.all([
        api.get('/admin/analytics'),
        api.get('/doctors'),
      ]);

      if (analyticsRes.data.success) {
        setStats(analyticsRes.data.stats);
        setRecentAppointments(analyticsRes.data.recentAppointments || []);
      }
      if (doctorsRes.data.success) {
        setDoctors(doctorsRes.data.doctors || []);
      }
    } catch (err) {
      console.error('Failed to load admin analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="glass-card p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold uppercase tracking-wider mb-2">
            <Activity className="w-3.5 h-3.5" /> Executive Medical Administration
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Clinic Operations & Real-Time Analytics
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Overview of appointment queues, doctor rosters, AI symptom triage distributions, and notification deliveries.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsAddDoctorOpen(true)}
            className="btn-primary text-xs py-2 px-3.5"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Onboard Doctor</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Row */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-card p-4 space-y-1">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold uppercase tracking-wider">Total Consultations</span>
              <Calendar className="w-4 h-4 text-teal-600" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900">{stats.totalAppointments}</p>
            <span className="text-[11px] text-teal-700 font-medium">
              {stats.completionRate}% Completion Rate
            </span>
          </div>

          <div className="glass-card p-4 space-y-1">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold uppercase tracking-wider">Estimated Revenue</span>
              <DollarSign className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900">${stats.totalRevenue}</p>
            <span className="text-[11px] text-emerald-700 font-medium">Completed visits</span>
          </div>

          <div className="glass-card p-4 space-y-1">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold uppercase tracking-wider">Active Doctors</span>
              <Users className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900">{stats.totalDoctors}</p>
            <span className="text-[11px] text-slate-500 font-medium">{stats.totalPatients} Registered Patients</span>
          </div>

          <div className="glass-card p-4 space-y-1">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold uppercase tracking-wider">Notification Delivery</span>
              <Mail className="w-4 h-4 text-purple-600" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900">{stats.notificationBreakdown.SENT}</p>
            <span className="text-[11px] text-purple-700 font-medium">
              Emails & Calendar syncs dispatched
            </span>
          </div>
        </div>
      )}

      {/* AI Triage Urgency Distribution & Quick Jump Row */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Urgency Distribution */}
          <div className="glass-card p-5 space-y-3 md:col-span-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <HeartPulse className="w-4 h-4 text-teal-600" />
                <span>AI Pre-Visit Symptom Triage Urgency Breakdown</span>
              </h3>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-center">
                <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wider block">
                  🔴 High Urgency
                </span>
                <span className="text-xl font-extrabold text-rose-900 mt-1 block">
                  {stats.urgencyBreakdown.HIGH}
                </span>
                <span className="text-[10px] text-rose-700">Immediate attention</span>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-center">
                <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider block">
                  🟡 Medium Priority
                </span>
                <span className="text-xl font-extrabold text-amber-900 mt-1 block">
                  {stats.urgencyBreakdown.MEDIUM}
                </span>
                <span className="text-[10px] text-amber-700">Standard clinical care</span>
              </div>

              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
                <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">
                  🟢 Low Priority
                </span>
                <span className="text-xl font-extrabold text-emerald-900 mt-1 block">
                  {stats.urgencyBreakdown.LOW}
                </span>
                <span className="text-[10px] text-emerald-700">Routine follow-ups</span>
              </div>
            </div>
          </div>

          {/* Quick Hub Navigation */}
          <div className="glass-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-teal-600" />
              <span>Admin Management Hub</span>
            </h3>

            <div className="space-y-2 text-xs">
              <Link
                to="/admin/appointments"
                className="p-2.5 bg-slate-50 hover:bg-teal-50 border border-slate-200 rounded-xl flex items-center justify-between text-slate-700 font-semibold transition-colors"
              >
                <span>All Appointments & Records</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </Link>
              <Link
                to="/admin/leaves"
                className="p-2.5 bg-slate-50 hover:bg-teal-50 border border-slate-200 rounded-xl flex items-center justify-between text-slate-700 font-semibold transition-colors"
              >
                <span>Leave Conflict Resolver</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </Link>
              <Link
                to="/admin/audit"
                className="p-2.5 bg-slate-50 hover:bg-teal-50 border border-slate-200 rounded-xl flex items-center justify-between text-slate-700 font-semibold transition-colors"
              >
                <span>Cron Logs & Email Audit</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Doctor Roster Table */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-teal-600" />
            <span>Clinic Doctor Profiles & Schedules</span>
          </h3>
          <span className="text-xs text-slate-500 font-medium">{doctors.length} Doctors Active</span>
        </div>

        <div className="border border-slate-200 rounded-2xl overflow-hidden text-xs">
          <table className="w-full text-left">
            <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
              <tr>
                <th className="p-3">Doctor Name</th>
                <th className="p-3">Specialization</th>
                <th className="p-3">Experience</th>
                <th className="p-3">Working Shift</th>
                <th className="p-3">Slot Duration</th>
                <th className="p-3">Fee</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {doctors.map((doc) => (
                <tr key={doc.id} className="hover:bg-slate-50/70">
                  <td className="p-3 font-bold text-slate-900">{doc.name}</td>
                  <td className="p-3 text-slate-700">{doc.specialization}</td>
                  <td className="p-3 text-slate-600">{doc.experienceYears} Years</td>
                  <td className="p-3 text-slate-600">
                    {doc.startHour} - {doc.endHour}
                  </td>
                  <td className="p-3 text-slate-600">{doc.slotDurationMinutes} mins</td>
                  <td className="p-3 font-bold text-teal-800">${doc.consultationFee}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Doctor Modal */}
      <AddDoctorModal
        isOpen={isAddDoctorOpen}
        onClose={() => setIsAddDoctorOpen(false)}
        onDoctorCreated={() => {
          fetchDashboardData();
        }}
      />
    </div>
  );
};
