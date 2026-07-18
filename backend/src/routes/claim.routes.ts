import { Router } from 'express';
import * as ClaimController from '../controllers/claim.controller';
import { authenticateToken, authorizeRole } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticateToken);

router.get('/', ClaimController.getClaims);
router.post('/', ClaimController.createClaim);
router.get('/:id', ClaimController.getClaimById);
router.put('/:id', ClaimController.updateClaim);
router.patch('/:id/status', ClaimController.updateClaimStatus);
router.delete('/:id', authorizeRole(['admin']), ClaimController.deleteClaim);

export default router;
