# CareFlow — System Design

## Overview

CareFlow is a three-role healthcare platform (Patient / Doctor / Admin) backed by a Node.js/Express REST API, a React + TypeScript SPA, and SQLite (swap-ready to PostgreSQL). Four non-trivial engineering problems drove the design: double-booking prevention, doctor-leave conflict resolution, notification reliability, and LLM resiliency.

---

## 1. Double-Booking Prevention

Booking a slot involves two concurrent threats: two patients clicking the same slot at the same millisecond, and a slow network holding a slot open while a second patient checks availability.

**Two-phase lock strategy**

| Phase | Mechanism | TTL |
|---|---|---|
| Reservation | `SlotHold` row with `holdToken` (UUID) | 5 minutes |
| Commit | `Appointment` upsert inside `$transaction` with DB-level unique index | Permanent |

*Phase 1 — Slot Hold.* When a patient selects a slot in the booking wizard, the frontend calls `POST /api/appointments/hold`. The backend atomically inserts a `SlotHold` row. Any concurrent request for the same `(doctorId, appointmentDate, startTime)` tuple finds an active hold and receives a `409 Conflict`. A live countdown timer in the UI shows the 5-minute window.

*Phase 2 — Atomic commit.* On checkout (`POST /api/appointments/book`), the service runs a Prisma `$transaction` that: (a) verifies the `holdToken` matches and has not expired, (b) creates the `Appointment`, and (c) deletes the `SlotHold`. The `Appointment` table has a compound unique index `@@unique([doctorId, appointmentDate, startTime])` so even if two requests reach the commit concurrently, the database rejects the second with a unique-constraint error that the controller maps to `409`.

A cron job runs every 5 minutes to hard-delete expired `SlotHold` records so stale holds never permanently block slots.

---

## 2. Doctor Leave Conflict Resolution

When a doctor submits leave dates that overlap with confirmed appointments, a cascade must (a) cancel those appointments, (b) immediately notify affected patients, and (c) remain idempotent in case of partial failure.

**Resolution flow** (`LeaveManagerService.applyAndResolveDoctorLeave`)

1. Query all `CONFIRMED` appointments whose `appointmentDate` falls in `[leaveStart, leaveEnd]` for that doctor.
2. Update their status to `CANCELLED_DOCTOR_LEAVE` inside a Prisma transaction.
3. For each cancelled appointment, enqueue a `NotificationQueue` row (type `DOCTOR_LEAVE_CONFLICT`) with a JSON payload containing the original slot, doctor name, and a "rebook" deep-link.
4. The cron notification processor dispatches emails in the background with exponential backoff.

The preview API (`GET /api/leaves/conflicts`) lets doctors see exactly which patients will be affected before confirming the leave, and the Admin's `LeaveConflictResolverView` surfaces unresolved conflicts across all doctors.

---

## 3. Slot Hold Mechanism (Concurrency-Safe Checkout)

The `SlotHold` record acts like a soft-lock in a shopping cart. Key design choices:

- **`holdToken`** — a client-side UUID issued at hold time and required at commit time. Without it, any actor could steal a hold.
- **TTL column (`expiresAt`)** — stored in the DB (not purely in memory) so holds survive server restarts and can be cleaned up by any process.
- **Cleanup cron** — runs every 5 minutes via `node-cron` at startup; expired holds are hard-deleted, freeing slots without human intervention.
- **UI feedback** — `SlotLockTimer.tsx` polls the countdown locally and shows a progress ring. At expiry it triggers a soft redirect back to slot selection, preventing the user from submitting a stale hold.

---

## 4. Notification Failure Handling

Email delivery is treated as a best-effort, retriable side-effect — never a blocker for the core booking transaction.

**`NotificationQueue` table as a message outbox**

Every email (booking confirmation, reminder, cancellation, medication alert) is first written as a `PENDING` row in `NotificationQueue` within the same database transaction as the triggering event. This ensures no notification is silently dropped if the mail server is unreachable.

**Retry worker** — A cron job runs every 10 minutes and processes all `PENDING` or `FAILED` rows where `attempts < 3`. On success it marks the row `SENT`; on failure it increments `attempts`, records `lastAttemptAt`, and exponentially backs off. After 3 failures the row is marked `DEAD_LETTER` and surfaced in the Admin audit view for manual review.

---

## 5. LLM Resiliency

`LLMService` is structured as a two-engine pipeline:

1. **Primary** — Google Gemini (`gemini-1.5-flash`) via `@google/generative-ai`. Active only when `GEMINI_API_KEY` is present and the API call succeeds.
2. **Fallback** — A deterministic rule-based engine that pattern-matches symptom keywords (e.g., "chest pain" → `HIGH` urgency, cardiac red flags; "rash" → `LOW`, dermatology questions). Produces a structurally identical JSON response in < 1 ms.

If Gemini throws any error (rate limit, network, invalid key) the service catches, logs, and transparently delegates to the fallback. The doctor's UI shows the summary regardless — a subtle badge indicates whether it was AI-generated or rule-based.

---

## Technology Choices

| Concern | Choice | Rationale |
|---|---|---|
| ORM / DB | Prisma + SQLite | Zero-config local dev; swap to PostgreSQL by changing one line |
| Auth | JWT (HS256) | Stateless, easy horizontal scale |
| AI | Gemini + rule fallback | Never breaks; degrades gracefully |
| Email | Nodemailer + Ethereal | Free dev testing with real SMTP in prod |
| Calendar | RFC 5545 `.ics` + Google OAuth2 | Works offline (`.ics`) and cloud (Calendar API) |
| Background jobs | `node-cron` in-process | Simple for single-server; swap to Bull/BullMQ for multi-instance |
| Frontend | React 18 + Vite + Tailwind | Fast HMR, type-safe, modern DX |
