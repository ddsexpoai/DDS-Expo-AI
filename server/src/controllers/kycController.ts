import crypto from 'crypto';
import { fileStorage } from '../services/supabase/fileStorage';
import fs from 'fs';
import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { db } from '../models/db';
import { marketStore } from '../models/marketStore';
import { sqliteStore } from '../models/sqliteStore';
import { notifyUserRealtime } from '../services/socketService';
import { SERVICE_CATEGORIES, isServiceCategory } from '../services/market/catalog';
import { ACTIVE_FREELANCER_STATUSES, freelancerOrderStats } from '../services/market/orderEngine';
import { FreelancerKycDocument, KycStatus } from '../types/market';
import { ProtectedFileRecord, UserDocument } from '../types';

const EDITABLE: KycStatus[] = ['NOT_SUBMITTED', 'CHANGES_REQUESTED'];

const STATUS_MESSAGE: Record<KycStatus, string> = {
  NOT_SUBMITTED: 'Not submitted',
  SUBMITTED: 'Submitted — waiting for the DDS team',
  INTERVIEW_SCHEDULED: 'Interview scheduled',
  CHANGES_REQUESTED: 'Changes requested',
  APPROVED: 'Verified',
  REJECTED: 'Not approved',
};

function fullName(user: UserDocument) {
  return `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;
}

function emptyKyc(user: UserDocument): FreelancerKycDocument {
  const now = new Date().toISOString();
  const profile = db.findFreelancerProfileByUserId(user.id);
  return {
    userId: user.id,
    status: 'NOT_SUBMITTED',
    fullName: fullName(user),
    phone: user.phone || '',
    city: profile?.location || '',
    state: '',
    serviceCategories: [],
    languages: [],
    experienceYears: profile?.yearsOfExperience || 0,
    about: profile?.bio || '',
    portfolioLinks: [],
    aadhaarLast4: '',
    sampleWorkFileIds: [],
    adminNotes: [],
    history: [],
    createdAt: now,
    updatedAt: now,
  };
}

function fileInfo(id?: string) {
  if (!id) return null;
  const f = sqliteStore.getProtectedFileById(id);
  return f ? { id: f.id, name: f.originalName, mimeType: f.mimeType, url: `/api/files/${f.id}` } : null;
}

/** What the freelancer sees: never the internal admin notes. */
function freelancerView(kyc: FreelancerKycDocument) {
  const { adminNotes: _notes, history, ...rest } = kyc;
  return {
    ...rest,
    statusLabel: STATUS_MESSAGE[kyc.status],
    files: {
      aadhaarFront: fileInfo(kyc.aadhaarFrontFileId),
      aadhaarBack: fileInfo(kyc.aadhaarBackFileId),
      selfie: fileInfo(kyc.selfieFileId),
      pan: fileInfo(kyc.panFileId),
      samples: kyc.sampleWorkFileIds.map(fileInfo).filter(Boolean),
    },
    history: history.filter((h) => !h.action.startsWith('Internal')),
    canEdit: EDITABLE.includes(kyc.status),
  };
}

function adminView(kyc: FreelancerKycDocument) {
  const user = db.findUserById(kyc.userId);
  return {
    ...kyc,
    statusLabel: STATUS_MESSAGE[kyc.status],
    email: user?.email || null,
    accountPhone: user?.phone || null,
    joinedAt: user?.createdAt || null,
    isSuspended: Boolean(user?.isSuspended),
    files: {
      aadhaarFront: fileInfo(kyc.aadhaarFrontFileId),
      aadhaarBack: fileInfo(kyc.aadhaarBackFileId),
      selfie: fileInfo(kyc.selfieFileId),
      pan: fileInfo(kyc.panFileId),
      samples: kyc.sampleWorkFileIds.map(fileInfo).filter(Boolean),
    },
    stats: freelancerOrderStats(kyc.userId),
  };
}

function ownedKycFile(userId: string, id: unknown): string | undefined {
  if (!id) return undefined;
  const f = sqliteStore.getProtectedFileById(String(id));
  return f && f.ownerId === userId && f.scope === 'KYC_DOCUMENT' ? f.id : undefined;
}

function notifyUser(userId: string, title: string, message: string) {
  try {
    const n = db.createNotification({
      userId,
      type: 'VERIFICATION_UPDATE',
      title,
      message,
      entityType: 'verification',
      link: '/freelancer/verification',
    });
    notifyUserRealtime(userId, n);
  } catch {
    // best-effort
  }
}

// ---------------------------------------------------------------------------
// Freelancer
// ---------------------------------------------------------------------------

export function getMyKyc(req: AuthenticatedRequest, res: Response) {
  const user = req.user!;
  if (user.role !== 'FREELANCER') {
    res.status(403).json({ success: false, message: 'Only freelancers have verification.' });
    return;
  }
  const kyc = marketStore.getKyc(user.id) || emptyKyc(user);
  res.json({ success: true, data: freelancerView(kyc), categories: SERVICE_CATEGORIES.map((c) => ({ key: c.key, title: c.title, icon: c.icon })) });
}

export function saveMyKyc(req: AuthenticatedRequest, res: Response) {
  const user = req.user!;
  if (user.role !== 'FREELANCER') {
    res.status(403).json({ success: false, message: 'Only freelancers have verification.' });
    return;
  }
  const kyc = marketStore.getKyc(user.id) || emptyKyc(user);
  const b = req.body || {};
  const approved = kyc.status === 'APPROVED';
  if (!EDITABLE.includes(kyc.status) && !approved) {
    res.status(409).json({ success: false, message: 'Your documents are with the DDS team. You can edit them if they ask for changes.' });
    return;
  }
  // Work details can always be updated; identity details only while editable.
  if (Array.isArray(b.serviceCategories)) kyc.serviceCategories = b.serviceCategories.filter(isServiceCategory).slice(0, 7);
  if (Array.isArray(b.languages)) kyc.languages = b.languages.map((s: unknown) => String(s).slice(0, 30)).slice(0, 10);
  if (Array.isArray(b.portfolioLinks))
    kyc.portfolioLinks = b.portfolioLinks.map((s: unknown) => String(s).trim()).filter((s: string) => /^https?:\/\//i.test(s)).slice(0, 8);
  if (b.about !== undefined) kyc.about = String(b.about).slice(0, 1500);
  if (b.experienceYears !== undefined) kyc.experienceYears = Math.max(0, Math.min(50, Math.round(Number(b.experienceYears) || 0)));
  if (b.whatsapp !== undefined) kyc.whatsapp = String(b.whatsapp).replace(/[^\d+]/g, '').slice(0, 15);
  if (Array.isArray(b.sampleWorkFileIds))
    kyc.sampleWorkFileIds = b.sampleWorkFileIds.map((id: unknown) => ownedKycFile(user.id, id)).filter(Boolean).slice(0, 6) as string[];
  if (!approved) {
    if (b.fullName !== undefined) kyc.fullName = String(b.fullName).trim().slice(0, 100);
    if (b.phone !== undefined) kyc.phone = String(b.phone).replace(/[^\d+]/g, '').slice(0, 15);
    if (b.city !== undefined) kyc.city = String(b.city).trim().slice(0, 60);
    if (b.state !== undefined) kyc.state = String(b.state).trim().slice(0, 60);
    if (b.aadhaarLast4 !== undefined) kyc.aadhaarLast4 = String(b.aadhaarLast4).replace(/\D/g, '').slice(-4);
    if (b.aadhaarFrontFileId !== undefined) kyc.aadhaarFrontFileId = ownedKycFile(user.id, b.aadhaarFrontFileId);
    if (b.aadhaarBackFileId !== undefined) kyc.aadhaarBackFileId = ownedKycFile(user.id, b.aadhaarBackFileId);
    if (b.selfieFileId !== undefined) kyc.selfieFileId = ownedKycFile(user.id, b.selfieFileId);
    if (b.panFileId !== undefined) kyc.panFileId = ownedKycFile(user.id, b.panFileId);
  }
  marketStore.saveKyc(kyc);
  res.json({ success: true, message: 'Saved.', data: freelancerView(kyc) });
}

export function submitMyKyc(req: AuthenticatedRequest, res: Response) {
  const user = req.user!;
  const kyc = marketStore.getKyc(user.id);
  if (user.role !== 'FREELANCER' || !kyc) {
    res.status(400).json({ success: false, message: 'Please fill in your details first.' });
    return;
  }
  if (!EDITABLE.includes(kyc.status)) {
    res.status(409).json({ success: false, message: 'Already submitted.' });
    return;
  }
  const missing: string[] = [];
  if (!kyc.fullName) missing.push('Full name');
  if (!/^\+?\d{10,13}$/.test(kyc.phone)) missing.push('Mobile number');
  if (!kyc.city) missing.push('City');
  if (!kyc.serviceCategories.length) missing.push('Services you offer');
  if (!/^\d{4}$/.test(kyc.aadhaarLast4)) missing.push('Last 4 digits of Aadhaar');
  if (!kyc.aadhaarFrontFileId) missing.push('Aadhaar front photo');
  if (!kyc.aadhaarBackFileId) missing.push('Aadhaar back photo');
  if (!kyc.selfieFileId) missing.push('Your photo (selfie)');
  if (!req.body?.consent) missing.push('Consent');
  if (missing.length) {
    res.status(400).json({ success: false, message: `Still needed: ${missing.join(', ')}`, missing });
    return;
  }
  const now = new Date().toISOString();
  kyc.status = 'SUBMITTED';
  kyc.consentAt = now;
  kyc.submittedAt = now;
  kyc.messageToFreelancer = undefined;
  kyc.history.push({ at: now, byName: kyc.fullName, action: 'Submitted documents' });
  marketStore.saveKyc(kyc);
  if (!user.phone) db.updateUser(user.id, { phone: kyc.phone });
  for (const admin of db.listUsers('ADMIN')) {
    try {
      const n = db.createNotification({
        userId: admin.id,
        type: 'VERIFICATION_UPDATE',
        title: 'New freelancer to verify',
        message: `${kyc.fullName} (${kyc.city}) submitted documents.`,
        entityType: 'verification',
        entityId: user.id,
        link: `/admin/dashboard?tab=verification&user=${user.id}`,
      });
      notifyUserRealtime(admin.id, n);
    } catch {
      // ignore
    }
  }
  res.json({ success: true, message: 'Submitted. The DDS team will check your documents and call you.', data: freelancerView(kyc) });
}

/** KYC uploads are private: only the freelancer and DDS admins can open them. */
export async function uploadKycFile(req: AuthenticatedRequest, res: Response) {
  if (!req.file || !req.user) {
    res.status(400).json({ success: false, message: 'Choose a photo to upload.' });
    return;
  }
  if (req.user.role !== 'FREELANCER') {
    try {
      fs.unlinkSync(req.file.path);
    } catch {
      // ignore
    }
    res.status(403).json({ success: false, message: 'Only freelancers upload verification documents.' });
    return;
  }
  const record: ProtectedFileRecord = {
    id: `file-${crypto.randomUUID().slice(0, 12)}`,
    ownerId: req.user.id,
    scope: 'KYC_DOCUMENT',
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    storageFilename: req.file.filename,
    createdAt: new Date().toISOString(),
  };
  const stored = await fileStorage.store(record);
  res.status(201).json({ success: true, data: { id: record.id, name: record.originalName, mimeType: record.mimeType, url: `/api/files/${record.id}` } });
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export function adminListKyc(req: AuthenticatedRequest, res: Response) {
  const status = typeof req.query.status === 'string' && req.query.status ? req.query.status.split(',') : undefined;
  res.json({ success: true, data: marketStore.listKyc(status).map(adminView) });
}

export function adminGetKyc(req: AuthenticatedRequest, res: Response) {
  const user = db.findUserById(req.params.userId);
  if (!user || user.role !== 'FREELANCER') {
    res.status(404).json({ success: false, message: 'Freelancer not found.' });
    return;
  }
  res.json({ success: true, data: adminView(marketStore.getKyc(user.id) || emptyKyc(user)) });
}

function loadForAdmin(req: AuthenticatedRequest, res: Response): FreelancerKycDocument | null {
  const kyc = marketStore.getKyc(req.params.userId);
  if (!kyc) {
    res.status(404).json({ success: false, message: 'This freelancer has not filled in verification yet.' });
    return null;
  }
  return kyc;
}

const adminName = (req: AuthenticatedRequest) => (req.user ? fullName(req.user) : 'DDS team');

export function adminKycDecision(req: AuthenticatedRequest, res: Response) {
  const kyc = loadForAdmin(req, res);
  if (!kyc) return;
  const decision = String(req.body?.decision || '') as KycStatus;
  const message = String(req.body?.message || '').trim().slice(0, 1000);
  if (!['APPROVED', 'REJECTED', 'CHANGES_REQUESTED'].includes(decision)) {
    res.status(400).json({ success: false, message: 'Choose approve, request changes, or reject.' });
    return;
  }
  if (decision !== 'APPROVED' && !message) {
    res.status(400).json({ success: false, message: 'Write a message so the freelancer knows what to do.' });
    return;
  }
  if (kyc.status === 'NOT_SUBMITTED') {
    res.status(409).json({ success: false, message: 'The freelancer has not submitted documents yet.' });
    return;
  }
  const now = new Date().toISOString();
  kyc.status = decision;
  kyc.reviewedAt = now;
  kyc.reviewedBy = adminName(req);
  kyc.messageToFreelancer = message || undefined;
  const label = decision === 'APPROVED' ? 'Approved' : decision === 'REJECTED' ? 'Not approved' : 'Asked for changes';
  kyc.history.push({ at: now, byName: kyc.reviewedBy, action: label, note: message || undefined });
  marketStore.saveKyc(kyc);
  if (decision === 'APPROVED') {
    db.updateUser(kyc.userId, { isIdentityVerified: true, isVerified: true });
    notifyUser(kyc.userId, 'You are verified on DDS', message || 'You will now start receiving orders.');
  } else if (decision === 'REJECTED') {
    db.updateUser(kyc.userId, { isIdentityVerified: false });
    notifyUser(kyc.userId, 'Verification not approved', message);
  } else {
    notifyUser(kyc.userId, 'Please update your documents', message);
  }
  db.createAuditLog({ userId: req.user!.id, userEmail: req.user!.email, action: `KYC_${decision}`, details: { freelancerId: kyc.userId } });
  res.json({ success: true, message: `${label}. The freelancer has been told.`, data: adminView(kyc) });
}

export function adminScheduleInterview(req: AuthenticatedRequest, res: Response) {
  const kyc = loadForAdmin(req, res);
  if (!kyc) return;
  const at = new Date(String(req.body?.at || ''));
  const mode = String(req.body?.mode || 'PHONE') as 'PHONE' | 'VIDEO' | 'IN_PERSON';
  if (Number.isNaN(at.getTime()) || !['PHONE', 'VIDEO', 'IN_PERSON'].includes(mode)) {
    res.status(400).json({ success: false, message: 'Choose a date, time and interview type.' });
    return;
  }
  if (!['SUBMITTED', 'INTERVIEW_SCHEDULED'].includes(kyc.status)) {
    res.status(409).json({ success: false, message: 'Interviews can be scheduled for submitted applications.' });
    return;
  }
  const note = String(req.body?.note || '').trim().slice(0, 500);
  kyc.status = 'INTERVIEW_SCHEDULED';
  kyc.interview = { at: at.toISOString(), mode, note: note || undefined };
  const modeLabel = mode === 'PHONE' ? 'phone call' : mode === 'VIDEO' ? 'video call' : 'in-person meeting';
  const when = at.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  kyc.messageToFreelancer = `Interview by ${modeLabel} on ${when}.${note ? ` ${note}` : ''}`;
  kyc.history.push({ at: new Date().toISOString(), byName: adminName(req), action: 'Interview scheduled', note: kyc.messageToFreelancer });
  marketStore.saveKyc(kyc);
  notifyUser(kyc.userId, 'Interview scheduled', kyc.messageToFreelancer);
  res.json({ success: true, message: 'Interview scheduled. The freelancer has been told.', data: adminView(kyc) });
}

export function adminAddKycNote(req: AuthenticatedRequest, res: Response) {
  const kyc = loadForAdmin(req, res);
  if (!kyc) return;
  const text = String(req.body?.text || '').trim().slice(0, 1000);
  const kind = req.body?.kind === 'CALL' ? 'CALL' : 'NOTE';
  if (!text) {
    res.status(400).json({ success: false, message: 'Write a note.' });
    return;
  }
  const now = new Date().toISOString();
  kyc.adminNotes.push({ id: `note-${crypto.randomUUID().slice(0, 8)}`, byId: req.user!.id, byName: adminName(req), text: kind === 'CALL' ? `Call: ${text}` : text, at: now });
  kyc.history.push({ at: now, byName: adminName(req), action: kind === 'CALL' ? 'Internal: call logged' : 'Internal: note added' });
  marketStore.saveKyc(kyc);
  res.json({ success: true, message: 'Saved.', data: adminView(kyc) });
}

/** Customers and freelancers for the admin lists, with real activity numbers. */
export function adminListPeople(req: AuthenticatedRequest, res: Response) {
  const kind = req.query.kind === 'freelancers' ? 'FREELANCER' : 'SELLER';
  const q = String(req.query.q || '').trim().toLowerCase();
  const orders = marketStore.listOrders();
  const users = db.listUsers(kind).filter(
    (u) => !q || `${u.firstName} ${u.lastName} ${u.email} ${u.phone || ''}`.toLowerCase().includes(q)
  );
  const data = users.map((u) => {
    const base = {
      id: u.id,
      name: fullName(u),
      email: u.email,
      phone: u.phone || null,
      joinedAt: u.createdAt,
      lastLoginAt: u.lastLoginAt || null,
      isSuspended: Boolean(u.isSuspended),
    };
    if (kind === 'SELLER') {
      const mine = orders.filter((o) => o.customerId === u.id);
      const profile = db.findSellerProfileByUserId(u.id);
      return {
        ...base,
        city: profile?.location || null,
        businessName: profile?.businessName || profile?.companyName || null,
        totalOrders: mine.length,
        activeOrders: mine.filter((o) => !['COMPLETED', 'CANCELLED'].includes(o.status)).length,
        completedOrders: mine.filter((o) => o.status === 'COMPLETED').length,
        lastOrderAt: mine[0]?.createdAt || null,
      };
    }
    const kyc = marketStore.getKyc(u.id);
    const stats = freelancerOrderStats(u.id);
    return {
      ...base,
      phone: u.phone || kyc?.phone || null,
      city: kyc?.city || null,
      kycStatus: kyc?.status || 'NOT_SUBMITTED',
      serviceCategories: kyc?.serviceCategories || [],
      availability: db.findFreelancerProfileByUserId(u.id)?.availability || u.availability || 'Available Now',
      ...stats,
      activeOrders: orders.filter((o) => o.freelancerId === u.id && ACTIVE_FREELANCER_STATUSES.includes(o.status)).length,
    };
  });
  res.json({ success: true, data });
}
