import { Router } from 'express';
import {
  getPublicMarketplaceStats,
  getProjectWorkspace,
  createWorkspaceTask,
  updateWorkspaceTask,
  deleteWorkspaceTask,
  submitDeliverable,
  reviewDeliverable,
  logProjectTime,
  listPortfolioItems,
  createPortfolioItem,
  deletePortfolioItem,
  getStaffSelfPortal,
  updateStaffSelfAvailability,
  respondToOfferLetter,
} from '../controllers/executionController';
import { authenticate } from '../middleware/authMiddleware';

const router = Router();

// Public DB-backed statistics (replaces fabricated homepage numbers)
router.get('/public/stats', getPublicMarketplaceStats);

router.use(authenticate);

// Staff Portal
router.get('/staff/me', getStaffSelfPortal);
router.put('/staff/me/availability', updateStaffSelfAvailability);
router.post('/offers/:id/respond', respondToOfferLetter);

// Project Execution Workspace
router.get('/projects/:projectId', getProjectWorkspace);
router.post('/projects/:projectId/tasks', createWorkspaceTask);
router.patch('/tasks/:taskId', updateWorkspaceTask);
router.delete('/tasks/:taskId', deleteWorkspaceTask);
router.post('/projects/:projectId/deliverables', submitDeliverable);
router.post('/deliverables/:id/review', reviewDeliverable);
router.post('/projects/:projectId/time-logs', logProjectTime);

// Portfolio Items (Verified vs Self-Reported)
router.get('/portfolio', listPortfolioItems);
router.post('/portfolio', createPortfolioItem);
router.delete('/portfolio/:id', deletePortfolioItem);

export default router;
