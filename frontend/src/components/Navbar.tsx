import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Activity,
  Calendar,
  Pill,
  Users,
  Clock,
  ShieldAlert,
  LogOut,
  User,
  HeartPulse,
  LayoutDashboard,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isActive = (path: string) => location.pathname === path;

  const linkClass = (path: string) =>
    `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150 ${
      isActive(path)
        ? 'bg-teal-50 text-teal-700 font-semibold shadow-2xs'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80 shadow-2xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo */}
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-700 to-teal-500 flex items-center justify-center text-white shadow-sm shadow-teal-500/20 group-hover:scale-105 transition-transform">
                <HeartPulse className="w-5 h-5" />
              </div>
              <div>
                <span className="text-lg font-bold bg-gradient-to-r from-slate-900 via-teal-900 to-teal-700 bg-clip-text text-transparent">
                  CareFlow
                </span>
                <span className="text-[10px] block font-semibold text-teal-600 tracking-wider uppercase -mt-1">
                  Health System
                </span>
              </div>
            </Link>

            {/* Role-Specific Navigation Menu */}
            {user && (
              <nav className="hidden md:flex items-center gap-1.5 ml-4">
                {user.role === 'PATIENT' && (
                  <>
                    <Link to="/doctors" className={linkClass('/doctors')}>
                      <Users className="w-4 h-4 text-teal-600" />
                      <span>Find Doctors</span>
                    </Link>
                    <Link to="/appointments" className={linkClass('/appointments')}>
                      <Calendar className="w-4 h-4 text-teal-600" />
                      <span>My Appointments</span>
                    </Link>
                    <Link to="/medications" className={linkClass('/medications')}>
                      <Pill className="w-4 h-4 text-teal-600" />
                      <span>Medication Tracker</span>
                    </Link>
                  </>
                )}

                {user.role === 'DOCTOR' && (
                  <>
                    <Link to="/doctor/dashboard" className={linkClass('/doctor/dashboard')}>
                      <LayoutDashboard className="w-4 h-4 text-teal-600" />
                      <span>Doctor Schedule & Queue</span>
                    </Link>
                    <Link to="/doctor/leaves" className={linkClass('/doctor/leaves')}>
                      <Clock className="w-4 h-4 text-teal-600" />
                      <span>Leave & Availability</span>
                    </Link>
                  </>
                )}

                {user.role === 'ADMIN' && (
                  <>
                    <Link to="/admin" className={linkClass('/admin')}>
                      <Activity className="w-4 h-4 text-teal-600" />
                      <span>Clinic Analytics</span>
                    </Link>
                    <Link to="/admin/appointments" className={linkClass('/admin/appointments')}>
                      <Calendar className="w-4 h-4 text-teal-600" />
                      <span>All Appointments</span>
                    </Link>
                    <Link to="/admin/leaves" className={linkClass('/admin/leaves')}>
                      <ShieldAlert className="w-4 h-4 text-teal-600" />
                      <span>Leave Conflict Resolver</span>
                    </Link>
                    <Link to="/admin/audit" className={linkClass('/admin/audit')}>
                      <Clock className="w-4 h-4 text-teal-600" />
                      <span>Audit & Cron Logs</span>
                    </Link>
                  </>
                )}
              </nav>
            )}
          </div>

          {/* User Status / Auth Controls */}
          <div className="flex items-center gap-3">
            {user ? (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2.5 bg-slate-100/80 border border-slate-200/80 px-3 py-1.5 rounded-xl">
                  <div className="w-7 h-7 rounded-lg bg-teal-600 text-white flex items-center justify-center font-bold text-xs">
                    {user.name.charAt(0)}
                  </div>
                  <div className="text-left hidden sm:block">
                    <p className="text-xs font-semibold text-slate-800 leading-tight">{user.name}</p>
                    <span className="text-[10px] font-bold text-teal-700 uppercase tracking-wider">
                      {user.role} {user.doctorProfile ? `• ${user.doctorProfile.specialization}` : ''}
                    </span>
                  </div>
                </div>

                <button
                  onClick={handleLogout}
                  className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login" className="btn-secondary text-xs py-2 px-3.5">
                  Sign In
                </Link>
                <Link to="/register" className="btn-primary text-xs py-2 px-3.5">
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
