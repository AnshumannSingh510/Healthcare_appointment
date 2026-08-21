import { Router } from 'express';
import { ConsultationController } from '../controllers/consultation.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.post(
  '/:appointmentId/preview-summary',
  authenticate,
  requireRole(['DOCTOR', 'ADMIN']),
  ConsultationController.previewSummary
);

router.post(
  '/:appointmentId/complete',
  authenticate,
  requireRole(['DOCTOR', 'ADMIN']),
  ConsultationController.completeConsultation
);

export default router;
