import { Router } from 'express';
import * as DeliveryController from '../controllers/delivery.controller';
import { authenticateToken } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticateToken);

router.get('/', DeliveryController.getDeliveries);
router.post('/', DeliveryController.createDelivery);
router.patch('/:id/status', DeliveryController.updateDeliveryStatus);

export default router;
