import { Router } from 'express';
import {
  getPaymentConfig,
  createPaymentOrder,
  confirmMockPayment,
  verifyPayment,
  getPaymentById,
  getMyPayments,
  handleWebhook,
} from '../controllers/paymentController';
import { authenticate } from '../middleware/authMiddleware';

const router = Router();

router.get('/config', authenticate, getPaymentConfig);
router.post('/create', authenticate, createPaymentOrder);
router.post('/mock-confirm', authenticate, confirmMockPayment);
router.post('/verify', authenticate, verifyPayment);
router.get('/me', authenticate, getMyPayments);
router.get('/:id', authenticate, getPaymentById);

// Public webhook endpoint for real payment provider (signature verified inside controller)
router.post('/webhook', handleWebhook);

export default router;
