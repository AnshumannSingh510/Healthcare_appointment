import { Router } from 'express';
import { LeaveController } from '../controllers/leave.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.post('/preview', authenticate, requireRole(['DOCTOR', 'ADMIN']), LeaveController.previewConflicts);
router.post('/apply', authenticate, requireRole(['DOCTOR', 'ADMIN']), LeaveController.applyLeave);
router.get('/doctor/:doctorId', authenticate, LeaveController.getDoctorLeaves);
router.get('/all', authenticate, requireRole(['ADMIN']), LeaveController.getAllLeaves);

export default router;
