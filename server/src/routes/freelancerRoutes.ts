import { Router } from 'express';
import {
  listPublicFreelancers,
  getPublicFreelancerById,
  getFreelancerProfile,
  updateFreelancerProfile,
  completeFreelancerOnboarding,
  uploadFreelancerAvatar,
} from '../controllers/freelancerController';
import { authenticate, requireRole } from '../middleware/authMiddleware';
import { uploadAvatar } from '../middleware/uploadMiddleware';

const router = Router();

// Public database-backed freelancer directory endpoints
router.get('/', listPublicFreelancers);

// Protected freelancer self-management routes
router.get('/me', authenticate, requireRole('FREELANCER'), getFreelancerProfile);
router.put('/me', authenticate, requireRole('FREELANCER'), updateFreelancerProfile);
router.post('/onboarding', authenticate, requireRole('FREELANCER'), completeFreelancerOnboarding);
router.post('/me/avatar', authenticate, requireRole('FREELANCER'), uploadAvatar.single('avatar'), uploadFreelancerAvatar);

// Public freelancer profile by ID or userId (placed after /me)
router.get('/:id', getPublicFreelancerById);

export default router;
