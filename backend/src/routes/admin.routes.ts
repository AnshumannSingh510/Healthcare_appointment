import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

// All admin routes strictly require ADMIN role
router.use(authenticate, requireRole(['ADMIN']));

router.get('/analytics', AdminController.getAnalytics);
router.get('/appointments', AdminController.getAllAppointments);
router.post('/doctors', AdminController.createDoctor);
router.get('/notifications', AdminController.getNotificationLogs);
router.get('/audit-logs', AdminController.getAuditLogs);
router.post('/trigger-cron/:jobName', AdminController.triggerCronJob);

export default router;
