# CareFlow — Healthcare Appointment & Follow-up Manager

A production-grade, full-stack platform that lets patients book appointments, gives doctors an AI pre-visit triage summary, produces patient-friendly post-visit care plans, and keeps everyone informed through automated email and Google Calendar events.

---

## Quick Start

### Prerequisites

| Tool | Version |
|---|---|
| Node.js | ≥ 18.x |
| npm | ≥ 9.x |

### 1. Clone & install

```bash
git clone https://github.com/your-org/careflow.git
cd careflow
npm install          # installs root workspace
```

### 2. Configure environment

```bash
cp .env.example backend/.env
```

Edit `backend/.env` with your actual values (see [Environment Variables](#environment-variables) below).

### 3. Set up the database

```bash
cd backend
npx prisma db push          # creates SQLite DB at ./prisma/dev.db
npx tsx prisma/seed.ts      # seeds demo accounts & doctor profiles
```

### 4. Start development servers

```bash
# From repo root
npm run dev
```

This concurrently starts:
- **Backend** at `http://localhost:5000`
- **Frontend** at `http://localhost:5173`

### Demo Credentials (after seeding)

| Role | Email | Password |
|---|---|---|
| Patient | `patient@health.demo` | `password123` |
| Doctor (Cardiology) | `doctor.smith@health.demo` | `password123` |
| Doctor (Dermatology) | `doctor.chen@health.demo` | `password123` |
| Doctor (Neurology) | `doctor.patel@health.demo` | `password123` |
| Doctor (Pediatrics) | `doctor.adams@health.demo` | `password123` |
| Admin | `admin@health.demo` | `password123` |

> **Tip:** The app includes a **Quick Role Switcher** bar at the top of every page for instant one-click demo logins.

---

## Environment Variables

Copy `.env.example` to `backend/.env`:

```
# Server
PORT=5000
NODE_ENV=development

# Security
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=7d

# Database (SQLite file path – Prisma)
DATABASE_URL="file:./prisma/dev.db"

# AI / LLM  (optional – app falls back to rule-based engine if absent)
GEMINI_API_KEY=your-google-gemini-api-key-here

# Email (optional – Nodemailer)
SMTP_HOST=smtp.ethereal.email
SMTP_PORT=587
SMTP_USER=your-ethereal-user@ethereal.email
SMTP_PASS=your-ethereal-password
SMTP_FROM="CareFlow <no-reply@careflow.health>"

# Google Calendar OAuth2  (optional – see Google Calendar Setup below)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:5000/api/calendar/oauth-callback

# Frontend base URL (used in emails)
FRONTEND_URL=http://localhost:5173
```

### Getting free SMTP credentials (Ethereal)

1. Visit [https://ethereal.email](https://ethereal.email)
2. Click **Create Ethereal Account**
3. Copy the generated `SMTP_USER`, `SMTP_PASS`, `SMTP_HOST` values into `backend/.env`
4. Sent emails appear in your Ethereal inbox at `https://ethereal.email/messages`

---

## Google Calendar OAuth 2.0 Setup

> This is optional. If not configured, the app generates web calendar links and downloadable `.ics` files instead.

1. Go to [https://console.cloud.google.com](https://console.cloud.google.com)
2. Create a new project (or select existing)
3. Navigate to **APIs & Services → Library** and enable **Google Calendar API**
4. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**
5. Select **Web application**
6. Add `http://localhost:5000/api/calendar/oauth-callback` to **Authorized redirect URIs**
7. Copy the **Client ID** and **Client Secret** into `backend/.env`:
   ```
   GOOGLE_CLIENT_ID=xxx.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=GOCSPX-xxx
   ```
8. Visit `http://localhost:5000/api/calendar/auth-url` while logged in to initiate the OAuth flow

---

## Architecture

```
careflow/
├── backend/                   # Node.js + Express + Prisma + TypeScript
│   ├── prisma/
│   │   ├── schema.prisma      # Unified DB schema
│   │   └── seed.ts            # Demo seeder
│   └── src/
│       ├── config/            # env + prisma client
│       ├── middleware/        # JWT auth, error handler
│       ├── services/          # Business logic layer
│       │   ├── slot-lock.service.ts        # 5-min atomic slot reservation
│       │   ├── appointment.service.ts      # Concurrency-safe booking
│       │   ├── llm.service.ts              # Gemini AI + rule-based fallback
│       │   ├── email.service.ts            # Nodemailer HTML templates
│       │   ├── google-calendar.service.ts  # OAuth2 + .ics generator
│       │   ├── leave-manager.service.ts    # Leave conflict cascade resolver
│       │   └── reminder-cron.service.ts    # Background cron workers
│       ├── controllers/       # Route handler logic
│       ├── routes/            # Express routers
│       └── index.ts           # App entry + cron boot
│
└── frontend/                  # React 18 + TypeScript + Tailwind + Vite
    └── src/
        ├── context/           # AuthContext (JWT + role)
        ├── components/        # Shared UI (Navbar, Modal, Badges, Timers)
        ├── pages/
        │   ├── patient/       # DoctorSearch, BookingWizard, Dashboard, MedicationTracker
        │   ├── doctor/        # DoctorDashboard, ConsultationModal, LeaveModal
        │   └── admin/         # AdminDashboard, DoctorManagement, Audit/Cron views
        └── services/          # Typed API client
```

---

## API Endpoints

### Auth

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | Public | Create patient account |
| POST | `/api/auth/login` | Public | Login → JWT token |
| GET | `/api/auth/me` | Bearer | Current user info |

### Doctors

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/doctors` | Bearer | List all doctors (filter: `?specialisation=`) |
| GET | `/api/doctors/:id` | Bearer | Doctor profile |
| GET | `/api/doctors/:id/slots` | Bearer | Available slots (`?date=YYYY-MM-DD`) |

### Appointments

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/appointments/hold` | Patient | Reserve a slot (5-min hold) |
| POST | `/api/appointments/book` | Patient | Confirm booking |
| GET | `/api/appointments/mine` | Patient | My appointments |
| GET | `/api/appointments/doctor` | Doctor | Today's schedule |
| PATCH | `/api/appointments/:id/cancel` | Patient/Doctor | Cancel appointment |
| GET | `/api/appointments/:id/pre-visit-summary` | Doctor | AI pre-visit triage |

### Consultations

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/consultations/:appointmentId` | Doctor | Save SOAP notes + prescriptions |
| GET | `/api/consultations/:appointmentId` | Doctor/Patient | Get consultation |
| POST | `/api/consultations/:appointmentId/post-visit-summary` | Doctor | Generate AI post-visit care plan |
| GET | `/api/consultations/:appointmentId/post-visit-summary` | Patient | View care plan |

### Leaves

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/leaves` | Doctor | Apply for leave |
| GET | `/api/leaves/mine` | Doctor | My leaves |
| GET | `/api/leaves/conflicts` | Doctor | Conflict preview |
| DELETE | `/api/leaves/:id` | Doctor | Cancel leave |

### Medications

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/medications/mine` | Patient | My prescriptions |
| POST | `/api/medications/:id/log` | Patient | Log medication taken |

### Admin

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/admin/analytics` | Admin | KPI dashboard data |
| GET | `/api/admin/doctors` | Admin | All doctor profiles |
| POST | `/api/admin/doctors` | Admin | Create doctor profile |
| PATCH | `/api/admin/doctors/:id` | Admin | Update doctor profile |
| GET | `/api/admin/appointments` | Admin | All appointments (paginated, filterable) |
| GET | `/api/admin/leaves/conflicts` | Admin | All leave conflicts |
| POST | `/api/admin/leaves/:id/resolve` | Admin | Resolve leave conflict |
| GET | `/api/admin/audit-logs` | Admin | Audit trail |
| POST | `/api/admin/cron/trigger` | Admin | Manually trigger cron job |

### Calendar

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/calendar/auth-url` | Bearer | Get Google OAuth URL |
| GET | `/api/calendar/oauth-callback` | Public | OAuth callback handler |
| GET | `/api/calendar/ics/:appointmentId` | Bearer | Download `.ics` file |

---

## Database Schema

```prisma
// Users: patients, doctors, admins
model User { id, email, passwordHash, role, name, phone, createdAt }

// Doctor clinical profile (owned by user with role DOCTOR)
model DoctorProfile { id, userId, specialisation, qualifications,
  bio, consultationFee, slotDurationMinutes, workingHoursStart,
  workingHoursEnd, workingDays[], rating, avatarUrl }

// Leave management
model DoctorLeave { id, doctorId, startDate, endDate, reason,
  resolvedConflicts, status }

// 5-minute concurrent slot reservation
model SlotHold { id, doctorId, patientId, appointmentDate,
  startTime, holdToken, expiresAt, status }

// Core booking record with uniqueness on (doctorId, appointmentDate, startTime)
model Appointment { id, patientId, doctorId, appointmentDate,
  startTime, endTime, symptoms, status, slotHoldId,
  preVisitSummary, createdAt }

// Prescriptions & medication tracking
model Prescription { id, appointmentId, medicationName, dosage,
  frequency, durationDays, instructions, startDate }

model MedicationLog { id, prescriptionId, takenAt, scheduledTime }

// Post-visit AI care plan
model Consultation { id, appointmentId, soapNotes,
  postVisitSummary, diagnosis }

// Email notification pipeline
model NotificationQueue { id, type, recipientId, payload,
  status, attempts, lastAttemptAt, sentAt }

// Immutable audit trail
model AuditLog { id, actorId, action, entityType, entityId,
  metadata, createdAt }
```

---

## LLM Prompts

### Pre-Visit Triage Summary (sent to Gemini)

```
You are a clinical triage assistant.

Patient symptoms: {symptoms}
Appointment date: {date}
Patient age: {age}

Produce a concise pre-visit clinical summary in JSON format:
{
  "urgencyLevel": "LOW" | "MEDIUM" | "HIGH",
  "chiefComplaint": "<one sentence>",
  "suggestedDiagnosticQuestions": ["...", "...", "..."],
  "redFlags": ["..."],
  "preliminaryDifferentials": ["..."]
}
```

### Post-Visit Care Plan (sent to Gemini)

```
You are a patient-friendly medical writer.

Consultation notes (SOAP): {soapNotes}
Prescriptions: {prescriptions}
Diagnosis: {diagnosis}

Write a patient-friendly care plan as JSON:
{
  "friendlyExplanation": "<plain language explanation of diagnosis>",
  "medicationSchedule": [{ "name": "...", "timing": "..." }],
  "dietAndLifestyle": ["..."],
  "followUpInstructions": "<when to come back>",
  "redFlagWarnings": ["contact doctor immediately if: ..."]
}
```

> **Fallback:** If `GEMINI_API_KEY` is absent or the API call fails, `LLMService` automatically applies a deterministic rule-based engine that parses keywords (e.g., "chest pain" → HIGH urgency, cardiac red flags) and produces a structurally identical JSON response. The UI never breaks.

---

## Background Cron Jobs

| Job | Schedule | Description |
|-----|----------|-------------|
| Slot hold cleanup | `*/5 * * * *` | Expire TTL-exceeded SlotHold records |
| 24h appointment reminder | `0 8 * * *` | Email patients with appointments tomorrow |
| Medication reminders | `0 */4 * * *` | Email medication-due notifications |
| Notification retry | `*/10 * * * *` | Retry failed emails (exponential backoff, max 3) |

---

## Scripts

```bash
# Root
npm run dev          # concurrent backend + frontend dev servers
npm run install:all  # install all workspace dependencies

# Backend
npm run dev          # tsx watch src/index.ts
npm run build        # tsc
npm run seed         # tsx prisma/seed.ts

# Frontend
npm run dev          # vite dev server
npm run build        # tsc + vite build
```

---

## Hosting / Production Checklist

- [ ] Set `NODE_ENV=production` and a strong `JWT_SECRET`
- [ ] Replace SQLite with PostgreSQL: update `DATABASE_URL` and change `provider = "postgresql"` in `schema.prisma`
- [ ] Configure real SMTP (e.g., SendGrid, AWS SES)
- [ ] Complete Google Cloud OAuth consent screen & publish app
- [ ] Add HTTPS reverse proxy (Nginx / Caddy) in front of Express
- [ ] Enable Prisma connection pooling (`PgBouncer` or `DATABASE_URL?connection_limit=5`)

---

## License

MIT — © 2026 CareFlow
