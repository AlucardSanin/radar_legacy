import { Router } from 'express';
import * as LogisticsController from '../controllers/logistics.controller';
import { authenticateToken } from '../middlewares/auth.middleware';

const router = Router();

// Public routes for driver tracking and updates (no auth needed)
router.get('/public/:hash', LogisticsController.getPublicList);
router.patch('/public/item/:itemId', LogisticsController.updateItemStatus);

// Protected routes
router.use(authenticateToken);
router.get('/', LogisticsController.getLogisticsLists);
router.post('/', LogisticsController.createLogisticsList);

export default router;
