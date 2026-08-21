# CareFlow — Healthcare Appointment & Follow-up Manager
## Comprehensive Project Submission & Technical Design Document

**Repository:** [https://github.com/AnshumannSingh510/Healthcare_appointment](https://github.com/AnshumannSingh510/Healthcare_appointment)  
**Author:** Anshumann Singh  
**Tech Stack:** Node.js, Express, TypeScript, React 18, Vite, Tailwind CSS, Prisma ORM, SQLite / PostgreSQL, Google Gemini AI, Nodemailer, Google Calendar API.

---

## Table of Contents
1. [Executive Summary & Objectives](#1-executive-summary--objectives)
2. [System Architecture & Data Flow](#2-system-architecture--data-flow)
3. [Role-Based Portals & Feature Walkthrough](#3-role-based-portals--feature-walkthrough)
   - 3.1 [Patient Portal](#31-patient-portal)
   - 3.2 [Doctor Portal](#32-doctor-portal)
   - 3.3 [Admin Portal](#33-admin-portal)
4. [Deep Dive: Core Engineering Solutions](#4-deep-dive-core-engineering-solutions)
   - 4.1 [Double-Booking Prevention & Concurrency Guard](#41-double-booking-prevention--concurrency-guard)
   - 4.2 [5-Minute Slot Hold Mechanism](#42-5-minute-slot-hold-mechanism)
   - 4.3 [Doctor Leave Conflict Resolution Cascade](#43-doctor-leave-conflict-resolution-cascade)
   - 4.4 [Notification Reliability & Outbox Pattern](#44-notification-reliability--outbox-pattern)
5. [LLM Integration & Resilient Fallback Engine](#5-llm-integration--resilient-fallback-engine)
6. [Database Schema & ERD](#6-database-schema--erd)
7. [REST API Documentation](#7-rest-api-documentation)
8. [Google Calendar & Email Notification Integration](#8-google-calendar--email-notification-integration)
9. [Local Setup & Verification Guide](#9-local-setup--verification-guide)
10. [Production Deployment Guide](#10-production-deployment-guide)

---

## 1. Executive Summary & Objectives

Modern clinics require far more than a basic static booking form. Patients need an intuitive way to describe symptoms in advance, receive automated reminders, and understand their care instructions post-consultation. Doctors need an immediate, high-yield triage summary before each appointment, structured consultation documentation, and automated follow-up communication.

**CareFlow** is an enterprise-ready healthcare appointment and follow-up management platform engineered to satisfy all these needs across three dedicated role-based portals (**Patient**, **Doctor**, **Admin**).

### Core Capabilities Matrix

| Requirement | Implementation in CareFlow | Status |
|---|---|:---:|
| **Role-Based Authentication** | JWT with bcrypt password hashing; granular middleware protection; Quick Role Switcher for instant demo evaluation. | ✅ Complete |
| **Doctor Profile Management** | Admin manages specialization, consultation fee, working days/hours, slot duration (15–60 min), and leave days. | ✅ Complete |
| **Concurrency & Double-Booking Guard** | Two-phase lock: 5-minute atomic `SlotHold` reservation + DB composite unique constraint `@@unique([doctorId, appointmentDate, startTime])` inside Prisma `$transaction`. | ✅ Complete |
| **AI Pre-Visit Triage Summary** | Google Gemini analyzes symptoms to generate **Urgency Level (`LOW`/`MEDIUM`/`HIGH`)**, chief complaint, and **3 clinical diagnostic questions** for the doctor. | ✅ Complete |
| **AI Post-Visit Care Plan** | Doctor enters SOAP notes & prescriptions; LLM transforms them into patient-friendly explanations, lifestyle advice, and medication schedules. | ✅ Complete |
| **Medication Tracking & Reminders** | Generates daily dose logs (`MORNING`, `AFTERNOON`, `EVENING`, `NIGHT`) with adherence tracking and background cron reminder emails. | ✅ Complete |
| **Doctor Leave Conflict Cascade** | Doctors preview conflicts before submitting leave; applying leave automatically marks overlapping bookings `CANCELLED_DOCTOR_LEAVE` and alerts patients with priority rescheduling. | ✅ Complete |
| **Calendar & Email Sync** | Direct Google Calendar web URLs, RFC 5545 `.ics` attachments, and OAuth 2.0 Google Calendar integration with Nodemailer email delivery. | ✅ Complete |
| **Fault-Tolerant Resilience** | Deterministic clinical rule-based fallback engine that ensures **zero application downtime** even if Gemini API keys are missing or rate-limited. | ✅ Complete |

---

## 2. System Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                             CLIENT LAYER (SPA)                              │
│      React 18 + Vite + TypeScript + Tailwind CSS + Lucide Icons + Confetti  │
│  ┌───────────────────────┬───────────────────────┬───────────────────────┐  │
│  │    Patient Portal     │     Doctor Portal     │     Admin Portal      │  │
│  │ • Doctor Catalog      │ • Today's Agenda      │ • KPI Analytics       │  │
│  │ • 5-Min Slot Hold     │ • AI Triage Urgency   │ • Doctor Onboarding   │  │
│  │ • Symptom Intake      │ • SOAP Notes / Rx     │ • Leave Conflict Res. │  │
│  │ • Medication Tracker  │ • Leave Management    │ • Notification Audit  │  │
│  └───────────────────────┴───────────────────────┴───────────────────────┘  │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │ HTTP / REST (JWT Bearer)
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          BACKEND API SERVER (Node.js)                       │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │ Express REST Middleware: CORS, Auth (JWT), ErrorHandler, Request Logger│  │
│  └───────────────────────────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │ Business Services:                                                    │  │
│  │ • SlotLockService      (5-min atomic reservation & hold token)        │  │
│  │ • AppointmentService   (Atomic booking, slot generation, cancellation)│  │
│  │ • LLMService           (Gemini 1.5 Flash + Clinical Fallback Engine)  │  │
│  │ • LeaveManagerService  (Leave conflict preview & auto-cancellation)   │  │
│  │ • EmailService         (Nodemailer Ethereal/SMTP + HTML Templates)    │  │
│  │ • GoogleCalendarService(Web Links, RFC 5545 .ics & OAuth 2.0 Sync)    │  │
│  │ • ReminderCronService  (Background cron workers & exponential retry)  │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
└───────────────────────┬───────────────────────────────────┬─────────────────┘
                        │                                   │
                        ▼                                   ▼
┌───────────────────────────────────────┐   ┌─────────────────────────────────┐
│       PERSISTENCE LAYER (Prisma)      │   │       EXTERNAL SERVICES         │
│  SQLite (Local) / PostgreSQL (Prod)   │   │ • Google Gemini AI API          │
│  • User & DoctorProfile               │   │ • Nodemailer (Ethereal / SMTP)  │
│  • Appointment & SlotHold             │   │ • Google Calendar API (OAuth 2) │
│  • Prescription & MedicationLog       │   └─────────────────────────────────┘
│  • NotificationQueue & AuditLog       │
└───────────────────────────────────────┘
```

---

## 3. Role-Based Portals & Feature Walkthrough

### 3.1 Patient Portal

```
+-------------------------------------------------------------------------------+
|  CareFlow Health  |  Find Doctors  |  My Appointments  |  Medication Tracker  |
+-------------------------------------------------------------------------------+
|  Search Specialists: [ Cardiology | Dermatology | Neurology | Pediatrics ]   |
|                                                                               |
|  +-----------------------------------+  +-----------------------------------+ |
|  | Dr. Evelyn Chen, MD               |  | Dr. Robert Smith, MD              | |
|  | Specialization: Dermatology       |  | Specialization: Cardiology        | |
|  | Experience: 9 Years | Fee: $80    |  | Experience: 14 Years | Fee: $95   | |
|  | [ Book Consultation ]             |  | [ Book Consultation ]             | |
|  +-----------------------------------+  +-----------------------------------+ |
+-------------------------------------------------------------------------------+
|                      BOOKING WIZARD MODAL (Step 1 of 2)                       |
|  Selected Date: [ 2026-08-25 ]                                                |
|  Slots (30 mins):                                                             |
|  [ 09:00 - Available ] [ 09:30 - Available ] [ 10:00 - In Hold ] [ 10:30 ]    |
|                                                                               |
|                      BOOKING WIZARD MODAL (Step 2 of 2)                       |
|  ⏱️ SLOT RESERVED: 04:45 remaining to complete booking                       |
|  Describe Symptoms: [ Spreading itchy rash across forearms for 5 days...    ] |
|  Duration: [ 1-3 days v ]   Severity Scale: [-----o---] (6/10)                |
|  Known Allergies: [ Penicillin ]   Prior Treatments: [ Hydrocortisone ]       |
|  [ Back ]                                            [ Confirm & Book Slot ]  |
+-------------------------------------------------------------------------------+
```

1. **Doctor Search & Filter:** Patients can browse doctors filtered by specialty, search keywords, fees, and ratings.
2. **5-Minute Slot Hold Lock:** Clicking any available slot instantly places an atomic lock with a live UI countdown timer bar.
3. **Pre-Visit Symptom Questionnaire:** Patients provide symptom descriptions, duration, severity scale (1–10), drug allergies, and prior treatments tried.
4. **Instant Confirmation & Calendar Sync:** On confirmation, the system creates the appointment, calculates pre-visit AI triage, sends confirmation emails, and provides instant Google Calendar sync links and downloadable `.ics` files.
5. **Medication Tracker:** Daily checklist categorized by `MORNING`, `AFTERNOON`, `EVENING`, and `NIGHT` doses with adherence percentages.

---

### 3.2 Doctor Portal

```
+-------------------------------------------------------------------------------+
|  CareFlow Doctor  |  Today's Schedule  |  Apply Leave  |  Dr. Evelyn Chen, MD |
+-------------------------------------------------------------------------------+
|  Today's Consultations (3 Scheduled):                                         |
|                                                                               |
|  1. Patient: Johnathan Doe (11:00 - 11:30)                                    |
|     Priority: [ 🟢 LOW PRIORITY ]                                             |
|     AI Pre-Visit Triage: "Patient reports 5-day spreading pruritic rash."     |
|     Suggested Questions:                                                      |
|     • Have you been exposed to new soaps, laundry detergents, or pets?        |
|     • Is there any blistering, warmth, or fluid discharge?                    |
|     [ Start Consultation ]                                                    |
+-------------------------------------------------------------------------------+
|                           CONSULTATION MODAL                                  |
|  Diagnosis: [ Allergic Contact Dermatitis                                   ] |
|  Clinical SOAP Notes: [ Patient presented with erythematous forearm rash... ] |
|  Prescription Generator:                                                      |
|  • Medication: [ Hydrocortisone 1% ] Dose: [ Thin layer ] Freq: [ Twice daily]|
|  • Medication: [ Cetirizine 10mg   ] Dose: [ 1 Tablet   ] Freq: [ Bedtime   ] |
|                                                                               |
|  ✨ AI Patient-Friendly Care Plan Generated:                                  |
|  "During your consultation today, your doctor diagnosed contact dermatitis..."|
|  • Diet & Lifestyle: Restorative rest, avoid harsh soaps, stay hydrated.      |
|  • Follow-up: 2026-09-02 (Scheduled)                                          |
|  [ Save Consultation & Dispatch Care Plan Email ]                             |
+-------------------------------------------------------------------------------+
```

1. **AI Pre-Visit Summary Card:** Highlights chief complaints, patient reported history, and **3 LLM-generated diagnostic questions** tailored to the symptoms before the patient enters the room.
2. **Urgency Badges:** Visual triage priority indicators (`LOW` in green, `MEDIUM` in amber, `HIGH` in red).
3. **Consultation Recorder & Rx Builder:** Doctors log diagnosis, clinical observations, and structured medication schedules.
4. **One-Click Patient Care Summary:** Generates clear, plain-English instructions and dispatches them via email.
5. **Doctor Leave Manager:** Apply for scheduled leaves with an automatic preview of affected appointments.

---

### 3.3 Admin Portal

```
+-------------------------------------------------------------------------------+
|  CareFlow Admin  |  Analytics  |  Doctors  |  Appointments  |  Leave Conflict |
+-------------------------------------------------------------------------------+
|  [ Total Appointments: 24 ]  [ Completed: 18 ]  [ Active Doctors: 4 ]         |
|  [ Total Revenue: $2,180  ]  [ Completion Rate: 88% ]                         |
|                                                                               |
|  Urgency Breakdown:   [ HIGH: 4 ]  [ MEDIUM: 11 ]  [ LOW: 9 ]                 |
|  Notification Health: [ SENT: 42 ] [ PENDING: 2 ]  [ FAILED: 0 ]              |
|                                                                               |
|  Leave Conflict Resolution Panel:                                             |
|  • Dr. Robert Smith (Leave: 2026-08-28 to 2026-08-30)                         |
|    Affected Bookings: 2 Patients -> [ Auto-Cancelled & Priority Alert Sent ]  |
|                                                                               |
|  Doctor Management: [ + Onboard New Doctor ]                                  |
|  Cron Dispatcher:   [ Trigger Medication Reminders ] [ Trigger Retries ]      |
+-------------------------------------------------------------------------------+
```

1. **Analytics Dashboard:** Clinic revenue, completion rates, patient volumes, and triage urgency distributions.
2. **Doctor Onboarding:** Configure doctor credentials, specialization, consultation fees, slot durations, and working hours.
3. **Leave Conflict Resolver:** Monitor doctor absences and ensure all affected patients are automatically notified and prioritized for rescheduling.
4. **Notification Queue & Audit Trail:** Full visibility into every dispatched email, retry count, delivery timestamp, and system action.

---

## 4. Deep Dive: Core Engineering Solutions

### 4.1 Double-Booking Prevention & Concurrency Guard

Double-booking is prevented using a **two-phase locking protocol** combined with a database-level composite unique constraint:

1. **Phase 1 (Reservation):** When a patient clicks a slot, a 5-minute `SlotHold` row is created. Any concurrent request for that `(doctorId, appointmentDate, startTime)` tuple is rejected with `409 Conflict`.
2. **Phase 2 (Atomic Commit):** When the booking is submitted, an atomic Prisma `$transaction` executes:
   - Validates that the `holdToken` belongs to the requesting patient and has not expired.
   - Checks if doctor is on approved leave.
   - Creates the `Appointment` record.
   - Converts the `SlotHold` status to `CONVERTED`.
   - Records an immutable `AuditLog` entry.
3. **Database Constraint:** `Appointment` table includes `@@unique([doctorId, appointmentDate, startTime], name: "unique_doctor_slot")`. Even under extreme race conditions where two requests bypass application-level checks at the exact millisecond, the database engine enforces isolation and rejects the duplicate insert.

---

### 4.2 5-Minute Slot Hold Mechanism

```
Patient clicks slot -> Backend generates UUID holdToken -> SlotHold record created (TTL: 5m)
        │
        ├── Checkout completed within 5 min -> SlotHold CONVERTED -> Appointment CONFIRMED
        │
        └── Checkout abandoned / timeout -> Background Cron cleans expired holds -> Slot AVAILABLE
```

- **Client Feedback:** The frontend `SlotLockTimer` component renders a dynamic SVG progress ring and countdown timer. If the timer reaches `00:00`, it gracefully prompts the user to re-select a slot without crashing the checkout wizard.
- **Background Reclamation:** A background cron worker runs every minute to transition stale `ACTIVE` holds older than 5 minutes to `EXPIRED`.

---

### 4.3 Doctor Leave Conflict Resolution Cascade

When a doctor is marked on leave for a date range with pre-existing bookings:

1. **Conflict Preview:** `POST /api/leaves/preview` scans all `CONFIRMED` appointments within `[startDate, endDate]` and returns affected patient records.
2. **Atomic Resolution:** `POST /api/leaves/apply` executes a transaction:
   - Creates the `DoctorLeave` record with `status = "APPROVED"`.
   - Updates all overlapping appointments to `status = "CANCELLED_DOCTOR_LEAVE"`.
   - Logs the cancellation reasons.
3. **Automated Patient Alerts:** Asynchronously dispatches `DOCTOR_LEAVE_ALERT` email notifications to all affected patients granting them priority rescheduling links.

---

### 4.4 Notification Reliability & Outbox Pattern

To ensure email failures never block user actions:

1. **Transactional Outbox:** Every notification is first persisted into the `NotificationQueue` table with `status = "PENDING"`.
2. **Asynchronous Dispatch:** The mail transporter attempts delivery using Nodemailer (with Ethereal preview links in development).
3. **Exponential Backoff Worker:** A cron worker runs every 2 minutes looking for `FAILED` notifications with `retryCount < 5`. It calculates exponential backoff intervals ($2^{\text{retryCount}+1}$ minutes) and retries delivery.
4. **Dead-Letter Auditing:** Failed notifications after 5 retries are flagged for administrative inspection.

---

## 5. LLM Integration & Resilient Fallback Engine

### 5.1 Pre-Visit Symptom Triage Prompt

```
You are an expert clinical triage AI assistant for a medical clinic.
Analyze the following patient symptoms and return a JSON object with:
1. "urgencyLevel": strictly one of "Low", "Medium", or "High"
2. "chiefComplaint": a concise, 1-2 sentence clinical summary of the main problem
3. "suggestedQuestions": an array of exactly 3 relevant diagnostic questions the doctor should ask during the visit
4. "clinicalObservations": a brief 1-2 sentence observation note for the doctor

Symptoms: <symptoms and metadata>

Respond ONLY with valid JSON in this exact structure:
{
  "urgencyLevel": "Low" | "Medium" | "High",
  "chiefComplaint": "...",
  "suggestedQuestions": ["...", "...", "..."],
  "clinicalObservations": "..."
}
```

### 5.2 Post-Visit Patient Care Plan Prompt

```
You are a compassionate medical communicator.
Convert the following clinical notes and prescription data into an empowering, patient-friendly visit summary that is easy to understand, clear, and reassuring.

Clinical Details:
Diagnosis: <diagnosis>
Doctor's Clinical Notes: <notes>
Prescribed Medications: <prescriptions>
Follow-up Date: <date>

Return a valid JSON object with:
1. "patientFriendlySummary": Plain-English explanation of condition and visit outcomes (2-3 paragraphs).
2. "lifestyleDietAdvice": Array of 3-4 actionable lifestyle/diet recommendations.
3. "medicationScheduleNotes": Clear instructions on how and when to take medicines safely.
4. "followUpInstructions": What they should do next and when to see doctor again.
5. "warningSignsToSeekCare": Array of 2-3 red flag symptoms requiring emergency care.
```

### 5.3 Resilient Rule-Based Fallback Engine

If `GEMINI_API_KEY` is not provided or if the Google API experiences network timeouts / rate limits, `LLMService` automatically delegates to the built-in clinical rule engine:
- Pattern matches high-urgency cardiac, respiratory, and neurological keywords (e.g. `chest pain`, `shortness of breath`, `fainting`, `slurred speech`) $\rightarrow$ `HIGH` urgency.
- Pattern matches moderate symptoms (`fever`, `migraine`, `vomiting`, `sprain`) $\rightarrow$ `MEDIUM` urgency.
- Returns standard targeted diagnostic questions and safe lifestyle guidance in $< 1\text{ ms}$.

---

## 6. Database Schema & ERD

```prisma
datasource db {
  provider = "sqlite" // Swap to "postgresql" in production
  url      = env("DATABASE_URL")
}

model User {
  id                  String           @id @default(uuid())
  email               String           @unique
  passwordHash        String
  role                String           @default("PATIENT") // PATIENT | DOCTOR | ADMIN
  name                String
  phone               String?
  avatarUrl           String?
  googleRefreshToken  String?
  createdAt           DateTime         @default(now())
  updatedAt           DateTime         @updatedAt

  doctorProfile       DoctorProfile?
  patientAppointments Appointment[]    @relation("PatientAppointments")
  doctorAppointments  Appointment[]    @relation("DoctorAppointments")
  doctorLeaves        DoctorLeave[]
  slotHolds           SlotHold[]
  prescriptions       Prescription[]   @relation("PatientPrescriptions")
  writtenPrescriptions Prescription[]  @relation("DoctorPrescriptions")
  medicationLogs      MedicationLog[]
  auditLogs           AuditLog[]
}

model DoctorProfile {
  id                     String    @id @default(uuid())
  userId                 String    @unique
  user                   User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  specialization         String
  experienceYears        Int       @default(5)
  consultationFee        Float     @default(50.0)
  bio                    String?
  slotDurationMinutes    Int       @default(30)
  workingDays            String    @default("Monday,Tuesday,Wednesday,Thursday,Friday")
  startHour              String    @default("09:00")
  endHour                String    @default("17:00")
  isAcceptingNewPatients Boolean   @default(true)
}

model SlotHold {
  id              String         @id @default(uuid())
  doctorId        String
  appointmentDate String         // YYYY-MM-DD
  startTime       String         // HH:mm
  endTime         String         // HH:mm
  patientId       String
  patient         User           @relation(fields: [patientId], references: [id], onDelete: Cascade)
  holdToken       String         @unique
  expiresAt       DateTime
  status          String         @default("ACTIVE") // ACTIVE | CONVERTED | EXPIRED | RELEASED
  createdAt       DateTime       @default(now())

  @@index([doctorId, appointmentDate, startTime])
  @@index([expiresAt])
}

model Appointment {
  id                     String            @id @default(uuid())
  patientId              String
  patient                User              @relation("PatientAppointments", fields: [patientId], references: [id], onDelete: Cascade)
  doctorId               String
  doctor                 User              @relation("DoctorAppointments", fields: [doctorId], references: [id], onDelete: Cascade)
  appointmentDate        String            // YYYY-MM-DD
  startTime              String            // HH:mm
  endTime                String            // HH:mm
  status                 String            @default("CONFIRMED") // CONFIRMED | COMPLETED | CANCELLED | CANCELLED_DOCTOR_LEAVE
  
  // Patient Inputs & AI Triage
  symptoms               String
  symptomsMetadata       String?
  preVisitSummary        String?
  urgencyLevel           String            @default("LOW") // LOW | MEDIUM | HIGH
  suggestedQuestions     String?
  llmPreVisitGeneratedAt DateTime?
  
  // Doctor Consultation & Post-Visit
  clinicalNotes          String?
  diagnosis              String?
  postVisitSummary       String?
  llmPostVisitGeneratedAt DateTime?
  followUpDate           String?
  
  createdAt              DateTime          @default(now())
  updatedAt              DateTime          @updatedAt
  prescriptions          Prescription[]

  @@unique([doctorId, appointmentDate, startTime], name: "unique_doctor_slot")
  @@index([patientId, appointmentDate])
  @@index([doctorId, appointmentDate])
}

model Prescription {
  id              String          @id @default(uuid())
  appointmentId   String
  appointment     Appointment     @relation(fields: [appointmentId], references: [id], onDelete: Cascade)
  patientId       String
  patient         User            @relation("PatientPrescriptions", fields: [patientId], references: [id], onDelete: Cascade)
  doctorId        String
  doctor          User            @relation("DoctorPrescriptions", fields: [doctorId], references: [id], onDelete: Cascade)
  
  medicationName  String
  dosage          String
  frequency       String
  timing          String
  durationDays    Int             @default(7)
  instructions    String?
  startDate       String
  endDate         String
  isActive        Boolean         @default(true)
  medicationLogs  MedicationLog[]
}

model MedicationLog {
  id             String              @id @default(uuid())
  prescriptionId String
  prescription   Prescription        @relation(fields: [prescriptionId], references: [id], onDelete: Cascade)
  patientId      String
  patient        User                @relation(fields: [patientId], references: [id], onDelete: Cascade)
  scheduledDate  String              // YYYY-MM-DD
  scheduledSlot  String              // MORNING, AFTERNOON, EVENING, NIGHT
  status         String              @default("PENDING") // PENDING | TAKEN | SKIPPED
  takenAt        DateTime?
  notes          String?

  @@unique([prescriptionId, scheduledDate, scheduledSlot], name: "unique_prescription_log")
  @@index([patientId, scheduledDate])
}

model NotificationQueue {
  id             String             @id @default(uuid())
  recipientEmail String
  recipientName  String
  recipientRole  String             @default("PATIENT")
  type           String             // BOOKING_CONFIRMATION | APPOINTMENT_REMINDER | APPOINTMENT_CANCELLED | DOCTOR_LEAVE_ALERT | MEDICATION_REMINDER | POST_VISIT_SUMMARY
  subject        String
  bodyHtml       String
  status         String             @default("PENDING") // PENDING | SENT | FAILED
  retryCount     Int                @default(0)
  maxRetries     Int                @default(5)
  nextRetryAt    DateTime?
  sentAt         DateTime?
  metadataJson   String?
  createdAt      DateTime           @default(now())
}
```

---

## 7. REST API Documentation

### Authentication & Authorization (`/api/auth`)

| Method | Endpoint | Auth | Request Body | Description |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | Public | `{ email, password, name, role, phone }` | Registers a new patient or doctor account |
| `POST` | `/api/auth/login` | Public | `{ email, password }` | Authenticates user and returns JWT token |
| `GET` | `/api/auth/me` | Bearer | Header token | Fetches profile of currently authenticated user |
| `POST` | `/api/auth/quick-switch` | Public | `{ role: "PATIENT"|"DOCTOR"|"ADMIN" }` | One-click login for evaluator demo testing |

### Doctors Catalog (`/api/doctors`)

| Method | Endpoint | Auth | Query / Body | Description |
|---|---|---|---|---|
| `GET` | `/api/doctors` | Public | `?search=&specialization=` | Catalog listing with filters |
| `GET` | `/api/doctors/:id` | Public | None | Detailed doctor profile |
| `GET` | `/api/doctors/:id/slots` | Optional | `?date=YYYY-MM-DD` | Real-time slots (AVAILABLE, HELD, BOOKED) |
| `PUT` | `/api/doctors/:id/profile` | Doctor/Admin | `{ consultationFee, workingDays... }` | Update doctor working hours and fees |

### Appointments & Slot Locking (`/api/appointments`)

| Method | Endpoint | Auth | Request Body | Description |
|---|---|---|---|---|
| `POST` | `/api/appointments/hold-slot` | Patient | `{ doctorId, appointmentDate, startTime }` | 5-minute atomic slot reservation |
| `POST` | `/api/appointments/release-hold` | Patient | `{ holdToken }` | Releases held slot manually |
| `POST` | `/api/appointments/book` | Patient | `{ doctorId, date, startTime, symptoms, holdToken }` | Confirms booking + triggers AI pre-visit triage |
| `GET` | `/api/appointments/patient` | Patient | None | Returns patient's appointment history |
| `GET` | `/api/appointments/doctor` | Doctor | `?date=YYYY-MM-DD` | Returns doctor's consultation schedule |
| `POST` | `/api/appointments/:id/cancel` | Bearer | `{ reason }` | Cancels appointment and notifies parties |

### Consultations & AI Care Plans (`/api/consultations`)

| Method | Endpoint | Auth | Request Body | Description |
|---|---|---|---|---|
| `POST` | `/api/consultations/:id/preview-summary` | Doctor | `{ clinicalNotes, diagnosis, prescriptions }` | Previews LLM care plan before saving |
| `POST` | `/api/consultations/:id/complete` | Doctor | `{ clinicalNotes, diagnosis, prescriptions }` | Finalizes consultation, creates Rx, sends care plan |

### Doctor Leaves & Conflict Manager (`/api/leaves`)

| Method | Endpoint | Auth | Request Body | Description |
|---|---|---|---|---|
| `POST` | `/api/leaves/preview` | Doctor/Admin | `{ doctorId, startDate, endDate }` | Previews conflicting appointments |
| `POST` | `/api/leaves/apply` | Doctor/Admin | `{ doctorId, startDate, endDate, reason }` | Applies leave & auto-cancels with patient alerts |
| `GET` | `/api/leaves/doctor/:doctorId`| Doctor/Admin | None | Doctor's leave history |

### Medication Adherence Tracker (`/api/medications`)

| Method | Endpoint | Auth | Request Body | Description |
|---|---|---|---|---|
| `GET` | `/api/medications/prescriptions` | Patient | None | Patient's active prescriptions |
| `GET` | `/api/medications/schedule` | Patient | `?date=YYYY-MM-DD` | Today's doses & adherence percentage |
| `PATCH`| `/api/medications/logs/:logId` | Patient | `{ status: "TAKEN"|"SKIPPED", notes }` | Updates dose status |

### Admin & Audit Operations (`/api/admin`)

| Method | Endpoint | Auth | Query / Body | Description |
|---|---|---|---|---|
| `GET` | `/api/admin/analytics` | Admin | None | Clinic KPI metrics and revenue stats |
| `GET` | `/api/admin/appointments` | Admin | `?status=&urgency=` | Global appointment ledger |
| `POST` | `/api/admin/doctors` | Admin | `{ name, email, password, specialization }` | Onboard new clinic doctor |
| `GET` | `/api/admin/notifications` | Admin | None | Notification queue audit trail |
| `POST` | `/api/admin/cron/:jobName` | Admin | None | Trigger cron workers on demand |

---

## 8. Google Calendar & Email Notification Integration

### 8.1 Calendar Integration Strategy

1. **Instant Google Calendar Web URL:** Automatically computed and embedded in booking confirmation modals and emails. Clicking it opens the pre-filled Google Calendar event creation dialog in any browser.
2. **RFC 5545 `.ics` Attachments:** Standard iCalendar attachments included with every booking email, compatible with Apple Calendar, Microsoft Outlook, and Google Calendar.
3. **Google Calendar API OAuth 2.0:** Includes credentials config (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`) for two-way Google Calendar event insertion and update synchronization.

### 8.2 Email Notification Templates

- **Booking Confirmation:** Dispatched to both patient and doctor with appointment date, time, and AI urgency badge.
- **Pre-Visit Reminder:** Automated 24-hour reminder sent to patients before their scheduled visit.
- **Doctor Leave Alert:** Immediate high-priority alert with reason and direct priority rebooking action button.
- **Medication Due Reminder:** Scheduled reminder with prescribed dosage, instructions, and adherence link.
- **Post-Visit Care Plan:** Beautiful HTML email containing diagnosis, medication schedule, and warning signs.

---

## 9. Local Setup & Verification Guide

### Prerequisites
- Node.js $\ge 18.0.0$
- npm $\ge 9.0.0$

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/AnshumannSingh510/Healthcare_appointment.git
cd Healthcare_appointment
npm run install:all
```

### 2. Configure Environment
Copy `.env.example` to `backend/.env`:
```bash
cp .env.example backend/.env
```

### 3. Initialize Database & Seed Demo Records
```bash
npm run db:setup
```

### 4. Start Development Servers
```bash
npm run dev
```
- **Frontend SPA:** `http://localhost:5173`
- **Backend API:** `http://localhost:5000`

### Demo Credentials

| Role | Email | Password | One-Click Demo |
|---|---|---|---|
| **Patient** | `patient@health.demo` | `password123` | Click **"Patient"** in top bar |
| **Doctor (Cardiologist)** | `doctor.smith@health.demo` | `password123` | Click **"Dr. Smith"** in top bar |
| **Doctor (Dermatologist)** | `doctor.chen@health.demo` | `password123` | Click **"Dr. Chen"** in top bar |
| **Admin** | `admin@health.demo` | `password123` | Click **"Admin"** in top bar |

---

## 10. Production Deployment Guide

### Deploying Frontend (Vercel / Netlify)
1. Push repo to GitHub (already completed at `https://github.com/AnshumannSingh510/Healthcare_appointment`).
2. Import project into Vercel / Netlify.
3. Set **Root Directory** to `frontend`.
4. Build command: `npm run build`
5. Output directory: `dist`
6. Environment variable: `VITE_API_URL=https://your-backend-api.onrender.com/api`

### Deploying Backend & Database (Render / Railway / Supabase)
1. In `backend/prisma/schema.prisma`, update datasource provider:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
2. Provision a free PostgreSQL database on Supabase or Neon.
3. Deploy `backend` on Render or Railway with start command `npm run start`.
4. Set environment variables:
   ```ini
   NODE_ENV=production
   PORT=5000
   DATABASE_URL=postgresql://user:password@host:5432/dbname?sslmode=require
   CLIENT_URL=https://your-frontend.vercel.app
   JWT_SECRET=your_super_strong_jwt_production_secret
   GEMINI_API_KEY=your_gemini_api_key
   ```
