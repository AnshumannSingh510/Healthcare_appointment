import { Router } from 'express';
import { AppointmentController } from '../controllers/appointment.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.post('/hold-slot', authenticate, requireRole(['PATIENT']), AppointmentController.holdSlot);
router.post('/release-hold', authenticate, requireRole(['PATIENT']), AppointmentController.releaseHold);
router.post('/book', authenticate, requireRole(['PATIENT']), AppointmentController.bookAppointment);

router.get('/patient', authenticate, requireRole(['PATIENT']), AppointmentController.getPatientAppointments);
router.get('/doctor', authenticate, requireRole(['DOCTOR']), AppointmentController.getDoctorAppointments);
router.get('/:id', authenticate, AppointmentController.getAppointmentById);
router.post('/:id/cancel', authenticate, AppointmentController.cancelAppointment);

export default router;
