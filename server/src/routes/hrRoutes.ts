import { Router } from 'express';
import {
  getPublicBrandSettings,
  updateBrandSettings,
  getMatchingWeights,
  updateMatchingWeights,
  listSkillTaxonomy,
  upsertSkillTaxonomy,
  deleteSkillTaxonomy,
  listInternalStaff,
  createInternalStaff,
  updateInternalStaff,
  getNextEmployeeIdPreview,
  listIdCards,
  issueIdCard,
  revokeIdCard,
  getIdCardExpiryAlerts,
  listOfferTemplates,
  saveOfferTemplate,
  listOfferLetters,
  createOrUpdateOfferLetter,
  transitionOfferLetterStatus,
  listPendingPortfolios,
  verifyPortfolioItem,
} from '../controllers/hrController';
import { authenticate, requirePermission } from '../middleware/authMiddleware';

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

// Internal Staff Directory
router.get('/staff', requirePermission('HR_READ', 'HR_WRITE', 'PROJECTS', 'MATCHING'), listInternalStaff);
router.post('/staff', requirePermission('HR_WRITE'), createInternalStaff);
router.put('/staff/:id', requirePermission('HR_WRITE'), updateInternalStaff);

// ID Card Center
router.get('/id-cards/next-id', requirePermission('HR_READ', 'HR_WRITE'), getNextEmployeeIdPreview);
router.get('/id-cards/expiry-alerts', requirePermission('HR_READ', 'HR_WRITE'), getIdCardExpiryAlerts);
router.get('/id-cards', requirePermission('HR_READ', 'HR_WRITE'), listIdCards);
router.post('/id-cards', requirePermission('HR_WRITE'), issueIdCard);
router.post('/id-cards/:id/revoke', requirePermission('HR_WRITE'), revokeIdCard);

// Offer Letters & Templates
router.get('/offer-templates', requirePermission('HR_READ', 'HR_WRITE'), listOfferTemplates);
router.post('/offer-templates', requirePermission('HR_WRITE'), saveOfferTemplate);
router.get('/offer-letters', requirePermission('HR_READ', 'HR_WRITE'), listOfferLetters);
router.post('/offer-letters', requirePermission('HR_WRITE'), createOrUpdateOfferLetter);
router.put('/offer-letters/:id', requirePermission('HR_WRITE'), createOrUpdateOfferLetter);
router.post('/offer-letters/:id/:action', requirePermission('HR_WRITE'), transitionOfferLetterStatus);

// Portfolio Verification
router.get('/portfolio', requirePermission('PROJECTS', 'HR_READ'), listPendingPortfolios);
router.post('/portfolio/:id/verify', requirePermission('PROJECTS', 'HR_WRITE'), verifyPortfolioItem);

export default router;
