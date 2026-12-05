import crypto from 'crypto';
import { fileStorage } from '../services/supabase/fileStorage';
import { Router, Response, NextFunction } from 'express';
import multer from 'multer';
import {
  authenticate,
  optionalAuthenticate,
  requireRole,
  requirePermission,
  AuthenticatedRequest,
} from '../middleware/authMiddleware';
import { rateLimiter } from '../middleware/rateLimiter';
import { uploadIntakeAudio, uploadKycDocument, uploadOrderFile } from '../middleware/uploadMiddleware';
import { sqliteStore } from '../models/sqliteStore';
import { ProtectedFileRecord } from '../types';
import * as orders from '../controllers/orderController';
import * as kyc from '../controllers/kycController';
import { voiceFill } from '../controllers/voiceFillController';
import { runSystemCheck } from '../services/systemCheck';
import { adminCreateAccount } from '../controllers/adminAccountsController';
import { syncNow, databaseStatus, schemaSql } from '../services/supabase/database';

const router = Router();

/** Turn multer errors (wrong type, too big) into a friendly 400 instead of a 500. */
function withUpload(handler: (req: any, res: Response, next: NextFunction) => void) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    handler(req, res, (err?: unknown) => {
      if (err) {
        const msg =
          err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE'
            ? 'This file is too big.'
            : String((err as Error).message || 'Upload failed').replace(/^[A-Z_]+:\s*/, '');
        res.status(400).json({ success: false, message: msg });
        return;
      }
      next();
    });
  };
}

// Public catalog
router.get('/catalog', orders.listServiceCatalog);
router.get('/packages/:slug', orders.getServicePackage);
router.get('/public-stats', orders.getMarketplacePublicStats);

// Voice → form answers (guests may try it; rate limited)
router.post(
  '/voice-fill',
  optionalAuthenticate,
  rateLimiter(12, 60),
  withUpload(uploadIntakeAudio.single('audio')),
  voiceFill
);

// Placing an order: with or without an account (the DDS team calls the customer). Tracking link for guests.
router.post('/orders', optionalAuthenticate, rateLimiter(20, 600), orders.createOrder);
router.get('/track/:number', rateLimiter(30, 60), orders.trackOrder);

router.use(authenticate);

// Order files (reference photos, deliveries)
router.post('/files', withUpload(uploadOrderFile.single('file')), async (req: AuthenticatedRequest, res: Response) => {
  if (!req.file || !req.user) {
    res.status(400).json({ success: false, message: 'Choose a file to upload.' });
    return;
  }
  const record: ProtectedFileRecord = {
    id: `file-${crypto.randomUUID().slice(0, 12)}`,
    ownerId: req.user.id,
    scope: 'ORDER_FILE',
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    storageFilename: req.file.filename,
    createdAt: new Date().toISOString(),
  };
  await fileStorage.store(record);
  res.status(201).json({
    success: true,
    data: { id: record.id, name: record.originalName, mimeType: record.mimeType, sizeBytes: record.sizeBytes, url: `/api/files/${record.id}` },
  });
});

// Orders (customer, freelancer and admin share these; each handler checks the role)
router.get('/orders', orders.listMyOrders);
router.get('/orders/:id', orders.getOrder);
router.post('/orders/:id/messages', orders.postOrderMessage);
router.post('/orders/:id/acknowledge', requireRole('SELLER'), orders.acknowledgeOrder);
router.post('/orders/:id/revision', requireRole('SELLER'), orders.requestRevision);
router.post('/orders/:id/review', requireRole('SELLER'), orders.reviewOrder);
router.post('/orders/:id/issue', orders.reportOrderIssue);
router.post('/orders/:id/cancel', orders.cancelOrder);
router.post('/orders/:id/accept', requireRole('FREELANCER'), orders.acceptOrder);
router.post('/orders/:id/decline', requireRole('FREELANCER'), orders.declineOrder);
router.post('/orders/:id/start', requireRole('FREELANCER'), orders.startOrder);
router.post('/orders/:id/deliver', requireRole('FREELANCER'), orders.deliverOrder);

// Freelancer verification
router.get('/kyc/me', requireRole('FREELANCER'), kyc.getMyKyc);
router.put('/kyc/me', requireRole('FREELANCER'), kyc.saveMyKyc);
router.post('/kyc/me/submit', requireRole('FREELANCER'), kyc.submitMyKyc);
router.post('/kyc/files', requireRole('FREELANCER'), withUpload(uploadKycDocument.single('file')), kyc.uploadKycFile);

// Admin
const admin = Router();
admin.use(requireRole('ADMIN'));
admin.get('/orders', orders.adminListOrders);
admin.get('/orders/:id/candidates', orders.adminOrderCandidates);
admin.post('/orders/:id/assign', requirePermission('PROJECTS'), orders.adminAssignOrder);
admin.post('/orders/:id/team-contact', requirePermission('PROJECTS'), orders.adminSetTeamContact);
admin.post('/orders/:id/resolve', requirePermission('PROJECTS'), orders.adminResolveIssue);
admin.post('/orders/:id/note', requirePermission('PROJECTS'), orders.adminAddOrderNote);
admin.post('/orders/:id/cancel', requirePermission('PROJECTS'), orders.cancelOrder);
admin.get('/kyc', kyc.adminListKyc);
admin.get('/kyc/:userId', kyc.adminGetKyc);
admin.post('/kyc/:userId/decision', requirePermission('USERS'), kyc.adminKycDecision);
admin.post('/kyc/:userId/interview', requirePermission('USERS'), kyc.adminScheduleInterview);
admin.post('/kyc/:userId/notes', requirePermission('USERS'), kyc.adminAddKycNote);
admin.get('/people', kyc.adminListPeople);
admin.get('/packages', orders.adminListPackages);
admin.post('/packages', requirePermission('PROJECTS'), orders.adminSavePackage);
admin.put('/packages/:id', requirePermission('PROJECTS'), orders.adminSavePackage);
admin.get('/system-check', async (req: AuthenticatedRequest, res: Response) => {
  const items = await runSystemCheck({ includeAi: req.query.ai !== 'false' });
  res.json({ success: true, data: { checkedAt: new Date().toISOString(), items } });
});
admin.post('/accounts', requirePermission('USERS'), rateLimiter(20, 60), adminCreateAccount);
admin.post('/supabase/sync', async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const r = await syncNow();
    res.json({ success: true, data: { ...r, status: databaseStatus() } });
  } catch (err) {
    res.status(502).json({ success: false, message: databaseStatus().message, data: { status: databaseStatus() }, error: String((err as Error)?.message || err) });
  }
});
admin.get('/supabase/schema.sql', (_req: AuthenticatedRequest, res: Response) => {
  res.type('text/plain').send(schemaSql());
});
router.use('/admin', admin);

export default router;
