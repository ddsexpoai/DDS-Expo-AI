import { Router } from 'express';
import {
  getPublicSellerById,
  getSellerProfile,
  updateSellerProfile,
  completeSellerOnboarding,
  uploadSellerAvatar,
} from '../controllers/sellerController';
import { authenticate, requireRole } from '../middleware/authMiddleware';
import { uploadAvatar } from '../middleware/uploadMiddleware';

const router = Router();

// Protected seller self-management routes
router.get('/me', authenticate, requireRole('SELLER'), getSellerProfile);
router.put('/me', authenticate, requireRole('SELLER'), updateSellerProfile);
router.post('/onboarding', authenticate, requireRole('SELLER'), completeSellerOnboarding);
router.post('/me/avatar', authenticate, requireRole('SELLER'), uploadAvatar.single('avatar'), uploadSellerAvatar);

// Public seller profile lookup by ID
router.get('/:id', getPublicSellerById);

export default router;
