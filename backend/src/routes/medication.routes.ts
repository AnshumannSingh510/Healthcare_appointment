import { Router } from 'express';
import { MedicationController } from '../controllers/medication.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.get('/prescriptions', authenticate, requireRole(['PATIENT']), MedicationController.getPatientPrescriptions);
router.get('/schedule', authenticate, requireRole(['PATIENT']), MedicationController.getSchedule);
router.post('/logs/:logId/status', authenticate, requireRole(['PATIENT']), MedicationController.updateLogStatus);

export default router;
