import { Router } from 'express';
import { createInvoice, getInvoices, deleteInvoice, getInvoicesByOrder } from '../controllers/invoice.controller';
import { authenticateToken, authorizeRole } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticateToken);

router.post('/', createInvoice);
router.get('/', getInvoices);
router.get('/order/:orderId', getInvoicesByOrder);
router.delete('/:id', authorizeRole(['admin', 'manager']), deleteInvoice);

export default router;
