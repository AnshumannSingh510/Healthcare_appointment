import { Request } from 'express';

export type UserRole = 'PATIENT' | 'DOCTOR' | 'ADMIN';
export type Urgency = 'LOW' | 'MEDIUM' | 'HIGH';

export interface AuthUserPayload {
  userId: string;
  email: string;
  role: UserRole;
  name: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUserPayload;
}

export interface PreVisitAnalysisResult {
  urgencyLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  chiefComplaint: string;
  suggestedQuestions: string[];
  clinicalObservations?: string;
  rawResponse?: string;
}

export interface PostVisitAnalysisResult {
  patientFriendlySummary: string;
  lifestyleDietAdvice: string[];
  medicationScheduleNotes: string;
  followUpInstructions: string;
  warningSignsToSeekCare: string[];
  rawResponse?: string;
}

export interface TimeSlot {
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  status: 'AVAILABLE' | 'HELD' | 'BOOKED' | 'UNAVAILABLE';
  holdExpiresAt?: string;
  isCurrentUserHold?: boolean;
}

export interface PrescriptionItem {
  medicationName: string;
  dosage: string;
  frequency: string;
  timing: string;
  durationDays: number;
  instructions?: string;
}
