import { Router } from 'express';
import * as OrderController from '../controllers/order.controller';
import { authenticateToken, authorizeRole } from '../middlewares/auth.middleware';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const router = Router();

// Multer config for date-organized uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const date = new Date();
    const dir = `uploads/${date.getFullYear()}/${(date.getMonth() + 1).toString().padStart(2, '0')}/${date.getDate().toString().padStart(2, '0')}`;
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  },
});

const upload = multer({ storage });

// All order routes are protected
router.use(authenticateToken);

router.get('/', OrderController.getOrders);
router.post('/', OrderController.createOrder);
router.get('/:id', OrderController.getOrderById);
router.put('/:id', OrderController.updateOrder);
router.delete('/:id', authorizeRole(['admin']), OrderController.deleteOrder);

// Status and Attachments
router.patch('/:id/status', OrderController.updateOrderStatus);
router.post('/:id/customer-notification', OrderController.registerCustomerNotification);
router.post('/:id/attachments', upload.array('files'), OrderController.addAttachments);
router.get('/:id/print/:type', OrderController.printOrder);

export default router;
