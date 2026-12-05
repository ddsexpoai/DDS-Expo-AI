import { Router } from 'express';
import {
  getPublicBrandSettings,
  updateBrandSettings,
  getMatchingWeights,
  updateMatchingWeights,
  listSkillTaxonomy,
  upsertSkillTaxonomy,
  deleteSkillTaxonomy,
  listPendingPortfolios,
  verifyPortfolioItem,
} from '../controllers/hrController';
import { authenticate, requirePermission } from '../middleware/authMiddleware';

// Internal staff, ID cards and offer letters were removed: DDS Expo now has only
// customers, freelancers and the admin portal. Brand, skills and portfolio checks remain.
const router = Router();

// Public safe brand settings endpoint
router.get('/public/brand', getPublicBrandSettings);
// Public skill taxonomy read
router.get('/skills', listSkillTaxonomy);

router.use(authenticate);

// Brand Settings
router.put('/brand', requirePermission('BRAND_SETTINGS'), updateBrandSettings);

// Matching Weights & Taxonomy
router.get('/matching-weights', requirePermission('MATCHING', 'PROJECTS'), getMatchingWeights);
router.put('/matching-weights', requirePermission('MATCHING'), updateMatchingWeights);
router.post('/skills', requirePermission('MATCHING', 'PROJECTS'), upsertSkillTaxonomy);
router.delete('/skills/:id', requirePermission('MATCHING', 'PROJECTS'), deleteSkillTaxonomy);

// Portfolio verification
router.get('/portfolio', requirePermission('PROJECTS', 'HR_READ'), listPendingPortfolios);
router.post('/portfolio/:id/verify', requirePermission('PROJECTS', 'HR_WRITE'), verifyPortfolioItem);

export default router;
