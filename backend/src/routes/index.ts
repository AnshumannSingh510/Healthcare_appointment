import { Router } from 'express';
import authRoutes from './auth.routes';
import doctorRoutes from './doctor.routes';
import appointmentRoutes from './appointment.routes';
import consultationRoutes from './consultation.routes';
import leaveRoutes from './leave.routes';
import medicationRoutes from './medication.routes';
import adminRoutes from './admin.routes';
import calendarRoutes from './calendar.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/doctors', doctorRoutes);
router.use('/appointments', appointmentRoutes);
router.use('/consultations', consultationRoutes);
router.use('/leaves', leaveRoutes);
router.use('/medications', medicationRoutes);
router.use('/admin', adminRoutes);
router.use('/calendar', calendarRoutes);

export default router;
