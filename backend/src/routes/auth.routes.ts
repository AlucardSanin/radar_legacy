import { Router } from 'express';
import * as AuthController from '../controllers/auth.controller';
import { decryptionMiddleware } from '../middlewares/crypto.middleware';

const router = Router();

router.post('/login', decryptionMiddleware, AuthController.login);
router.post('/register', decryptionMiddleware, AuthController.register);

export default router;
