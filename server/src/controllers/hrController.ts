import { Request, Response } from 'express';
import crypto from 'crypto';
import { AuthenticatedRequest, hasAdminPermission } from '../middleware/authMiddleware';
import { sqliteStore } from '../models/sqliteStore';
import { db } from '../models/db';
import { emailService } from '../services/emailService';
import { hashPassword } from '../utils/passwordUtils';
import {
  BrandSettingsDocument,
  IDCardDocument,
  InternalStaffDocument,
  MatchingWeightsDocument,
  OfferLetterDocument,
  StaffLevel,
} from '../types';

const VALIDITY_MONTHS_BY_LEVEL: Record<StaffLevel, number | null> = {
  founder: null, // permanent
  inhouse: 12,
  remote: 6,
  intern: 3,
};

function computeValidTill(level: StaffLevel, joiningDate: string): string {
  const months = VALIDITY_MONTHS_BY_LEVEL[level];
  if (months === null) return 'PERMANENT';
  const base = joiningDate ? new Date(joiningDate) : new Date();
  if (Number.isNaN(base.getTime())) return 'PERMANENT';
  base.setMonth(base.getMonth() + months);
  return base.toISOString().split('T')[0];
}

function sanitizeStaffSensitiveFields(staff: InternalStaffDocument, includeSensitive: boolean) {
  if (includeSensitive) return staff;
  const { bloodGroup: _bg, emergencyContact: _ec, ...safe } = staff;
  return safe;
}

function sanitizeCardSensitiveFields(card: IDCardDocument, includeSensitive: boolean) {
  if (includeSensitive) return card;
  const { bloodGroup: _bg, emergencyContact: _ec, ...safe } = card;
  return safe;
}

function renderOfferTemplate(bodyTemplate: string, vars: Record<string, string>): string {
  let rendered = bodyTemplate;
  for (const [k, v] of Object.entries(vars)) {
    rendered = rendered.split(`{{${k}}}`).join(v ?? '');
  }
  return rendered;
}

function formatEmploymentTypeLabel(rawType: string): string {
  const normalized = (rawType || '').toUpperCase().trim();
  const map: Record<string, string> = {
    FULL_TIME: 'Full-Time',
    PART_TIME: 'Part-Time',
    REMOTE: 'Remote Staff',
    INTERN: 'Internship',
    INTERNSHIP: 'Internship',
    CONTRACT: 'Contract',
    FOUNDER: 'Founder',
    INHOUSE: 'In-House Staff',
  };
  if (map[normalized]) return map[normalized];
  return rawType
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatCompensationPeriodLabel(rawPeriod: string): string {
  const normalized = (rawPeriod || '').toUpperCase().trim();
  const map: Record<string, string> = {
    MONTHLY: 'per month',
    ANNUAL: 'per annum',
    YEARLY: 'per annum',
    WEEKLY: 'per week',
    HOURLY: 'per hour',
    FIXED: 'fixed stipend',
  };
  return map[normalized] || rawPeriod.toLowerCase().replace(/_/g, ' ');
}

// --- Brand Settings ---
export async function getPublicBrandSettings(_req: Request, res: Response): Promise<void> {
  const brand = sqliteStore.getBrandSettings();
  res.json({ success: true, data: brand });
}

export async function updateBrandSettings(req: AuthenticatedRequest, res: Response): Promise<void> {
  const current = sqliteStore.getBrandSettings();
  const next: BrandSettingsDocument = {
    id: 'default',
    platformName: req.body.platformName ?? current?.platformName ?? 'DDS Expo AI',
    canonicalUrl: req.body.canonicalUrl ?? current?.canonicalUrl ?? 'https://ddsexpoai.ai',
    legalEntity: req.body.legalEntity ?? current?.legalEntity ?? 'DDS Expo AI',
    registeredAddress: req.body.registeredAddress ?? current?.registeredAddress ?? '',
    hrEmail: req.body.hrEmail ?? current?.hrEmail ?? '',
    supportEmail: req.body.supportEmail ?? current?.supportEmail ?? '',
    hrSignatoryName: String(req.body.hrSignatoryName ?? current?.hrSignatoryName ?? '').trim(),
    hrSignatoryTitle: String(req.body.hrSignatoryTitle ?? current?.hrSignatoryTitle ?? 'Head of Human Resources').trim(),
    websiteDisplay: req.body.websiteDisplay ?? current?.websiteDisplay ?? 'https://ddsexpoai.ai',
    socialHandle: req.body.socialHandle ?? current?.socialHandle ?? '',
    socialLinks: req.body.socialLinks ?? current?.socialLinks ?? {},
    audioRetentionDays:
      req.body.audioRetentionDays !== undefined
        ? Math.max(1, Number(req.body.audioRetentionDays))
        : current?.audioRetentionDays ?? 7,
    updatedBy: req.user?.id,
    updatedAt: new Date().toISOString(),
  };

  sqliteStore.saveBrandSettings(next);
  db.createAuditLog({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'BRAND_SETTINGS_UPDATED',
    details: { platformName: next.platformName, audioRetentionDays: next.audioRetentionDays },
  });

  res.json({ success: true, data: next });
}

// --- Matching Weights ---
export async function getMatchingWeights(_req: AuthenticatedRequest, res: Response): Promise<void> {
  res.json({ success: true, data: sqliteStore.getMatchingWeights() });
}

export async function updateMatchingWeights(req: AuthenticatedRequest, res: Response): Promise<void> {
  const current = sqliteStore.getMatchingWeights();
  const next: MatchingWeightsDocument = {
    id: 'default',
    technicalSkills: Number(req.body.technicalSkills ?? current?.technicalSkills ?? 30),
    relevantPortfolio: Number(req.body.relevantPortfolio ?? current?.relevantPortfolio ?? 20),
    verifiedExperience: Number(req.body.verifiedExperience ?? current?.verifiedExperience ?? 15),
    availabilityFit: Number(req.body.availabilityFit ?? current?.availabilityFit ?? 15),
    budgetCompatibility: Number(req.body.budgetCompatibility ?? current?.budgetCompatibility ?? 10),
    communicationFit: Number(req.body.communicationFit ?? current?.communicationFit ?? 5),
    verificationQuality: Number(req.body.verificationQuality ?? current?.verificationQuality ?? 5),
    acceptanceTimeoutHours: Number(req.body.acceptanceTimeoutHours ?? current?.acceptanceTimeoutHours ?? 24),
    shortlistLimit: Number(req.body.shortlistLimit ?? current?.shortlistLimit ?? 5),
    updatedBy: req.user?.id,
    updatedAt: new Date().toISOString(),
  };

  const sum =
    next.technicalSkills +
    next.relevantPortfolio +
    next.verifiedExperience +
    next.availabilityFit +
    next.budgetCompatibility +
    next.communicationFit +
    next.verificationQuality;

  if (Math.abs(sum - 100) > 0.01) {
    res.status(400).json({
      success: false,
      message: `Matching weights must total 100% (currently ${sum}%).`,
    });
    return;
  }

  sqliteStore.saveMatchingWeights(next);
  db.createAuditLog({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'MATCHING_WEIGHTS_UPDATED',
    details: { ...next },
  });

  res.json({ success: true, data: next });
}

// --- Skill Taxonomy ---
export async function listSkillTaxonomy(_req: Request, res: Response): Promise<void> {
  res.json({ success: true, data: sqliteStore.listSkillTaxonomy() });
}

export async function upsertSkillTaxonomy(req: AuthenticatedRequest, res: Response): Promise<void> {
  const canonicalName = String(req.body.canonicalName || '').trim();
  const category = String(req.body.category || 'Engineering').trim();
  const synonyms = Array.isArray(req.body.synonyms)
    ? req.body.synonyms.map(String).filter(Boolean)
    : String(req.body.synonyms || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

  if (!canonicalName) {
    res.status(400).json({ success: false, message: 'Canonical skill name is required.' });
    return;
  }

  const row = sqliteStore.upsertSkillTaxonomy({
    id: req.body.id || `tax-${crypto.randomUUID().slice(0, 8)}`,
    canonicalName,
    category,
    synonyms,
    createdAt: new Date().toISOString(),
  });

  db.createAuditLog({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'SKILL_TAXONOMY_UPSERTED',
    details: { canonicalName, synonyms },
  });

  res.status(201).json({ success: true, data: row });
}

export async function deleteSkillTaxonomy(req: AuthenticatedRequest, res: Response): Promise<void> {
  const ok = sqliteStore.deleteSkillTaxonomy(req.params.id);
  res.json({ success: ok });
}

// --- Internal Staff CRUD ---
export async function listInternalStaff(req: AuthenticatedRequest, res: Response): Promise<void> {
  const includeSensitive = req.user ? hasAdminPermission(req.user, 'HR_SENSITIVE') : false;
  const search = String(req.query.q || '').trim().toLowerCase();
  let staff = sqliteStore.listInternalStaff();
  if (search) {
    staff = staff.filter(
      (s) =>
        s.fullName.toLowerCase().includes(search) ||
        s.employeeId.toLowerCase().includes(search) ||
        s.email.toLowerCase().includes(search) ||
        s.designation.toLowerCase().includes(search)
    );
  }
  res.json({
    success: true,
    data: staff.map((s) => sanitizeStaffSensitiveFields(s, includeSensitive)),
  });
}

export async function createInternalStaff(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const level: StaffLevel = req.body.level || 'inhouse';
    const fullName = String(req.body.fullName || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const designation = String(req.body.designation || '').trim();
    const department = String(req.body.department || 'Engineering').trim();
    const joiningDate = String(req.body.joiningDate || new Date().toISOString().split('T')[0]);

    if (!fullName || !email || !designation) {
      res.status(400).json({ success: false, message: 'Full name, email, and designation are required.' });
      return;
    }

    const allocated = sqliteStore.allocateEmployeeId(level, joiningDate);
    const staffId = `staff-${crypto.randomUUID().slice(0, 8)}`;
    let userId: string | undefined = req.body.userId || undefined;

    if (!userId && req.body.createLoginAccount && req.body.initialPassword) {
      const existingUser = db.findUserByEmail(email);
      if (existingUser) {
        if (existingUser.role === 'ADMIN') {
          res.status(409).json({
            success: false,
            message: 'This email belongs to an administrator account and cannot be converted into a staff login.',
            code: 'EMAIL_IN_USE_BY_ADMIN',
          });
          return;
        }
        userId = existingUser.id;
        db.updateUser(existingUser.id, { role: 'STAFF', staffId });
      } else {
        const parts = fullName.split(/\s+/);
        const passwordHash = await hashPassword(String(req.body.initialPassword));
        const newUser = db.createUser({
          firstName: parts[0] || fullName,
          lastName: parts.slice(1).join(' ') || 'Staff',
          email,
          phone: req.body.phone || '',
          passwordHash,
          role: 'STAFF',
          staffId,
          mustChangePassword: true,
          isVerified: true,
          isEmailVerified: true,
          isActive: true,
          isSuspended: false,
        });
        userId = newUser.id;
      }
    }

    const now = new Date().toISOString();
    const doc: InternalStaffDocument = {
      id: staffId,
      userId,
      employeeId: allocated.employeeId,
      serialNumber: allocated.serialNumber,
      level,
      fullName,
      email,
      phone: req.body.phone || undefined,
      designation,
      department,
      skills: Array.isArray(req.body.skills) ? req.body.skills : [],
      skillProficiencies: req.body.skillProficiencies || {},
      yearsOfExperience: Number(req.body.yearsOfExperience || 0),
      certifications: Array.isArray(req.body.certifications) ? req.body.certifications : [],
      workingHours: req.body.workingHours || '09:30 AM – 06:30 PM IST',
      weeklyAvailableHours: Number(req.body.weeklyAvailableHours ?? 40),
      currentWorkloadHours: Number(req.body.currentWorkloadHours ?? 0),
      leaveSchedule: Array.isArray(req.body.leaveSchedule) ? req.body.leaveSchedule : [],
      portfolioSummary: String(req.body.portfolioSummary || ''),
      previousProjectsCount: Number(req.body.previousProjectsCount || 0),
      verifiedRating: Number(req.body.verifiedRating || 0),
      onTimeDeliveryRate: Number(req.body.onTimeDeliveryRate ?? 100),
      employmentStatus: req.body.employmentStatus || 'ACTIVE',
      joiningDate,
      reportingManagerName: req.body.reportingManagerName || undefined,
      photoFileId: req.body.photoFileId || undefined,
      bloodGroup: req.body.bloodGroup || undefined,
      emergencyContact: req.body.emergencyContact || undefined,
      createdAt: now,
      updatedAt: now,
    };

    sqliteStore.saveInternalStaff(doc);
    db.createAuditLog({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: 'HR_STAFF_CREATED',
      details: { staffId: doc.id, employeeId: doc.employeeId, level: doc.level },
    });

    res.status(201).json({ success: true, data: doc });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message || 'Failed to create staff record.' });
  }
}

export async function updateInternalStaff(req: AuthenticatedRequest, res: Response): Promise<void> {
  const current = sqliteStore.getInternalStaffById(req.params.id);
  if (!current) {
    res.status(404).json({ success: false, message: 'Internal staff record not found.' });
    return;
  }

  const canWriteSensitive = req.user ? hasAdminPermission(req.user, 'HR_SENSITIVE') : false;
  const updated: InternalStaffDocument = {
    ...current,
    fullName: req.body.fullName ?? current.fullName,
    phone: req.body.phone ?? current.phone,
    designation: req.body.designation ?? current.designation,
    department: req.body.department ?? current.department,
    skills: Array.isArray(req.body.skills) ? req.body.skills : current.skills,
    skillProficiencies: req.body.skillProficiencies ?? current.skillProficiencies,
    yearsOfExperience: req.body.yearsOfExperience !== undefined ? Number(req.body.yearsOfExperience) : current.yearsOfExperience,
    workingHours: req.body.workingHours ?? current.workingHours,
    weeklyAvailableHours:
      req.body.weeklyAvailableHours !== undefined ? Number(req.body.weeklyAvailableHours) : current.weeklyAvailableHours,
    leaveSchedule: Array.isArray(req.body.leaveSchedule) ? req.body.leaveSchedule : current.leaveSchedule,
    portfolioSummary: req.body.portfolioSummary ?? current.portfolioSummary,
    employmentStatus: req.body.employmentStatus ?? current.employmentStatus,
    reportingManagerName: req.body.reportingManagerName ?? current.reportingManagerName,
    photoFileId: req.body.photoFileId ?? current.photoFileId,
    bloodGroup: canWriteSensitive ? (req.body.bloodGroup ?? current.bloodGroup) : current.bloodGroup,
    emergencyContact: canWriteSensitive
      ? (req.body.emergencyContact ?? current.emergencyContact)
      : current.emergencyContact,
    updatedAt: new Date().toISOString(),
  };

  sqliteStore.saveInternalStaff(updated);
  db.createAuditLog({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'HR_STAFF_UPDATED',
    details: { staffId: updated.id, employeeId: updated.employeeId, employmentStatus: updated.employmentStatus },
  });

  res.json({ success: true, data: sanitizeStaffSensitiveFields(updated, canWriteSensitive) });
}

// --- ID Card Center ---
export async function getNextEmployeeIdPreview(req: AuthenticatedRequest, res: Response): Promise<void> {
  const level = (req.query.level as StaffLevel) || 'inhouse';
  const joiningDate = (req.query.joiningDate as string) || new Date().toISOString().split('T')[0];
  const preview = sqliteStore.previewNextEmployeeId(level, joiningDate);
  res.json({ success: true, data: preview });
}

export async function listIdCards(req: AuthenticatedRequest, res: Response): Promise<void> {
  const includeSensitive = req.user ? hasAdminPermission(req.user, 'HR_SENSITIVE') : false;
  const staffId = req.query.staffId as string | undefined;
  const cards = sqliteStore.listIDCards(staffId);
  res.json({
    success: true,
    data: cards.map((c) => sanitizeCardSensitiveFields(c, includeSensitive)),
  });
}

export async function issueIdCard(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { staffId, reissue, validTill: overrideValidTill, validityMode, bloodGroup, emergencyContact, photoFileId } = req.body;
  const staff = sqliteStore.getInternalStaffById(String(staffId || ''));
  if (!staff) {
    res.status(404).json({ success: false, message: 'Selected staff employee was not found.' });
    return;
  }

  try {
    const result = sqliteStore.runInTransaction(() => {
      const existingActive = sqliteStore.getActiveIDCardForStaff(staff.id);
      if (existingActive && !reissue) {
        throw new Error('ACTIVE_ID_CARD_ALREADY_EXISTS');
      }

      let nextVersion = 1;
      const allForStaff = sqliteStore.listIDCards(staff.id);
      if (allForStaff.length > 0) {
        nextVersion = Math.max(...allForStaff.map((c) => c.version || 1)) + 1;
      }

      if (existingActive && reissue) {
        sqliteStore.saveIDCard({
          ...existingActive,
          status: 'REISSUED',
        });
      }

      const canSensitive = req.user ? hasAdminPermission(req.user, 'HR_SENSITIVE') : false;
      const issueDateISO = new Date().toISOString().split('T')[0];
      const card: IDCardDocument = {
        id: `idc-${crypto.randomUUID().slice(0, 8)}`,
        staffId: staff.id,
        employeeId: staff.employeeId,
        level: staff.level,
        fullName: staff.fullName,
        designation: req.body.designation || staff.designation,
        department: req.body.department || staff.department,
        joiningDate: staff.joiningDate,
        validityMode: validityMode || (staff.level === 'founder' ? 'permanent' : 'auto'),
        validTill: overrideValidTill || computeValidTill(staff.level, issueDateISO),
        bloodGroup: canSensitive ? (bloodGroup ?? staff.bloodGroup) : staff.bloodGroup,
        emergencyContact: canSensitive ? (emergencyContact ?? staff.emergencyContact) : staff.emergencyContact,
        photoFileId: photoFileId ?? staff.photoFileId,
        status: 'ACTIVE',
        version: nextVersion,
        issuedBy: req.user?.id || 'admin',
        issuedAt: new Date().toISOString(),
      };

      sqliteStore.saveIDCard(card);
      return card;
    });

    db.createAuditLog({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: reissue ? 'HR_ID_CARD_REISSUED' : 'HR_ID_CARD_ISSUED',
      details: { cardId: result.id, staffId: staff.id, employeeId: result.employeeId, version: result.version },
    });

    res.status(201).json({ success: true, data: result });
  } catch (err: any) {
    if (err.message === 'ACTIVE_ID_CARD_ALREADY_EXISTS') {
      res.status(409).json({
        success: false,
        code: 'ACTIVE_ID_CARD_ALREADY_EXISTS',
        message: 'An active ID card already exists for this employee. Choose Reissue Card to supersede it.',
      });
      return;
    }
    res.status(400).json({ success: false, message: err.message });
  }
}

export async function revokeIdCard(req: AuthenticatedRequest, res: Response): Promise<void> {
  const card = sqliteStore.getIDCardById(req.params.id);
  if (!card) {
    res.status(404).json({ success: false, message: 'ID card record not found.' });
    return;
  }
  const updated: IDCardDocument = {
    ...card,
    status: 'REVOKED',
    revokedReason: String(req.body.reason || 'Revoked by HR'),
    revokedAt: new Date().toISOString(),
  };
  sqliteStore.saveIDCard(updated);

  db.createAuditLog({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'HR_ID_CARD_REVOKED',
    details: { cardId: card.id, employeeId: card.employeeId, reason: updated.revokedReason },
  });

  res.json({ success: true, data: updated });
}

export async function getIdCardExpiryAlerts(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const cards = sqliteStore.listIDCards().filter((c) => c.status === 'ACTIVE' && c.validTill !== 'PERMANENT');
  const now = Date.now();
  const thirtyDays = 30 * 86400000;
  const alerts = cards
    .map((c) => {
      const exp = new Date(c.validTill).getTime();
      if (Number.isNaN(exp)) return null;
      const daysRemaining = Math.ceil((exp - now) / 86400000);
      if (exp <= now + thirtyDays) {
        return {
          cardId: c.id,
          staffId: c.staffId,
          employeeId: c.employeeId,
          fullName: c.fullName,
          validTill: c.validTill,
          daysRemaining,
          expired: daysRemaining <= 0,
        };
      }
      return null;
    })
    .filter(Boolean);
  res.json({ success: true, data: alerts });
}

// --- Offer Letter Templates & Lifecycle ---
export async function listOfferTemplates(_req: AuthenticatedRequest, res: Response): Promise<void> {
  res.json({ success: true, data: sqliteStore.listOfferTemplates() });
}

export async function saveOfferTemplate(req: AuthenticatedRequest, res: Response): Promise<void> {
  const now = new Date().toISOString();
  const tpl = sqliteStore.saveOfferTemplate({
    id: req.body.id || `tpl-${crypto.randomUUID().slice(0, 8)}`,
    name: String(req.body.name || 'Custom Offer Template'),
    employmentType: req.body.employmentType || 'FULL_TIME',
    subject: String(req.body.subject || 'Employment Offer — {{designation}} at {{companyName}}'),
    bodyTemplate: String(req.body.bodyTemplate || ''),
    defaultProbationMonths: Number(req.body.defaultProbationMonths ?? 3),
    defaultNoticeDays: Number(req.body.defaultNoticeDays ?? 30),
    approvedBy: req.user ? `${req.user.firstName} ${req.user.lastName}` : 'HR Admin',
    isActive: req.body.isActive !== false,
    createdAt: req.body.createdAt || now,
    updatedAt: now,
  });
  res.status(201).json({ success: true, data: tpl });
}

export async function listOfferLetters(req: AuthenticatedRequest, res: Response): Promise<void> {
  const status = req.query.status as string | undefined;
  res.json({ success: true, data: sqliteStore.listOfferLetters(status) });
}

export async function createOrUpdateOfferLetter(req: AuthenticatedRequest, res: Response): Promise<void> {
  const existing = req.params.id ? sqliteStore.getOfferLetterById(req.params.id) : null;
  const tpl = sqliteStore.getOfferTemplateById(req.body.templateId || existing?.templateId || 'tpl-fulltime');
  if (!tpl) {
    res.status(404).json({ success: false, message: 'Offer letter template not found.' });
    return;
  }

  const brand = sqliteStore.getBrandSettings();
  const companyName = brand?.legalEntity || brand?.platformName || 'DDS Expo AI';
  const now = new Date().toISOString();

  const candidateName = String(req.body.candidateName || existing?.candidateName || '').trim();
  const candidateEmail = String(req.body.candidateEmail || existing?.candidateEmail || '').trim().toLowerCase();
  const designation = String(req.body.designation || existing?.designation || '').trim();

  if (!candidateName || !candidateEmail || !designation) {
    res.status(400).json({ success: false, message: 'Candidate name, email, and designation are required.' });
    return;
  }

  const rawEmpType = String(req.body.employmentType || existing?.employmentType || tpl.employmentType);
  // Keep work arrangement and location consistent: a remote arrangement gets a remote location,
  // an on-site/hybrid arrangement gets the registered office (or "To be confirmed by HR").
  const empTypeUpper = rawEmpType.toUpperCase();
  const defaultArrangement = empTypeUpper.includes('REMOTE') ? 'Remote' : 'On-Site / Hybrid';
  const rawArrangement = String(req.body.workArrangement || existing?.workArrangement || defaultArrangement);
  const isRemote = rawArrangement.toLowerCase().includes('remote');
  const officeLocation = (brand?.registeredAddress || '').trim();
  let rawLocation = String(
    req.body.workLocation || existing?.workLocation || (isRemote ? 'India' : officeLocation || 'To be confirmed by HR')
  );
  if (!isRemote && /^remote/i.test(rawLocation.trim())) {
    rawLocation = officeLocation || 'To be confirmed by HR';
  }
  if (isRemote && (/^remote\s*(\/\s*hq|\(india\))?$/i.test(rawLocation.trim()) || !rawLocation.trim())) {
    rawLocation = 'India';
  }
  const formatLetterDate = (iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime())
      ? iso
      : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
  };
  const rawCompNum = Number(req.body.compensationAmount ?? existing?.compensationAmount ?? 0);
  const rawCurrency = String(req.body.compensationCurrency || existing?.compensationCurrency || 'INR');
  const rawPeriod = String(req.body.compensationPeriod || existing?.compensationPeriod || 'MONTHLY');
  const formattedCompAmount = rawCompNum.toLocaleString(rawCurrency === 'INR' ? 'en-IN' : 'en-US');

  const vars: Record<string, string> = {
    issueDate: formatLetterDate(now),
    companyName,
    candidateName,
    candidateEmail,
    designation,
    department: String(req.body.department || existing?.department || 'Engineering'),
    employmentType: formatEmploymentTypeLabel(rawEmpType),
    workArrangement: rawArrangement,
    workLocation: rawLocation,
    joiningDate: formatLetterDate(String(req.body.joiningDate || existing?.joiningDate || now.split('T')[0])),
    reportingManager: String(req.body.reportingManager || existing?.reportingManager || 'Engineering Director'),
    compensationAmount: formattedCompAmount,
    compensationCurrency: rawCurrency,
    compensationPeriod: formatCompensationPeriodLabel(rawPeriod),
    probationMonths: String(req.body.probationMonths ?? existing?.probationMonths ?? tpl.defaultProbationMonths),
    noticeDays: String(req.body.noticeDays ?? existing?.noticeDays ?? tpl.defaultNoticeDays),
    benefitsClause: String(
      req.body.benefitsClause ||
        existing?.benefitsClause ||
        'Standard statutory benefits, company confidentiality obligations, and IP assignment agreement.'
    ),
  };

  const renderedContent = req.body.renderedContent || renderOfferTemplate(tpl.bodyTemplate, vars);
  const nextVersion = existing ? existing.version + 1 : 1;
  const actor = req.user ? `${req.user.firstName} ${req.user.lastName}` : 'HR Admin';

  const doc: OfferLetterDocument = {
    id: existing?.id || `off-${crypto.randomUUID().slice(0, 8)}`,
    staffId: req.body.staffId ?? existing?.staffId,
    candidateName,
    candidateEmail,
    templateId: tpl.id,
    employeeId: req.body.employeeId ?? existing?.employeeId,
    designation,
    department: vars.department,
    employmentType: rawEmpType,
    joiningDate: vars.joiningDate,
    workArrangement: vars.workArrangement,
    workLocation: vars.workLocation,
    compensationAmount: rawCompNum,
    compensationCurrency: rawCurrency,
    compensationPeriod: rawPeriod as any,
    reportingManager: vars.reportingManager,
    probationMonths: Number(vars.probationMonths),
    noticeDays: Number(vars.noticeDays),
    benefitsClause: vars.benefitsClause,
    renderedContent,
    status: existing ? existing.status : 'DRAFT',
    version: nextVersion,
    versionHistory: [
      ...(existing?.versionHistory || []),
      {
        version: nextVersion,
        status: existing ? existing.status : 'DRAFT',
        editedBy: actor,
        note: req.body.changeNote || (existing ? 'Offer letter edited' : 'Draft created'),
        timestamp: now,
      },
    ],
    createdBy: existing?.createdBy || req.user?.id || 'admin',
    approvedBy: existing?.approvedBy,
    approvedAt: existing?.approvedAt,
    issuedAt: existing?.issuedAt,
    deliveryHistory: existing?.deliveryHistory || [],
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  sqliteStore.saveOfferLetter(doc);
  db.createAuditLog({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: existing ? 'OFFER_LETTER_UPDATED' : 'OFFER_LETTER_CREATED',
    details: { offerId: doc.id, candidateEmail: doc.candidateEmail, version: doc.version },
  });

  res.status(existing ? 200 : 201).json({ success: true, data: doc });
}

export async function transitionOfferLetterStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
  const offer = sqliteStore.getOfferLetterById(req.params.id);
  if (!offer) {
    res.status(404).json({ success: false, message: 'Offer letter not found.' });
    return;
  }

  const targetAction = req.params.action; // submit-review | approve | issue | revoke
  const now = new Date().toISOString();
  const actor = req.user ? `${req.user.firstName} ${req.user.lastName}` : 'HR Admin';

  if (targetAction === 'submit-review') {
    offer.status = 'HR_REVIEW';
  } else if (targetAction === 'approve') {
    offer.status = 'APPROVED';
    offer.approvedBy = actor;
    offer.approvedAt = now;
  } else if (targetAction === 'issue') {
    if (offer.status !== 'APPROVED' && offer.status !== 'ISSUED') {
      res.status(400).json({ success: false, message: 'Offer letter must be APPROVED before issuing.' });
      return;
    }
    offer.status = 'ISSUED';
    offer.issuedAt = offer.issuedAt || now;

    // Attempt real email delivery & record honest result
    const mailResult = await emailService.sendOfferLetterEmail(
      offer.candidateEmail,
      offer.candidateName,
      offer.designation,
      offer.renderedContent
    );
    offer.deliveryHistory.push({
      channel: 'EMAIL',
      recipient: offer.candidateEmail,
      status: mailResult.status,
      error: mailResult.error,
      timestamp: now,
    });
  } else if (targetAction === 'revoke') {
    offer.status = 'REVOKED';
  } else {
    res.status(400).json({ success: false, message: 'Unsupported offer transition action.' });
    return;
  }

  offer.versionHistory.push({
    version: offer.version,
    status: offer.status,
    editedBy: actor,
    note: req.body.note || `Transitioned to ${offer.status}`,
    timestamp: now,
  });
  offer.updatedAt = now;
  sqliteStore.saveOfferLetter(offer);

  db.createAuditLog({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: `HR_OFFER_${offer.status}`,
    details: { offerId: offer.id, candidateEmail: offer.candidateEmail },
  });

  res.json({ success: true, data: offer });
}

// --- Portfolio Verification Queue ---
export async function listPendingPortfolios(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const all = sqliteStore.listPortfolioItems();
  res.json({ success: true, data: all });
}

export async function verifyPortfolioItem(req: AuthenticatedRequest, res: Response): Promise<void> {
  const item = sqliteStore.getPortfolioItemById(req.params.id);
  if (!item) {
    res.status(404).json({ success: false, message: 'Portfolio item not found.' });
    return;
  }
  const decision = req.body.decision === 'VERIFIED' ? 'VERIFIED' : 'REJECTED';
  const nextCategory =
    decision === 'VERIFIED' && item.category === 'SELF_REPORTED'
      ? req.body.category || 'EXTERNAL_VERIFIED'
      : item.category;

  const updated = sqliteStore.savePortfolioItem({
    ...item,
    category: nextCategory,
    verificationStatus: decision,
    verifiedBy: req.user?.id,
    verifiedAt: new Date().toISOString(),
  });

  db.createAuditLog({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: `PORTFOLIO_${decision}`,
    details: { portfolioId: item.id, ownerId: item.ownerId },
  });

  res.json({ success: true, data: updated });
}
