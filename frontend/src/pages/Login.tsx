import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { HeartPulse, Lock, Mail, AlertCircle, ArrowRight, Sparkles } from 'lucide-react';

export const Login: React.FC = () => {
  const { login, quickSwitchRole } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('patient@health.demo');
  const [password, setPassword] = useState('password123');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setErrorMsg(null);
      await login(email, password);
      navigate('/');
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (role: 'PATIENT' | 'DOCTOR' | 'ADMIN', demoEmail: string) => {
    try {
      setLoading(true);
      await quickSwitchRole(role, demoEmail);
      navigate('/');
    } catch (err: any) {
      setErrorMsg(err.message || 'Demo login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6 animate-fade-in">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-teal-600 to-teal-400 text-white flex items-center justify-center mx-auto shadow-md shadow-teal-500/20">
            <HeartPulse className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Sign in to CareFlow</h1>
          <p className="text-xs text-slate-500">Access your healthcare portal and consultations</p>
        </div>

        {/* Demo Fast Logins Box */}
        <div className="p-4 bg-teal-50/80 border border-teal-200/90 rounded-2xl space-y-2 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-bold text-teal-900">
            <Sparkles className="w-3.5 h-3.5 text-teal-600" />
            <span>Instant Demo Accounts (1-Click Test Login):</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => handleDemoLogin('PATIENT', 'patient@health.demo')}
              className="p-2 bg-white hover:bg-teal-100/70 border border-teal-200 rounded-xl text-teal-900 transition-colors text-left"
            >
              🧑‍🦱 Patient Portal
              <span className="block text-[10px] text-slate-400 font-normal">patient@health.demo</span>
            </button>

            <button
              type="button"
              onClick={() => handleDemoLogin('DOCTOR', 'doctor.smith@health.demo')}
              className="p-2 bg-white hover:bg-teal-100/70 border border-teal-200 rounded-xl text-teal-900 transition-colors text-left"
            >
              🩺 Doctor (Cardiology)
              <span className="block text-[10px] text-slate-400 font-normal">doctor.smith@health.demo</span>
            </button>

            <button
              type="button"
              onClick={() => handleDemoLogin('DOCTOR', 'doctor.chen@health.demo')}
              className="p-2 bg-white hover:bg-teal-100/70 border border-teal-200 rounded-xl text-teal-900 transition-colors text-left"
            >
              🔬 Doctor (Dermatology)
              <span className="block text-[10px] text-slate-400 font-normal">doctor.chen@health.demo</span>
            </button>

            <button
              type="button"
              onClick={() => handleDemoLogin('ADMIN', 'admin@health.demo')}
              className="p-2 bg-white hover:bg-teal-100/70 border border-teal-200 rounded-xl text-teal-900 transition-colors text-left"
            >
              🛡️ Admin Director
              <span className="block text-[10px] text-slate-400 font-normal">admin@health.demo</span>
            </button>
          </div>
        </div>

        {/* Login Form */}
        <div className="glass-card p-6 shadow-md space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center gap-2 animate-fade-in">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="glass-input pl-9 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="glass-input pl-9 text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-primary text-xs py-2.5"
            >
              {loading ? 'Authenticating...' : 'Sign In to Portal'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <p className="text-center text-xs text-slate-500 pt-2">
            Don't have an account yet?{' '}
            <Link to="/register" className="font-bold text-teal-700 hover:underline">
              Create Account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
