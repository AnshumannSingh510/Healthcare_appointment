import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { Modal } from '../../components/Modal';
import { UrgencyBadge } from '../../components/UrgencyBadge';
import api from '../../services/api';
import { Appointment, Prescription } from '../../types';
import {
  Sparkles,
  Stethoscope,
  Pill,
  Plus,
  Trash2,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  HeartPulse,
  Send,
  FileCheck,
} from 'lucide-react';

interface ConsultationModalProps {
  isOpen: boolean;
  onClose: () => void;
  appointment: Appointment | null;
  onConsultationCompleted: () => void;
}

interface PrescriptionRow {
  medicationName: string;
  dosage: string;
  frequency: string;
  timing: string;
  durationDays: number;
  instructions: string;
}

export const ConsultationModal: React.FC<ConsultationModalProps> = ({
  isOpen,
  onClose,
  appointment,
  onConsultationCompleted,
}) => {
  const [diagnosis, setDiagnosis] = useState(appointment?.diagnosis || '');
  const [clinicalNotes, setClinicalNotes] = useState(appointment?.clinicalNotes || '');
  const [followUpDate, setFollowUpDate] = useState(appointment?.followUpDate || '');

  // Prescription builder state
  const [prescriptions, setPrescriptions] = useState<PrescriptionRow[]>([
    {
      medicationName: '',
      dosage: '',
      frequency: 'Once Daily',
      timing: 'After meals',
      durationDays: 7,
      instructions: '',
    },
  ]);

  // AI Summary Generator state
  const [aiSummary, setAiSummary] = useState<any | null>(null);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [savingConsultation, setSavingConsultation] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const addPrescriptionRow = () => {
    setPrescriptions((prev) => [
      ...prev,
      {
        medicationName: '',
        dosage: '',
        frequency: 'Twice Daily',
        timing: 'After meals',
        durationDays: 7,
        instructions: '',
      },
    ]);
  };

  const removePrescriptionRow = (index: number) => {
    setPrescriptions((prev) => prev.filter((_, i) => i !== index));
  };

  const updatePrescriptionRow = (index: number, field: keyof PrescriptionRow, value: any) => {
    setPrescriptions((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  // Preview AI Post-Visit Summary
  const handleGenerateAiSummary = async () => {
    if (!appointment || !clinicalNotes.trim()) {
      setErrorMsg('Please write your clinical notes first so AI can convert them into a patient summary.');
      return;
    }

    try {
      setGeneratingAi(true);
      setErrorMsg(null);

      const validRx = prescriptions.filter((p) => p.medicationName.trim() !== '');

      const res = await api.post(`/consultations/${appointment.id}/preview-summary`, {
        clinicalNotes,
        diagnosis,
        prescriptions: validRx,
        followUpDate,
      });

      if (res.data.success) {
        setAiSummary(res.data.summary);
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to generate AI care summary.');
    } finally {
      setGeneratingAi(false);
    }
  };

  // Complete consultation & dispatch patient notification
  const handleFinalizeConsultation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appointment) return;

    if (!clinicalNotes.trim()) {
      setErrorMsg('Clinical notes are required before completing the consultation.');
      return;
    }

    try {
      setSavingConsultation(true);
      setErrorMsg(null);

      const validRx = prescriptions.filter((p) => p.medicationName.trim() !== '');

      const res = await api.post(`/consultations/${appointment.id}/complete`, {
        clinicalNotes,
        diagnosis,
        prescriptions: validRx,
        followUpDate: followUpDate || undefined,
      });

      if (res.data.success) {
        confetti({
          particleCount: 70,
          spread: 60,
          origin: { y: 0.6 },
        });
        onConsultationCompleted();
        onClose();
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to save consultation.');
    } finally {
      setSavingConsultation(false);
    }
  };

  if (!appointment) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="🩺 Clinical Consultation & Patient Care Plan"
      subtitle={`Patient: ${appointment.patient?.name} • ${appointment.appointmentDate} at ${appointment.startTime}`}
      maxWidth="3xl"
    >
      <form onSubmit={handleFinalizeConsultation} className="space-y-6">
        {/* Error Notice */}
        {errorMsg && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Section 1: AI Pre-Visit Triage Card */}
        <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HeartPulse className="w-4 h-4 text-teal-600" />
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                AI Pre-Visit Symptom Triage (Patient Intake)
              </h3>
            </div>
            <UrgencyBadge level={appointment.urgencyLevel} size="sm" />
          </div>

          <div className="bg-white p-3 rounded-xl border border-slate-100 text-xs space-y-1.5">
            <p className="text-slate-700">
              <span className="font-semibold text-slate-900">Reported Symptoms: </span>
              {appointment.symptoms}
            </p>
            {appointment.symptomsMetadata && (
              <div className="text-[11px] text-slate-500 flex items-center gap-4 flex-wrap pt-1 border-t border-slate-50">
                {appointment.symptomsMetadata.duration && (
                  <span><strong>Duration:</strong> {appointment.symptomsMetadata.duration}</span>
                )}
                {appointment.symptomsMetadata.severity && (
                  <span><strong>Severity:</strong> {appointment.symptomsMetadata.severity}</span>
                )}
                {appointment.symptomsMetadata.allergies && (
                  <span><strong>Allergies:</strong> {appointment.symptomsMetadata.allergies}</span>
                )}
              </div>
            )}
          </div>

          {/* AI Suggested Diagnostic Questions */}
          {appointment.suggestedQuestions && appointment.suggestedQuestions.length > 0 && (
            <div className="bg-teal-50/60 p-3 rounded-xl border border-teal-100">
              <p className="text-[11px] font-bold text-teal-900 mb-1.5 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                <span>3 AI Suggested Diagnostic Questions:</span>
              </p>
              <ul className="text-xs text-teal-800 space-y-1 pl-4 list-disc font-medium">
                {appointment.suggestedQuestions.map((q, idx) => (
                  <li key={idx}>{q}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Section 2: Clinical SOAP Notes & Diagnosis */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <Stethoscope className="w-4 h-4 text-teal-600" />
            <span>Doctor's Clinical Notes & Diagnosis</span>
          </h3>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Clinical Diagnosis</label>
            <input
              type="text"
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
              placeholder="e.g. Acute Bronchitis / Stage 1 Hypertension / Contact Dermatitis"
              className="glass-input text-xs font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Clinical Assessment & Examination Notes (SOAP) <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={4}
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
              placeholder="Subjective history, Objective vitals & findings, Assessment, and Treatment plan..."
              className="glass-input text-xs"
            />
          </div>
        </div>

        {/* Section 3: Structured Prescription Builder */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Pill className="w-4 h-4 text-teal-600" />
              <span>Digital Prescription Builder</span>
            </h3>
            <button
              type="button"
              onClick={addPrescriptionRow}
              className="btn-secondary text-[11px] py-1 px-2.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Medicine</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {prescriptions.map((row, idx) => (
              <div
                key={idx}
                className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 relative group"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">Medicine Name</label>
                    <input
                      type="text"
                      value={row.medicationName}
                      onChange={(e) => updatePrescriptionRow(idx, 'medicationName', e.target.value)}
                      placeholder="e.g. Amoxicillin, Lisinopril"
                      className="glass-input text-xs py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">Dosage</label>
                    <input
                      type="text"
                      value={row.dosage}
                      onChange={(e) => updatePrescriptionRow(idx, 'dosage', e.target.value)}
                      placeholder="e.g. 500mg, 1 tablet, 10ml"
                      className="glass-input text-xs py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">Frequency</label>
                    <select
                      value={row.frequency}
                      onChange={(e) => updatePrescriptionRow(idx, 'frequency', e.target.value)}
                      className="glass-input text-xs py-1.5"
                    >
                      <option value="Once Daily">Once Daily (Morning)</option>
                      <option value="Twice Daily">Twice Daily (Morning & Night)</option>
                      <option value="Three Times Daily">Three Times Daily</option>
                      <option value="Every 8 Hours">Every 8 Hours</option>
                      <option value="As Needed (PRN)">As Needed</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">Timing</label>
                    <input
                      type="text"
                      value={row.timing}
                      onChange={(e) => updatePrescriptionRow(idx, 'timing', e.target.value)}
                      placeholder="e.g. After meals, Bedtime"
                      className="glass-input text-xs py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">Duration (Days)</label>
                    <input
                      type="number"
                      min="1"
                      value={row.durationDays}
                      onChange={(e) => updatePrescriptionRow(idx, 'durationDays', Number(e.target.value))}
                      className="glass-input text-xs py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">Special Instructions</label>
                    <input
                      type="text"
                      value={row.instructions}
                      onChange={(e) => updatePrescriptionRow(idx, 'instructions', e.target.value)}
                      placeholder="e.g. Drink plenty of water"
                      className="glass-input text-xs py-1.5"
                    />
                  </div>
                </div>

                {prescriptions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removePrescriptionRow(idx)}
                    className="absolute top-2 right-2 text-slate-400 hover:text-rose-600 p-1"
                    title="Remove medicine"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Section 4: AI Post-Visit Summary Generator */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-teal-600" />
              <span>AI Post-Visit Patient-Friendly Summary</span>
            </h3>
            <button
              type="button"
              disabled={generatingAi || !clinicalNotes.trim()}
              onClick={handleGenerateAiSummary}
              className="btn-secondary text-[11px] py-1.5 px-3 bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100"
            >
              {generatingAi ? (
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
                  Generating with AI...
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-teal-600" />
                  Generate AI Patient Care Summary
                </span>
              )}
            </button>
          </div>

          {/* AI Summary Preview Card if generated */}
          {aiSummary && (
            <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl space-y-3 animate-fade-in text-xs">
              <div className="flex items-center gap-2 text-emerald-900 font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Generated Patient-Friendly Guidance (Will be emailed to patient):</span>
              </div>
              <p className="text-slate-800 leading-relaxed whitespace-pre-line bg-white p-3 rounded-xl border border-emerald-100">
                {aiSummary.patientFriendlySummary}
              </p>
              {aiSummary.lifestyleDietAdvice && (
                <div className="bg-white p-3 rounded-xl border border-emerald-100">
                  <span className="font-bold text-slate-800 block mb-1">Lifestyle & Diet Recommendations:</span>
                  <ul className="pl-4 list-disc space-y-0.5 text-slate-600">
                    {aiSummary.lifestyleDietAdvice.map((a: string, i: number) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Follow-up Date */}
        <div className="flex items-center gap-3">
          <Calendar className="w-4 h-4 text-teal-600 shrink-0" />
          <div className="flex-1">
            <label className="block text-xs font-semibold text-slate-700 mb-0.5">Recommended Follow-up Date</label>
            <input
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              className="glass-input text-xs py-1.5 max-w-xs"
            />
          </div>
        </div>

        {/* Action Controls */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
          <button type="button" onClick={onClose} className="btn-secondary text-xs">
            Close
          </button>
          <button
            type="submit"
            disabled={savingConsultation}
            className="btn-primary text-xs py-2 px-4 bg-gradient-to-r from-emerald-600 to-teal-600"
          >
            {savingConsultation ? (
              <span className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Finalizing & Sending Care Plan...
              </span>
            ) : (
              <span className="flex items-center gap-1.5">
                <FileCheck className="w-4 h-4" />
                Finalize Consultation & Email Patient Care Plan
              </span>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
