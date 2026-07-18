import { Router } from 'express';
import * as SystemController from '../controllers/system.controller';
import { authenticateToken, authorizeRole } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticateToken);
router.use(authorizeRole(['admin']));

router.get('/ai-status', SystemController.getAIStatus);
router.get('/backups', SystemController.listBackups);
router.post('/backups', SystemController.triggerBackup);
router.get('/backups/download/:filename', SystemController.downloadBackup);

export default router;
