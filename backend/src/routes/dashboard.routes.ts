import { Router } from 'express';
import * as DashboardController from '../controllers/dashboard.controller';
import { authenticateToken } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticateToken);

router.get('/stats', DashboardController.getStats);

export default router;
