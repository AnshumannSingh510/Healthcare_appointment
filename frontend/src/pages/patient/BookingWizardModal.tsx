import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Modal } from '../../components/Modal';
import { SlotLockTimer } from '../../components/SlotLockTimer';
import { UrgencyBadge } from '../../components/UrgencyBadge';
import { AddCalendarButton } from '../../components/AddCalendarButton';
import api from '../../services/api';
import { DoctorCatalogItem, SlotAvailabilityResponse, TimeSlot, Appointment } from '../../types';
import {
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  Stethoscope,
  ChevronRight,
  ShieldCheck,
  HeartPulse,
} from 'lucide-react';

interface BookingWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  doctor: DoctorCatalogItem | null;
  onBookingSuccess: () => void;
}

export const BookingWizardModal: React.FC<BookingWizardModalProps> = ({
  isOpen,
  onClose,
  doctor,
  onBookingSuccess,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  });

  const [availability, setAvailability] = useState<SlotAvailabilityResponse | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);

  // Hold Token state
  const [holdToken, setHoldToken] = useState<string | null>(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState<string | null>(null);
  const [holdLoading, setHoldLoading] = useState(false);

  // Symptom Form state
  const [symptoms, setSymptoms] = useState('');
  const [duration, setDuration] = useState('1-3 days');
  const [severity, setSeverity] = useState('5');
  const [allergies, setAllergies] = useState('');
  const [priorTreatments, setPriorTreatments] = useState('');

  // Booking result state
  const [bookingLoading, setBookingLoading] = useState(false);
  const [confirmedAppt, setConfirmedAppt] = useState<Appointment | null>(null);
  const [googleCalendarUrl, setGoogleCalendarUrl] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Fetch slots on doctor / date change
  useEffect(() => {
    if (isOpen && doctor && selectedDate) {
      fetchSlots();
    }
  }, [isOpen, doctor, selectedDate]);

  const fetchSlots = async () => {
    if (!doctor) return;
    try {
      setLoadingSlots(true);
      setErrorMsg(null);
      const res = await api.get(`/doctors/${doctor.id}/slots?date=${selectedDate}`);
      if (res.data.success) {
        setAvailability(res.data);
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to load available slots.');
    } finally {
      setLoadingSlots(false);
    }
  };

  // Step 1: Select slot & acquire 5m lock
  const handleSelectSlot = async (slot: TimeSlot) => {
    if (slot.status !== 'AVAILABLE' && !slot.isCurrentUserHold) return;
    if (!doctor) return;

    try {
      setHoldLoading(true);
      setErrorMsg(null);

      const res = await api.post('/appointments/hold-slot', {
        doctorId: doctor.id,
        appointmentDate: selectedDate,
        startTime: slot.startTime,
        endTime: slot.endTime,
      });

      if (res.data.success) {
        setSelectedSlot(slot);
        setHoldToken(res.data.holdToken);
        setHoldExpiresAt(res.data.expiresAt);
        setStep(2); // Proceed to symptom intake
      }
    } catch (err: any) {
      setErrorMsg(
        err.response?.data?.message ||
          'Could not lock this slot. It might have just been reserved by another patient.'
      );
      fetchSlots(); // Refresh slot list
    } finally {
      setHoldLoading(false);
    }
  };

  // Step 2: Submit symptoms & confirm booking
  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctor || !selectedSlot) return;

    if (!symptoms.trim()) {
      setErrorMsg('Please describe your symptoms to help the doctor prepare.');
      return;
    }

    try {
      setBookingLoading(true);
      setErrorMsg(null);

      const res = await api.post('/appointments/book', {
        doctorId: doctor.id,
        appointmentDate: selectedDate,
        startTime: selectedSlot.startTime,
        symptoms,
        symptomsMetadata: {
          duration,
          severity: `${severity}/10`,
          allergies: allergies.trim() || 'None',
          priorTreatments: priorTreatments.trim() || 'None',
        },
        holdToken,
      });

      if (res.data.success) {
        setConfirmedAppt(res.data.appointment);
        setGoogleCalendarUrl(res.data.googleCalendarUrl);
        setStep(3);
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
        onBookingSuccess();
      }
    } catch (err: any) {
      setErrorMsg(
        err.response?.data?.message || 'Failed to complete booking. Please try another slot.'
      );
    } finally {
      setBookingLoading(false);
    }
  };

  // Reset and close
  const handleClose = () => {
    if (holdToken && step === 2) {
      api.post('/appointments/release-hold', { holdToken }).catch(() => {});
    }
    setStep(1);
    setSelectedSlot(null);
    setHoldToken(null);
    setHoldExpiresAt(null);
    setSymptoms('');
    setErrorMsg(null);
    setConfirmedAppt(null);
    onClose();
  };

  if (!doctor) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={step === 3 ? '🎉 Appointment Confirmed!' : `Book Consultation with ${doctor.name}`}
      subtitle={
        step === 1
          ? 'Step 1 of 2: Choose your preferred consultation date and time slot'
          : step === 2
          ? 'Step 2 of 2: Complete pre-visit symptom triage questionnaire'
          : 'Your consultation has been locked and calendar invitations sent'
      }
      maxWidth={step === 3 ? 'xl' : '2xl'}
    >
      {/* Progress Steps Header */}
      {step < 3 && (
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                step === 1
                  ? 'bg-teal-600 text-white ring-4 ring-teal-100'
                  : 'bg-emerald-500 text-white'
              }`}
            >
              1
            </span>
            <span className={`text-xs font-semibold ${step === 1 ? 'text-teal-900' : 'text-slate-500'}`}>
              Select Time Slot
            </span>
          </div>

          <div className="h-0.5 w-12 bg-slate-200" />

          <div className="flex items-center gap-2">
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                step === 2
                  ? 'bg-teal-600 text-white ring-4 ring-teal-100'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              2
            </span>
            <span className={`text-xs font-semibold ${step === 2 ? 'text-teal-900' : 'text-slate-400'}`}>
              AI Symptom Triage
            </span>
          </div>
        </div>
      )}

      {/* Error Alert */}
      {errorMsg && (
        <div className="mb-4 p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-start gap-2 animate-fade-in">
          <AlertCircle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Booking Notice</p>
            <p>{errorMsg}</p>
          </div>
        </div>
      )}

      {/* STEP 1: Date & Time Slot Selection */}
      {step === 1 && (
        <div className="space-y-5">
          {/* Doctor Snapshot Card */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center font-bold text-sm">
                <Stethoscope className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">{doctor.name}</p>
                <p className="text-xs text-slate-500 font-medium">
                  {doctor.specialization} • {doctor.experienceYears} yrs exp.
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-400 block font-medium">Fee</span>
              <span className="text-sm font-extrabold text-teal-700">${doctor.consultationFee}</span>
            </div>
          </div>

          {/* Date Picker */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-teal-600" />
              <span>Consultation Date</span>
            </label>
            <input
              type="date"
              min={new Date().toISOString().split('T')[0]}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="glass-input font-medium"
            />
          </div>

          {/* Slots Availability Grid */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-teal-600" />
                <span>Available Slots ({doctor.slotDurationMinutes} mins each)</span>
              </label>
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" /> Free
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-amber-500" /> In Checkout
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-slate-300" /> Booked
                </span>
              </div>
            </div>

            {loadingSlots ? (
              <div className="p-8 text-center text-xs text-slate-500">
                <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                Checking real-time slot availability...
              </div>
            ) : availability?.isDoctorOnLeave ? (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs">
                <p className="font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-600" /> Doctor is on scheduled leave on this date.
                </p>
                <p className="mt-1 text-amber-700">Please choose another upcoming date from the calendar.</p>
              </div>
            ) : !availability?.isWorkingDay ? (
              <div className="p-4 bg-slate-100 rounded-xl text-slate-600 text-xs text-center">
                Doctor does not have clinic hours scheduled on this day of the week.
              </div>
            ) : availability?.slots.length === 0 ? (
              <div className="p-4 bg-slate-100 rounded-xl text-slate-600 text-xs text-center">
                No slots found for this date.
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-56 overflow-y-auto p-1">
                {availability?.slots.map((slot) => {
                  const isAvailable = slot.status === 'AVAILABLE' || slot.isCurrentUserHold;
                  const isHeld = slot.status === 'HELD';
                  const isBooked = slot.status === 'BOOKED';

                  return (
                    <button
                      key={slot.startTime}
                      type="button"
                      disabled={!isAvailable || holdLoading}
                      onClick={() => handleSelectSlot(slot)}
                      className={`p-2.5 rounded-xl text-xs font-semibold border transition-all duration-150 text-center ${
                        isAvailable
                          ? 'bg-white hover:bg-teal-50 border-teal-200 text-teal-900 hover:border-teal-400 hover:scale-[1.02] shadow-2xs'
                          : isHeld
                          ? 'bg-amber-50/70 border-amber-200 text-amber-800 cursor-not-allowed opacity-80'
                          : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed opacity-60'
                      }`}
                    >
                      <span>{slot.startTime}</span>
                      <span className="block text-[10px] font-normal opacity-75">
                        {isAvailable ? 'Reserve' : isHeld ? 'In Hold' : 'Booked'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEP 2: Symptom Intake & 5-Min Hold Timer */}
      {step === 2 && selectedSlot && (
        <form onSubmit={handleConfirmBooking} className="space-y-4">
          {/* Active Hold Countdown Bar */}
          {holdExpiresAt && (
            <SlotLockTimer
              expiresAt={holdExpiresAt}
              onExpire={() => {
                setErrorMsg('Your 5-minute slot hold has expired. Please re-select a slot.');
                setStep(1);
              }}
            />
          )}

          <div className="p-3 bg-teal-50/70 border border-teal-200/80 rounded-xl text-xs flex items-center justify-between text-teal-950">
            <div>
              <span className="font-semibold">Selected Time: </span>
              <strong>
                {selectedDate} at {selectedSlot.startTime} - {selectedSlot.endTime}
              </strong>
            </div>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="text-teal-700 underline hover:text-teal-900 font-semibold"
            >
              Change
            </button>
          </div>

          {/* Chief Symptoms */}
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1">
              Describe Your Symptoms <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={3}
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              placeholder="e.g. Sharp pain in lower back since yesterday, radiating to thigh, worsens when sitting..."
              className="glass-input text-xs"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Our AI summary engine will analyze this to generate a clinical triage preview for the doctor.
            </p>
          </div>

          {/* Duration & Severity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">Symptom Duration</label>
              <select
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="glass-input text-xs"
              >
                <option value="Less than 24 hours">Less than 24 hours</option>
                <option value="1-3 days">1 to 3 days</option>
                <option value="1-2 weeks">1 to 2 weeks</option>
                <option value="Over a month">Over a month</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1 flex items-center justify-between">
                <span>Severity Scale (1 - 10)</span>
                <span className="font-bold text-teal-700">{severity} / 10</span>
              </label>
              <input
                type="range"
                min="1"
                max="10"
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="w-full accent-teal-600 cursor-pointer mt-2"
              />
            </div>
          </div>

          {/* Allergies & Prior Treatments */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">Known Drug Allergies</label>
              <input
                type="text"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                placeholder="e.g. Penicillin, Sulfa, None"
                className="glass-input text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">Prior Treatments Tried</label>
              <input
                type="text"
                value={priorTreatments}
                onChange={(e) => setPriorTreatments(e.target.value)}
                placeholder="e.g. Paracetamol, Ice pack, None"
                className="glass-input text-xs"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="btn-secondary text-xs"
            >
              Back
            </button>
            <button
              type="submit"
              disabled={bookingLoading}
              className="btn-primary text-xs"
            >
              {bookingLoading ? (
                <span className="flex items-center gap-2">
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Analyzing with AI & Booking...
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" /> Confirm & Book Slot
                </span>
              )}
            </button>
          </div>
        </form>
      )}

      {/* STEP 3: Booking Confirmed & AI Pre-visit Triage Summary */}
      {step === 3 && confirmedAppt && (
        <div className="space-y-5 animate-fade-in">
          <div className="p-4 bg-emerald-50/80 border border-emerald-200 rounded-2xl text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-2 font-bold shadow-xs">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-emerald-950">Consultation Scheduled!</h3>
            <p className="text-xs text-emerald-800 mt-1">
              Your appointment with <strong>{doctor.name}</strong> on{' '}
              <strong>
                {confirmedAppt.appointmentDate} at {confirmedAppt.startTime} - {confirmedAppt.endTime}
              </strong>{' '}
              is confirmed.
            </p>
          </div>

          {/* AI Pre-Visit Triage Card */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <HeartPulse className="w-4 h-4 text-teal-600" /> AI Pre-Visit Triage Analysis
              </span>
              <UrgencyBadge level={confirmedAppt.urgencyLevel} size="sm" />
            </div>

            <div className="text-xs text-slate-600 bg-white p-3 rounded-lg border border-slate-100">
              <span className="font-semibold text-slate-800">Chief Complaint: </span>
              {confirmedAppt.preVisitSummary || confirmedAppt.symptoms}
            </div>

            {confirmedAppt.suggestedQuestions && confirmedAppt.suggestedQuestions.length > 0 && (
              <div className="bg-white p-3 rounded-lg border border-slate-100">
                <p className="text-[11px] font-bold text-slate-700 mb-1.5">
                  AI Suggested Clinical Questions for Doctor:
                </p>
                <ul className="text-xs text-slate-600 space-y-1 pl-4 list-disc">
                  {confirmedAppt.suggestedQuestions.map((q, idx) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Calendar Sync & Invitations */}
          <div className="p-4 bg-blue-50/60 border border-blue-100 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-blue-950">Add to Calendar</p>
              <p className="text-[11px] text-blue-800">
                Sync this consultation with your Google or Outlook calendar
              </p>
            </div>
            <AddCalendarButton
              appointment={confirmedAppt}
              googleCalendarUrl={googleCalendarUrl}
              size="sm"
            />
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="w-full btn-primary text-xs py-2.5"
          >
            Done & View Appointments
          </button>
        </div>
      )}
    </Modal>
  );
};
