import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { DoctorCatalogItem } from '../../types';
import { BookingWizardModal } from './BookingWizardModal';
import {
  Search,
  Stethoscope,
  Star,
  Clock,
  DollarSign,
  Calendar,
  Sparkles,
  Award,
  CheckCircle,
} from 'lucide-react';

export const DoctorSearch: React.FC = () => {
  const [doctors, setDoctors] = useState<DoctorCatalogItem[]>([]);
  const [specializations, setSpecializations] = useState<string[]>(['All']);
  const [selectedSpec, setSelectedSpec] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Booking Modal State
  const [selectedDoctor, setSelectedDoctor] = useState<DoctorCatalogItem | null>(null);
  const [isBookingOpen, setIsBookingOpen] = useState(false);

  useEffect(() => {
    fetchDoctors();
  }, [selectedSpec, searchQuery]);

  const fetchDoctors = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedSpec !== 'All') params.append('specialization', selectedSpec);
      if (searchQuery.trim()) params.append('search', searchQuery.trim());

      const res = await api.get(`/doctors?${params.toString()}`);
      if (res.data.success) {
        setDoctors(res.data.doctors);
        if (res.data.specializations) {
          setSpecializations(res.data.specializations);
        }
      }
    } catch (err) {
      console.error('Failed to load doctors catalog:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative rounded-3xl bg-gradient-to-r from-teal-800 via-teal-700 to-slate-900 text-white p-6 sm:p-8 overflow-hidden shadow-lg">
        <div className="absolute right-0 top-0 -mt-8 -mr-8 w-64 h-64 bg-teal-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/20 border border-teal-400/30 text-teal-200 text-xs font-semibold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5" /> AI-Powered Clinical Care
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Find the Right Doctor & Book in Seconds
          </h1>
          <p className="text-sm sm:text-base text-teal-100/90 mt-2">
            Share symptoms beforehand, get real-time AI triage, and lock your consultation with instant calendar sync.
          </p>
        </div>
      </div>

      {/* Search & Specialty Filter Bar */}
      <div className="glass-card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by doctor name, specialty, or condition..."
              className="glass-input pl-10"
            />
          </div>
        </div>

        {/* Specialization Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <span className="text-slate-400 font-semibold uppercase text-[10px] tracking-wider shrink-0">
            Specialty:
          </span>
          {specializations.map((spec) => (
            <button
              key={spec}
              onClick={() => setSelectedSpec(spec)}
              className={`px-3 py-1.5 rounded-xl font-semibold whitespace-nowrap transition-all duration-150 ${
                selectedSpec === spec
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
              }`}
            >
              {spec}
            </button>
          ))}
        </div>
      </div>

      {/* Doctors Catalog Grid */}
      {loading ? (
        <div className="p-16 text-center text-slate-500">
          <div className="w-8 h-8 border-3 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-medium">Loading verified medical specialists...</p>
        </div>
      ) : doctors.length === 0 ? (
        <div className="p-12 text-center glass-card">
          <Stethoscope className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">No doctors found</h3>
          <p className="text-xs text-slate-500 mt-1">Try adjusting your specialty filter or search term.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {doctors.map((doc) => (
            <div
              key={doc.id}
              className="glass-card-hover p-5 flex flex-col justify-between"
            >
              <div>
                {/* Doctor Card Top */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-teal-600 to-teal-400 text-white flex items-center justify-center font-bold text-base shadow-sm">
                      {doc.name.replace('Dr. ', '').charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-base leading-snug">{doc.name}</h3>
                      <span className="inline-block px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 text-xs font-semibold border border-teal-100 mt-0.5">
                        {doc.specialization}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 bg-amber-50 text-amber-700 px-2 py-1 rounded-lg text-xs font-bold border border-amber-200">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                    <span>{doc.rating.toFixed(1)}</span>
                  </div>
                </div>

                {/* Bio */}
                <p className="text-xs text-slate-600 mt-3 line-clamp-2 leading-relaxed">
                  {doc.bio || `Specialized practitioner providing tailored consultations in ${doc.specialization}.`}
                </p>

                {/* Details Badges */}
                <div className="grid grid-cols-2 gap-2 mt-4 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    <span>{doc.experienceYears} Years Exp.</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    <span>{doc.slotDurationMinutes} min / slot</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    <span>{doc.startHour} - {doc.endHour}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Accepting Patients</span>
                  </div>
                </div>
              </div>

              {/* Card Footer: Fee & Action */}
              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Consultation Fee</span>
                  <span className="text-lg font-extrabold text-slate-900">${doc.consultationFee}</span>
                </div>

                <button
                  onClick={() => {
                    setSelectedDoctor(doc);
                    setIsBookingOpen(true);
                  }}
                  className="btn-primary text-xs py-2 px-4"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Book Slot</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Booking Wizard Modal */}
      <BookingWizardModal
        isOpen={isBookingOpen}
        onClose={() => setIsBookingOpen(false)}
        doctor={selectedDoctor}
        onBookingSuccess={() => {
          fetchDoctors();
        }}
      />
    </div>
  );
};
