import { Router, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { config } from '../config';
import { authenticate, AuthenticatedRequest, hasAdminPermission } from '../middleware/authMiddleware';
import { uploadAvatar, uploadProjectAttachment } from '../middleware/uploadMiddleware';
import { sqliteStore } from '../models/sqliteStore';
import { db } from '../models/db';
import { ProtectedFileRecord } from '../types';

const router = Router();

export function createSignedFileToken(fileId: string, ttlSeconds = 300): { token: string; exp: number } {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${fileId}:${exp}`;
  const token = crypto.createHmac('sha256', config.fileSigningSecret).update(payload).digest('hex');
  return { token, exp };
}

function verifySignedFileToken(fileId: string, token?: string, exp?: string): boolean {
  if (!token || !exp) return false;
  const expNum = Number(exp);
  if (!Number.isFinite(expNum) || expNum < Math.floor(Date.now() / 1000)) return false;
  const expected = crypto
    .createHmac('sha256', config.fileSigningSecret)
    .update(`${fileId}:${expNum}`)
    .digest('hex');
  if (token.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}

function canUserAccessFile(req: AuthenticatedRequest, file: ProtectedFileRecord): boolean {
  const user = req.user;
  if (!user) return false;
  if (file.ownerId === user.id) return true;

  if (user.role === 'ADMIN') {
    if (file.scope === 'HR_PHOTO' || file.scope === 'HR_DOCUMENT') {
      return (
        hasAdminPermission(user, 'HR_READ') ||
        hasAdminPermission(user, 'HR_WRITE') ||
        hasAdminPermission(user, 'HR_SENSITIVE')
      );
    }
    return true;
  }

  if (file.scope === 'AVATAR') {
    return true;
  }

  if (file.scope === 'HR_PHOTO' || file.scope === 'HR_DOCUMENT') {
    if (file.staffId) {
      const staff = sqliteStore.getInternalStaffById(file.staffId);
      if (staff && staff.userId === user.id) return true;
    }
    return false;
  }

  if (file.projectId) {
    const project = db.findProjectById(file.projectId);
    if (project && project.sellerId === user.id) return true;
    const contracts = db.listContracts({ projectId: file.projectId });
    if (contracts.some((c) => c.freelancerUserId === user.id || c.sellerId === user.id)) return true;
    const assignments = sqliteStore.listAssignments({ projectId: file.projectId });
    if (
      assignments.some(
        (a) => a.candidateUserId === user.id && (a.status === 'PENDING' || a.status === 'ACCEPTED')
      )
    ) {
      return true;
    }
  }

  if (file.intakeSessionId) {
    const session = sqliteStore.getIntakeSessionById(file.intakeSessionId);
    if (session) {
      if (session.clientId === user.id) return true;
      if (session.createdProjectId) {
        const assignments = sqliteStore.listAssignments({ projectId: session.createdProjectId });
        if (
          assignments.some(
            (a) => a.candidateUserId === user.id && (a.status === 'PENDING' || a.status === 'ACCEPTED')
          )
        ) {
          return true;
        }
      }
    }
  }

  return false;
}

router.post(
  '/upload',
  authenticate,
  uploadProjectAttachment.single('file'),
  (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!req.file || !req.user) {
        res.status(400).json({ success: false, message: 'No file uploaded.' });
        return;
      }

      const rawScope = String(req.body.scope || 'INTAKE_ATTACHMENT');
      const allowedScopes: ProtectedFileRecord['scope'][] = [
        'INTAKE_ATTACHMENT',
        'HR_PHOTO',
        'HR_DOCUMENT',
        'DELIVERABLE',
        'AVATAR',
      ];
      const scope = allowedScopes.includes(rawScope as ProtectedFileRecord['scope'])
        ? (rawScope as ProtectedFileRecord['scope'])
        : 'INTAKE_ATTACHMENT';

      if ((scope === 'HR_PHOTO' || scope === 'HR_DOCUMENT') && req.user.role !== 'ADMIN') {
        res.status(403).json({ success: false, message: 'HR upload permission required.' });
        return;
      }

      const id = `file-${crypto.randomUUID().slice(0, 12)}`;
      const record: ProtectedFileRecord = {
        id,
        ownerId: req.user.id,
        scope,
        projectId: req.body.projectId || undefined,
        staffId: req.body.staffId || undefined,
        intakeSessionId: req.body.intakeSessionId || undefined,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        storageFilename: req.file.filename,
        createdAt: new Date().toISOString(),
      };
      sqliteStore.saveProtectedFile(record);

      res.status(201).json({
        success: true,
        data: {
          id: record.id,
          originalName: record.originalName,
          mimeType: record.mimeType,
          sizeBytes: record.sizeBytes,
          scope: record.scope,
          url: `/api/files/${record.id}`,
        },
      });
    } catch (err: any) {
      res.status(400).json({ success: false, message: err.message || 'File upload failed.' });
    }
  }
);

router.post(
  '/avatar',
  authenticate,
  uploadAvatar.single('file'),
  (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!req.file || !req.user) {
        res.status(400).json({ success: false, message: 'No image file uploaded.' });
        return;
      }

      const scope: ProtectedFileRecord['scope'] =
        req.body.scope === 'HR_PHOTO' && req.user.role === 'ADMIN' ? 'HR_PHOTO' : 'AVATAR';

      const id = `file-${crypto.randomUUID().slice(0, 12)}`;
      const record: ProtectedFileRecord = {
        id,
        ownerId: req.user.id,
        scope,
        staffId: req.body.staffId || undefined,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        storageFilename: req.file.filename,
        createdAt: new Date().toISOString(),
      };
      sqliteStore.saveProtectedFile(record);

      res.status(201).json({
        success: true,
        data: {
          id: record.id,
          originalName: record.originalName,
          mimeType: record.mimeType,
          sizeBytes: record.sizeBytes,
          url: `/api/files/${record.id}`,
        },
      });
    } catch (err: any) {
      res.status(400).json({ success: false, message: err.message || 'Image upload failed.' });
    }
  }
);

router.get('/:id/signed-url', authenticate, (req: AuthenticatedRequest, res: Response) => {
  const file = sqliteStore.getProtectedFileById(req.params.id);
  if (!file) {
    res.status(404).json({ success: false, message: 'File not found.' });
    return;
  }
  if (!canUserAccessFile(req, file)) {
    res.status(403).json({ success: false, message: 'You are not authorized to access this file.' });
    return;
  }
  const { token, exp } = createSignedFileToken(file.id, 300);
  res.json({
    success: true,
    data: {
      url: `/api/files/${file.id}?token=${token}&exp=${exp}`,
      expiresAt: new Date(exp * 1000).toISOString(),
    },
  });
});

router.get('/:id', (req: AuthenticatedRequest, res: Response) => {
  const file = sqliteStore.getProtectedFileById(req.params.id);
  if (!file) {
    res.status(404).json({ success: false, message: 'File not found.' });
    return;
  }

  if (file.scope === 'AVATAR') {
    serveFileFromPrivateDisk(file, res);
    return;
  }

  const token = typeof req.query.token === 'string' ? req.query.token : undefined;
  const exp = typeof req.query.exp === 'string' ? req.query.exp : undefined;

  if (verifySignedFileToken(file.id, token, exp)) {
    serveFileFromPrivateDisk(file, res);
    return;
  }

  authenticate(req, res, () => {
    if (!canUserAccessFile(req, file)) {
      res.status(403).json({ success: false, message: 'Access denied to protected file.' });
      return;
    }
    serveFileFromPrivateDisk(file, res);
  });
});

function serveFileFromPrivateDisk(file: ProtectedFileRecord, res: Response) {
  const resolvedBase = path.resolve(config.privateStorageDir);
  const targetPath = path.resolve(resolvedBase, path.basename(file.storageFilename));
  if (!targetPath.startsWith(resolvedBase) || !fs.existsSync(targetPath)) {
    res.status(404).json({ success: false, message: 'Stored file missing on disk.' });
    return;
  }

  const isInlineSafe =
    file.mimeType.startsWith('image/') ||
    file.mimeType.startsWith('audio/') ||
    file.mimeType === 'application/pdf';
  const safeName = file.originalName.replace(/["\r\n]/g, '_');

  res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Disposition',
    `${isInlineSafe ? 'inline' : 'attachment'}; filename="${safeName}"`
  );
  res.sendFile(targetPath);
}

export default router;
