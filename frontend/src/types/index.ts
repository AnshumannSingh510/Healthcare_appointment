export type UserRole = 'PATIENT' | 'DOCTOR' | 'ADMIN';
export type UrgencyLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type AppointmentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'CANCELLED_DOCTOR_LEAVE'
  | 'RESCHEDULE_REQUESTED';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  phone?: string;
  avatarUrl?: string;
  doctorProfile?: DoctorProfile;
}

export interface DoctorProfile {
  id: string;
  userId: string;
  specialization: string;
  experienceYears: number;
  consultationFee: number;
  bio?: string;
  slotDurationMinutes: number;
  workingDays: string | string[];
  startHour: string;
  endHour: string;
  isAcceptingNewPatients: boolean;
}

export interface DoctorCatalogItem {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatarUrl?: string;
  specialization: string;
  experienceYears: number;
  consultationFee: number;
  bio?: string;
  slotDurationMinutes: number;
  workingDays: string[];
  startHour: string;
  endHour: string;
  isAcceptingNewPatients: boolean;
  totalConsultations: number;
  rating: number;
}

export interface TimeSlot {
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  status: 'AVAILABLE' | 'HELD' | 'BOOKED' | 'UNAVAILABLE';
  holdExpiresAt?: string;
  isCurrentUserHold?: boolean;
}

export interface SlotAvailabilityResponse {
  date: string;
  doctorId: string;
  doctorName: string;
  isDoctorOnLeave: boolean;
  isWorkingDay: boolean;
  slotDurationMinutes: number;
  slots: TimeSlot[];
}

export interface Prescription {
  id: string;
  appointmentId: string;
  patientId: string;
  doctorId: string;
  medicationName: string;
  dosage: string;
  frequency: string;
  timing: string;
  durationDays: number;
  instructions?: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  doctor?: { name: string; doctorProfile?: { specialization: string } };
  appointment?: { id: string; appointmentDate: string; diagnosis?: string };
}

export interface Appointment {
  id: string;
  patientId: string;
  doctorId: string;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  symptoms: string;
  symptomsMetadata?: {
    duration?: string;
    severity?: string;
    allergies?: string;
    priorTreatments?: string;
  };
  preVisitSummary?: string;
  urgencyLevel: UrgencyLevel;
  suggestedQuestions?: string[];
  clinicalNotes?: string;
  diagnosis?: string;
  postVisitSummary?: string;
  followUpDate?: string;
  googleCalendarEventId?: string;
  googleCalendarHtmlLink?: string;
  cancellationReason?: string;
  createdAt: string;
  doctor?: {
    id: string;
    name: string;
    email: string;
    phone?: string;
    avatarUrl?: string;
    doctorProfile?: DoctorProfile;
  };
  patient?: {
    id: string;
    name: string;
    email: string;
    phone?: string;
    avatarUrl?: string;
  };
  prescriptions?: Prescription[];
}

export interface MedicationLog {
  id: string;
  prescriptionId: string;
  patientId: string;
  scheduledDate: string;
  scheduledSlot: 'MORNING' | 'AFTERNOON' | 'EVENING' | 'NIGHT';
  status: 'PENDING' | 'TAKEN' | 'SKIPPED';
  takenAt?: string;
  notes?: string;
  prescription?: Prescription;
}

export interface NotificationLog {
  id: string;
  recipientEmail: string;
  recipientName: string;
  recipientRole: string;
  type: string;
  subject: string;
  bodyHtml: string;
  status: 'PENDING' | 'SENT' | 'FAILED';
  retryCount: number;
  lastError?: string;
  sentAt?: string;
  createdAt: string;
  metadata?: any;
}

export interface SystemAuditLog {
  id: string;
  actorId?: string;
  actorRole?: string;
  actor?: { name: string; email: string; role: string };
  action: string;
  entityType: string;
  entityId?: string;
  details?: any;
  createdAt: string;
}

export interface AdminAnalyticsStats {
  totalAppointments: number;
  completedAppointments: number;
  cancelledAppointments: number;
  totalPatients: number;
  totalDoctors: number;
  totalRevenue: number;
  completionRate: number;
  urgencyBreakdown: {
    HIGH: number;
    MEDIUM: number;
    LOW: number;
  };
  notificationBreakdown: {
    SENT: number;
    FAILED: number;
    PENDING: number;
  };
}
