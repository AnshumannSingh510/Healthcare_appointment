import { Router } from 'express';
import { DoctorController } from '../controllers/doctor.controller';
import { authenticate, optionalAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.get('/', DoctorController.getAllDoctors);
router.get('/:id', DoctorController.getDoctorById);
router.get('/:id/slots', optionalAuth, DoctorController.getDoctorSlots);
router.put('/:id/profile', authenticate, requireRole(['DOCTOR', 'ADMIN']), DoctorController.updateDoctorProfile);

export default router;
