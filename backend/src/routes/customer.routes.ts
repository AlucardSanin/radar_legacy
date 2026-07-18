import { Router } from 'express';
import * as CustomerController from '../controllers/customer.controller';
import { authenticateToken, authorizeRole } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticateToken);

router.get('/', CustomerController.getCustomers);
router.post('/', CustomerController.createCustomer);
router.get('/:id', CustomerController.getCustomerById);
router.put('/:id', CustomerController.updateCustomer);
router.delete('/:id', authorizeRole(['admin']), CustomerController.deleteCustomer);

export default router;
