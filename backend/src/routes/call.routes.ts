import { Router } from 'express';
import * as CallController from '../controllers/call.controller';
import { authenticateToken, authorizeRole } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticateToken);

router.get('/', CallController.getCalls);
router.post('/', CallController.createCall);
router.delete('/:id', authorizeRole(['admin']), CallController.deleteCall);

export default router;
