import React from 'react';
import { useAuth } from '../context/AuthContext';
import { UserCheck, Stethoscope, Shield, Sparkles } from 'lucide-react';

export const QuickRoleSwitcher: React.FC = () => {
  const { user, quickSwitchRole, loading } = useAuth();

  const demoAccounts = [
    {
      role: 'PATIENT' as const,
      email: 'patient@health.demo',
      name: 'Johnathan Doe',
      label: 'Patient Portal',
      icon: UserCheck,
      color: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
      activeColor: 'bg-emerald-600 text-white border-emerald-600 shadow-xs ring-2 ring-emerald-300',
    },
    {
      role: 'DOCTOR' as const,
      email: 'doctor.smith@health.demo',
      name: 'Dr. Smith (Cardiology)',
      label: 'Dr. Smith',
      icon: Stethoscope,
      color: 'bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100',
      activeColor: 'bg-teal-600 text-white border-teal-600 shadow-xs ring-2 ring-teal-300',
    },
    {
      role: 'DOCTOR' as const,
      email: 'doctor.chen@health.demo',
      name: 'Dr. Chen (Dermatology)',
      label: 'Dr. Chen',
      icon: Stethoscope,
      color: 'bg-cyan-50 text-cyan-700 border-cyan-200 hover:bg-cyan-100',
      activeColor: 'bg-cyan-600 text-white border-cyan-600 shadow-xs ring-2 ring-cyan-300',
    },
    {
      role: 'ADMIN' as const,
      email: 'admin@health.demo',
      name: 'Dr. Vance (Admin Director)',
      label: 'Admin Portal',
      icon: Shield,
      color: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100',
      activeColor: 'bg-indigo-600 text-white border-indigo-600 shadow-xs ring-2 ring-indigo-300',
    },
  ];

  return (
    <div className="bg-slate-900 text-white px-4 py-2 text-xs border-b border-slate-800 shadow-inner">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-medium text-slate-300">
          <Sparkles className="w-3.5 h-3.5 text-teal-400 animate-pulse" />
          <span className="font-semibold text-white">Live Role Switcher:</span>
          <span className="hidden sm:inline text-slate-400">Click any role to test portal features instantly</span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {demoAccounts.map((acc) => {
            const Icon = acc.icon;
            const isActive = user?.email === acc.email;

            return (
              <button
                key={acc.email}
                disabled={loading}
                onClick={() => quickSwitchRole(acc.role, acc.email)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-medium text-xs transition-all duration-150 ${
                  isActive ? acc.activeColor : acc.color
                }`}
                title={`Switch to ${acc.name}`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{acc.label}</span>
                {isActive && <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
