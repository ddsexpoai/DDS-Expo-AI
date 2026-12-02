import { Router } from 'express';
import {
  runMatchingForProject,
  getProjectMatchResults,
  getMyAssignments,
  acceptAssignment,
  declineAssignment,
  manualOverrideAssignment,
} from '../controllers/matchingController';
import { authenticate, requirePermission } from '../middleware/authMiddleware';

const router = Router();

router.use(authenticate);

router.get('/assignments/mine', getMyAssignments);
router.post('/assignments/:assignmentId/accept', acceptAssignment);
router.post('/assignments/:assignmentId/decline', declineAssignment);

router.get('/projects/:projectId', getProjectMatchResults);
router.post('/projects/:projectId/run', runMatchingForProject);
router.post(
  '/projects/:projectId/override',
  requirePermission('MATCHING', 'PROJECTS'),
  manualOverrideAssignment
);

export default router;
