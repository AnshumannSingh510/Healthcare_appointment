import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding Healthcare Appointment Database...');

  // Clean existing tables
  await prisma.medicationLog.deleteMany();
  await prisma.prescription.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.slotHold.deleteMany();
  await prisma.doctorLeave.deleteMany();
  await prisma.notificationQueue.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.doctorProfile.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash('password123', 10);

  // 1. Create Admin
  const admin = await prisma.user.create({
    data: {
      email: 'admin@health.demo',
      passwordHash,
      name: 'Dr. Eleanor Vance (Clinic Director)',
      role: 'ADMIN',
      phone: '+1 (555) 900-1100',
    },
  });

  // 2. Create Doctors & Profiles
  const doctorSmith = await prisma.user.create({
    data: {
      email: 'doctor.smith@health.demo',
      passwordHash,
      name: 'Dr. Robert Smith, MD',
      role: 'DOCTOR',
      phone: '+1 (555) 201-4455',
      doctorProfile: {
        create: {
          specialization: 'Cardiology',
          experienceYears: 14,
          consultationFee: 95.0,
          bio: 'Board-certified cardiologist specializing in preventive heart health, hypertension management, and non-invasive cardiovascular diagnostics.',
          slotDurationMinutes: 30,
          workingDays: 'Monday,Tuesday,Wednesday,Thursday,Friday',
          startHour: '09:00',
          endHour: '17:00',
          isAcceptingNewPatients: true,
        },
      },
    },
    include: { doctorProfile: true },
  });

  const doctorChen = await prisma.user.create({
    data: {
      email: 'doctor.chen@health.demo',
      passwordHash,
      name: 'Dr. Evelyn Chen, MD',
      role: 'DOCTOR',
      phone: '+1 (555) 302-8877',
      doctorProfile: {
        create: {
          specialization: 'Dermatology',
          experienceYears: 9,
          consultationFee: 80.0,
          bio: 'Expert dermatologist dedicated to skin disorder management, inflammatory dermatology, eczema, acne therapies, and preventative screening.',
          slotDurationMinutes: 30,
          workingDays: 'Monday,Tuesday,Wednesday,Thursday,Friday',
          startHour: '09:00',
          endHour: '16:30',
          isAcceptingNewPatients: true,
        },
      },
    },
    include: { doctorProfile: true },
  });

  const doctorPatel = await prisma.user.create({
    data: {
      email: 'doctor.patel@health.demo',
      passwordHash,
      name: 'Dr. Marcus Patel, MD',
      role: 'DOCTOR',
      phone: '+1 (555) 404-1234',
      doctorProfile: {
        create: {
          specialization: 'Neurology',
          experienceYears: 16,
          consultationFee: 120.0,
          bio: 'Senior neurologist focusing on complex migraine syndromes, peripheral neuropathy, cognitive disorders, and neuromuscular evaluations.',
          slotDurationMinutes: 45,
          workingDays: 'Monday,Wednesday,Thursday,Friday',
          startHour: '09:30',
          endHour: '17:00',
          isAcceptingNewPatients: true,
        },
      },
    },
    include: { doctorProfile: true },
  });

  const doctorAdams = await prisma.user.create({
    data: {
      email: 'doctor.adams@health.demo',
      passwordHash,
      name: 'Dr. Sarah Adams, MD',
      role: 'DOCTOR',
      phone: '+1 (555) 505-9988',
      doctorProfile: {
        create: {
          specialization: 'Pediatrics',
          experienceYears: 11,
          consultationFee: 70.0,
          bio: 'Compassionate pediatrician committed to newborn care, adolescent health, developmental milestones, and routine wellness immunizations.',
          slotDurationMinutes: 30,
          workingDays: 'Monday,Tuesday,Wednesday,Thursday,Friday',
          startHour: '08:30',
          endHour: '16:00',
          isAcceptingNewPatients: true,
        },
      },
    },
    include: { doctorProfile: true },
  });

  // 3. Create Patients
  const patientJohn = await prisma.user.create({
    data: {
      email: 'patient@health.demo',
      passwordHash,
      name: 'Johnathan Doe',
      role: 'PATIENT',
      phone: '+1 (555) 711-2233',
    },
  });

  const patientSarah = await prisma.user.create({
    data: {
      email: 'sarah.patient@health.demo',
      passwordHash,
      name: 'Sarah Jenkins',
      role: 'PATIENT',
      phone: '+1 (555) 822-3344',
    },
  });

  // Dates
  const now = new Date();
  const formatD = (d: Date) => d.toISOString().split('T')[0];

  const pastDate = new Date(now);
  pastDate.setDate(now.getDate() - 3);
  const pastDateStr = formatD(pastDate);

  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const tomorrowStr = formatD(tomorrow);

  const futureDate = new Date(now);
  futureDate.setDate(now.getDate() + 3);
  const futureDateStr = formatD(futureDate);

  const nextWeekDate = new Date(now);
  nextWeekDate.setDate(now.getDate() + 7);
  const nextWeekDateStr = formatD(nextWeekDate);

  // 4. Create Completed Appointment for John with Dr. Smith
  const completedAppt = await prisma.appointment.create({
    data: {
      patientId: patientJohn.id,
      doctorId: doctorSmith.id,
      appointmentDate: pastDateStr,
      startTime: '10:00',
      endTime: '10:30',
      status: 'COMPLETED',
      symptoms: 'Occasional mild chest tightness when jogging uphill, shortness of breath, slightly elevated home blood pressure readings (142/90).',
      symptomsMetadata: JSON.stringify({
        duration: '2 weeks',
        severity: 'Moderate (5/10)',
        allergies: 'Penicillin',
        priorTreatments: 'Rest and reduced caffeine',
      }),
      preVisitSummary: 'Patient reports exertional chest discomfort and elevated blood pressure over 2 weeks.',
      urgencyLevel: 'MEDIUM',
      suggestedQuestions: JSON.stringify([
        'Does the chest tightness radiate to your neck, jaw, or left arm?',
        'How long does the discomfort take to subside once you stop physical exertion?',
        'Have you noticed any lightheadedness, palpitations, or ankle swelling?',
      ]),
      clinicalNotes: 'Subjective: Patient reports exertional tightness with jogging. Objective: BP 138/88 mmHg, HR 74 bpm regular. Heart sounds S1/S2 crisp, no murmurs. Lungs clear to auscultation bilaterally. Assessment: Stage 1 essential hypertension with mild exertional strain. Plan: Initiate low-dose ACE inhibitor, recommend DASH diet, daily BP logging, and moderate walking.',
      diagnosis: 'Stage 1 Essential Hypertension & Mild Exertional Strain',
      followUpDate: nextWeekDateStr,
      postVisitSummary: `### Care Summary & Diagnosis
Your clinical evaluation confirmed Stage 1 Essential Hypertension. The chest discomfort you noticed during heavy workouts is linked to elevated blood pressure under physical exertion. Resting vitals are stable, and your heart sounds are clear.

### 💊 Medication & Treatment Schedule
• **Lisinopril (10mg tablet)**: Take 1 tablet once daily in the morning with a full glass of water. Do not skip doses.
• **CoQ10 Heart Health Supplement (100mg)**: Take 1 capsule daily with lunch.

### 🥗 Lifestyle & Self-Care Guidance
• Adopt the DASH dietary pattern (rich in leafy greens, berries, whole grains, and lean proteins).
• Keep sodium intake under 2,000mg per day and limit caffeinated energy drinks.
• Engage in 30 minutes of gentle-to-moderate walking 5 days a week; avoid abrupt heavy sprints until your BP normalizes.

### 📅 Follow-up Steps
Follow-up consultation is scheduled for **${nextWeekDateStr}** for blood pressure review and electrolyte panel.

### ⚠️ When to Seek Urgent Medical Care
Seek immediate emergency medical attention if you experience severe crushing chest pain radiating to the jaw/arm, sudden extreme shortness of breath, or fainting.`,
    },
  });

  // Prescriptions for Completed Appointment
  const rx1 = await prisma.prescription.create({
    data: {
      appointmentId: completedAppt.id,
      patientId: patientJohn.id,
      doctorId: doctorSmith.id,
      medicationName: 'Lisinopril',
      dosage: '10mg Tablet',
      frequency: 'Once Daily',
      timing: 'Morning (After Breakfast)',
      durationDays: 30,
      instructions: 'Take 1 tablet every morning with a full glass of water. Monitor blood pressure weekly.',
      startDate: pastDateStr,
      endDate: formatD(new Date(now.getTime() + 27 * 86400000)),
      isActive: true,
    },
  });

  const rx2 = await prisma.prescription.create({
    data: {
      appointmentId: completedAppt.id,
      patientId: patientJohn.id,
      doctorId: doctorSmith.id,
      medicationName: 'CoQ10 Heart Health Support',
      dosage: '100mg Capsule',
      frequency: 'Once Daily',
      timing: 'Afternoon (With Lunch)',
      durationDays: 60,
      instructions: 'Take with food for optimal absorption.',
      startDate: pastDateStr,
      endDate: formatD(new Date(now.getTime() + 57 * 86400000)),
      isActive: true,
    },
  });

  // Today's Medication Logs for John
  const todayStr = formatD(now);
  await prisma.medicationLog.create({
    data: {
      prescriptionId: rx1.id,
      patientId: patientJohn.id,
      scheduledDate: todayStr,
      scheduledSlot: 'MORNING',
      status: 'TAKEN',
      takenAt: new Date(now.getTime() - 4 * 3600000),
      notes: 'Taken with breakfast',
    },
  });

  await prisma.medicationLog.create({
    data: {
      prescriptionId: rx2.id,
      patientId: patientJohn.id,
      scheduledDate: todayStr,
      scheduledSlot: 'AFTERNOON',
      status: 'PENDING',
    },
  });

  // 5. Create Upcoming Appointment for John with Dr. Chen (Dermatology)
  await prisma.appointment.create({
    data: {
      patientId: patientJohn.id,
      doctorId: doctorChen.id,
      appointmentDate: tomorrowStr,
      startTime: '11:00',
      endTime: '11:30',
      status: 'CONFIRMED',
      symptoms: 'Spreading itchy erythematous rash across inner forearms for 5 days. Not responsive to OTC hydrocortisone.',
      symptomsMetadata: JSON.stringify({
        duration: '5 days',
        severity: 'Moderate (6/10 itchiness)',
        allergies: 'Penicillin',
      }),
      preVisitSummary: 'Patient presents with a 5-day history of spreading pruritic forearm rash unresponsive to topical hydrocortisone.',
      urgencyLevel: 'LOW',
      suggestedQuestions: JSON.stringify([
        'Have you recently come into contact with new laundry detergents, plants, or pets?',
        'Is the rash warm to the touch or producing any blisters or fluid discharge?',
        'Does the itching intensify at night or after hot showers?',
      ]),
    },
  });

  // 6. Create High Urgency Appointment for Sarah with Dr. Patel (Neurology)
  await prisma.appointment.create({
    data: {
      patientId: patientSarah.id,
      doctorId: doctorPatel.id,
      appointmentDate: futureDateStr,
      startTime: '14:00',
      endTime: '14:45',
      status: 'CONFIRMED',
      symptoms: 'Severe pulsating unilateral migraine lasting over 48 hours, severe photophobia, blurred vision aura, nausea, and neck stiffness.',
      symptomsMetadata: JSON.stringify({
        duration: '48 hours',
        severity: 'Severe (9/10)',
        allergies: 'Sulfa drugs',
      }),
      preVisitSummary: 'Patient presents with severe acute refractory unilateral migraine with visual aura and photophobia.',
      urgencyLevel: 'HIGH',
      suggestedQuestions: JSON.stringify([
        'Is this the most severe headache you have experienced in your lifetime ("thunderclap" onset)?',
        'Are there any associated motor weakness, facial drooping, or speech difficulties?',
        'Which acute migraine therapies or analgesics have been attempted during this episode?',
      ]),
    },
  });

  // 7. Create an Approved Leave for Dr. Adams (Pediatrics)
  const leaveStart = new Date(now);
  leaveStart.setDate(now.getDate() + 10);
  const leaveEnd = new Date(now);
  leaveEnd.setDate(now.getDate() + 14);

  await prisma.doctorLeave.create({
    data: {
      doctorId: doctorAdams.id,
      startDate: formatD(leaveStart),
      endDate: formatD(leaveEnd),
      reason: 'Annual Pediatric Medical Conference Attendance',
      status: 'APPROVED',
      conflictResolved: true,
    },
  });

  // 8. Create sample notification queue records for audit preview
  await prisma.notificationQueue.create({
    data: {
      recipientEmail: 'patient@health.demo',
      recipientName: 'Johnathan Doe',
      recipientRole: 'PATIENT',
      type: 'BOOKING_CONFIRMATION',
      subject: `Confirmed: Consultation with Dr. Evelyn Chen on ${tomorrowStr}`,
      bodyHtml: '<p>Your appointment has been confirmed.</p>',
      status: 'SENT',
      sentAt: new Date(),
    },
  });

  await prisma.notificationQueue.create({
    data: {
      recipientEmail: 'patient@health.demo',
      recipientName: 'Johnathan Doe',
      recipientRole: 'PATIENT',
      type: 'MEDICATION_REMINDER',
      subject: 'Medication Reminder: Time for Lisinopril (10mg)',
      bodyHtml: '<p>Time for your morning dose.</p>',
      status: 'SENT',
      sentAt: new Date(),
    },
  });

  // 9. Create System Audit Log entries
  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      actorRole: 'ADMIN',
      action: 'SYSTEM_INITIALIZED_AND_SEEDED',
      entityType: 'System',
      entityId: 'ROOT',
      details: JSON.stringify({ doctors: 4, patients: 2, appointments: 3 }),
    },
  });

  console.log('✅ Seeding completed successfully!');
  console.log('👥 Demo Credentials:');
  console.log('  Patient: patient@health.demo / password123');
  console.log('  Doctor (Cardiologist): doctor.smith@health.demo / password123');
  console.log('  Doctor (Dermatologist): doctor.chen@health.demo / password123');
  console.log('  Admin: admin@health.demo / password123');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
