import { Router } from 'express';
import * as WarrantyController from '../controllers/warranty.controller';
import { authenticateToken, authorizeRole } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticateToken);
router.use(authorizeRole(['admin', 'operator']));

router.get('/active', WarrantyController.listActiveWarranties);
router.get('/', WarrantyController.listAllWarranties);
router.get('/:id', WarrantyController.getWarrantyById);

export default router;
