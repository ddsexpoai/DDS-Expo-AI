import { Response } from 'express';
import { fileStorage } from '../services/supabase/fileStorage';
import crypto from 'crypto';
import fs from 'fs';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { sqliteStore } from '../models/sqliteStore';
import { db } from '../models/db';
import { aiService } from '../services/ai/aiService';
import { AIProviderError } from '../services/ai/aiProvider';
import { matchingEngine } from '../services/matching/matchingEngine';
import {
  AudioRecordDocument,
  IntakeSessionDocument,
  ProjectBrief,
  ProtectedFileRecord,
} from '../types';
import { config } from '../config';

function resolveRetentionDays(): number {
  const brand = sqliteStore.getBrandSettings();
  return brand?.audioRetentionDays || config.audioRetentionDays || 7;
}

function canAccessSession(req: AuthenticatedRequest, session: IntakeSessionDocument): boolean {
  if (session.clientId === 'guest') return true;
  if (!req.user) return false;
  return session.clientId === req.user.id || req.user.role === 'ADMIN';
}

function handleAIControllerError(res: Response, err: any, fallback: string) {
  if (err instanceof AIProviderError) {
    res.status(err.code === 'AI_NOT_CONFIGURED' ? 503 : 502).json({
      success: false,
      code: err.code,
      message: err.message,
    });
    return;
  }
  res.status(500).json({ success: false, message: err?.message || fallback });
}

export async function listIntakeSessions(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }
  const sessions =
    req.user.role === 'ADMIN'
      ? sqliteStore.listIntakeSessions()
      : sqliteStore.listIntakeSessions(req.user.id);
  res.json({ success: true, data: sessions });
}

export async function createIntakeSession(req: AuthenticatedRequest, res: Response): Promise<void> {
  const actorId = req.user?.id || 'guest';
  const now = new Date();
  const retentionDays = resolveRetentionDays();
  const expiresAt = new Date(now.getTime() + retentionDays * 86400000).toISOString();

  const session: IntakeSessionDocument = {
    id: `intake-${crypto.randomUUID().slice(0, 10)}`,
    clientId: actorId,
    status: 'DRAFT_INTAKE',
    preferredChannel: req.body.preferredChannel || 'AUTO',
    detectedLanguage: req.body.detectedLanguage || 'English',
    consentRecorded: Boolean(req.body.consentRecorded),
    consentTimestamp: req.body.consentRecorded ? now.toISOString() : undefined,
    originalTranscript: String(req.body.originalTranscript || ''),
    cleanedTranscript: String(req.body.originalTranscript || ''),
    aiSummary: '',
    brief: null,
    briefVersion: 0,
    clarificationHistory: [],
    attachments: [],
    referenceLinks: Array.isArray(req.body.referenceLinks) ? req.body.referenceLinks : [],
    retentionExpiresAt: expiresAt,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  sqliteStore.saveIntakeSession(session);
  db.createAuditLog({
    userId: actorId,
    userEmail: req.user?.email || 'guest@ddsexpoai.ai',
    action: 'INTAKE_SESSION_CREATED',
    details: { intakeSessionId: session.id, consentRecorded: session.consentRecorded },
  });

  res.status(201).json({ success: true, data: session });
}

export async function getIntakeSession(req: AuthenticatedRequest, res: Response): Promise<void> {
  const session = sqliteStore.getIntakeSessionById(req.params.id);
  if (!session) {
    res.status(404).json({ success: false, message: 'Intake session not found.' });
    return;
  }
  if (!canAccessSession(req, session)) {
    res.status(403).json({ success: false, message: 'Access denied.' });
    return;
  }
  if (session.clientId === 'guest' && req.user) {
    session.clientId = req.user.id;
    sqliteStore.saveIntakeSession(session);
  }
  const versions = sqliteStore.listBriefVersions(session.id);
  res.json({ success: true, data: { session, versions } });
}

export async function uploadAndTranscribeAudio(req: AuthenticatedRequest, res: Response): Promise<void> {
  const session = sqliteStore.getIntakeSessionById(req.params.id);
  if (!session) {
    res.status(404).json({ success: false, message: 'Intake session not found.' });
    return;
  }
  if (!canAccessSession(req, session)) {
    res.status(403).json({ success: false, message: 'Access denied.' });
    return;
  }
  if (!req.file) {
    res.status(400).json({ success: false, message: 'Audio file is required.' });
    return;
  }

  const actorId = req.user?.id || session.clientId || 'guest';
  const consentConfirmed = req.body.consentRecorded === 'true' || req.body.consentRecorded === true || session.consentRecorded;
  if (!consentConfirmed) {
    // Delete orphan file immediately if consent was not confirmed
    try {
      fs.unlinkSync(req.file.path);
    } catch {
      // ignore
    }
    res.status(400).json({
      success: false,
      message: 'Explicit voice recording & AI processing consent is required before uploading audio.',
    });
    return;
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + resolveRetentionDays() * 86400000).toISOString();
  const fileId = `file-${crypto.randomUUID().slice(0, 12)}`;

  const protectedFile: ProtectedFileRecord = {
    id: fileId,
    ownerId: actorId,
    scope: 'INTAKE_AUDIO',
    intakeSessionId: session.id,
    originalName: req.file.originalname || 'voice-requirement.webm',
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    storageFilename: req.file.filename,
    createdAt: now.toISOString(),
  };
  // Read the audio before the file is moved to Supabase Storage.
  const uploadedAudio = fs.readFileSync(req.file.path);
  await fileStorage.store(protectedFile);

  const audioRecord: AudioRecordDocument = {
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    intakeSessionId: session.id,
    clientId: actorId,
    fileId,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    durationSeconds: req.body.durationSeconds ? Number(req.body.durationSeconds) : undefined,
    status: 'UPLOADED',
    expiresAt,
    createdAt: now.toISOString(),
  };
  sqliteStore.saveAudioRecord(audioRecord);

  session.consentRecorded = true;
  session.consentTimestamp = session.consentTimestamp || now.toISOString();
  session.status = 'TRANSCRIBING';
  session.updatedAt = now.toISOString();
  sqliteStore.saveIntakeSession(session);

  if (req.body.autoTranscribe === 'false') {
    res.json({ success: true, data: { session, audioRecord, fileUrl: `/api/files/${fileId}` } });
    return;
  }

  try {
    const buffer = uploadedAudio;
    const languageHint = typeof req.body.languageHint === 'string' ? req.body.languageHint : session.detectedLanguage;
    const tx = await aiService.transcribeIntakeAudio(buffer, req.file.mimetype, languageHint, actorId);

    audioRecord.status = 'TRANSCRIBED';
    sqliteStore.saveAudioRecord(audioRecord);

    session.originalTranscript = session.originalTranscript
      ? `${session.originalTranscript}\n\n${tx.originalTranscript}`.trim()
      : tx.originalTranscript;
    session.cleanedTranscript = session.cleanedTranscript
      ? `${session.cleanedTranscript}\n\n${tx.cleanedTranscript}`.trim()
      : tx.cleanedTranscript;
    session.detectedLanguage = tx.detectedLanguage;
    session.status = 'DRAFT_INTAKE';
    session.errorMessage = undefined;
    session.updatedAt = new Date().toISOString();
    sqliteStore.saveIntakeSession(session);

    db.createAuditLog({
      userId: actorId,
      userEmail: req.user?.email || 'guest@ddsexpoai.ai',
      action: 'INTAKE_AUDIO_TRANSCRIBED',
      details: { intakeSessionId: session.id, audioRecordId: audioRecord.id, detectedLanguage: tx.detectedLanguage },
    });

    res.json({
      success: true,
      data: {
        session,
        audioRecord,
        fileUrl: `/api/files/${fileId}`,
      },
    });
  } catch (err: any) {
    session.status = 'DRAFT_INTAKE';
    session.errorMessage = err?.message || 'Transcription failed';
    session.updatedAt = new Date().toISOString();
    sqliteStore.saveIntakeSession(session);
    handleAIControllerError(res, err, 'Voice transcription failed');
  }
}

export async function updateTranscript(req: AuthenticatedRequest, res: Response): Promise<void> {
  const session = sqliteStore.getIntakeSessionById(req.params.id);
  if (!session) {
    res.status(404).json({ success: false, message: 'Intake session not found.' });
    return;
  }
  if (!canAccessSession(req, session)) {
    res.status(403).json({ success: false, message: 'Access denied.' });
    return;
  }

  const { customerEditedTranscript, referenceLinks, preferredChannel } = req.body;
  if (typeof customerEditedTranscript === 'string') {
    session.customerEditedTranscript = customerEditedTranscript;
    if (!session.originalTranscript) {
      session.originalTranscript = customerEditedTranscript;
      session.cleanedTranscript = customerEditedTranscript;
    }
  }
  if (Array.isArray(referenceLinks)) {
    session.referenceLinks = referenceLinks.map(String).filter(Boolean);
  }
  if (preferredChannel) {
    session.preferredChannel = preferredChannel;
  }
  session.updatedAt = new Date().toISOString();
  sqliteStore.saveIntakeSession(session);

  res.json({ success: true, data: session });
}

export async function uploadIntakeAttachment(req: AuthenticatedRequest, res: Response): Promise<void> {
  const session = sqliteStore.getIntakeSessionById(req.params.id);
  if (!session) {
    res.status(404).json({ success: false, message: 'Intake session not found.' });
    return;
  }
  if (!canAccessSession(req, session)) {
    res.status(403).json({ success: false, message: 'Access denied.' });
    return;
  }
  if (!req.file) {
    res.status(400).json({ success: false, message: 'Attachment file is required.' });
    return;
  }

  const actorId = req.user?.id || session.clientId || 'guest';
  const fileId = `file-${crypto.randomUUID().slice(0, 12)}`;
  await fileStorage.store({
    id: fileId,
    ownerId: actorId,
    scope: 'INTAKE_ATTACHMENT',
    intakeSessionId: session.id,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    storageFilename: req.file.filename,
    createdAt: new Date().toISOString(),
  });

  session.attachments.push({
    fileId,
    name: req.file.originalname,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
  });
  session.updatedAt = new Date().toISOString();
  sqliteStore.saveIntakeSession(session);

  res.status(201).json({ success: true, data: { session, fileId, url: `/api/files/${fileId}` } });
}

export async function generateIntakeBrief(req: AuthenticatedRequest, res: Response): Promise<void> {
  const session = sqliteStore.getIntakeSessionById(req.params.id);
  if (!session) {
    res.status(404).json({ success: false, message: 'Intake session not found.' });
    return;
  }
  if (!canAccessSession(req, session)) {
    res.status(403).json({ success: false, message: 'Access denied.' });
    return;
  }

  const actorId = req.user?.id || session.clientId || 'guest';
  const textInput = (
    req.body.transcript ||
    session.customerEditedTranscript ||
    session.cleanedTranscript ||
    session.originalTranscript ||
    ''
  ).trim();

  if (textInput.length < 15) {
    res.status(400).json({
      success: false,
      message: 'Please record your voice or enter at least a few sentences describing your project.',
    });
    return;
  }

  const refContext = [
    ...(session.referenceLinks || []).map((l) => `Reference link: ${l}`),
    ...(session.attachments || []).map((a) => `Uploaded file: ${a.name} (${a.mimeType})`),
  ].join('\n');

  try {
    const out = await aiService.generateProjectBriefFromIntake(textInput, refContext, actorId);
    const nextVersion = (session.briefVersion || 0) + 1;

    session.brief = out.brief;
    session.aiSummary = out.aiSummary;
    session.briefVersion = nextVersion;
    session.status = out.nextQuestion ? 'NEEDS_CLARIFICATION' : 'AWAITING_CLIENT_CONFIRMATION';
    session.errorMessage = undefined;

    if (out.nextQuestion) {
      session.clarificationHistory.push({
        id: `clar-${crypto.randomUUID().slice(0, 8)}`,
        role: 'assistant',
        message: out.nextQuestion,
        fieldTargeted: out.fieldTargeted || undefined,
        timestamp: new Date().toISOString(),
      });
    }

    session.updatedAt = new Date().toISOString();
    sqliteStore.saveIntakeSession(session);
    sqliteStore.saveBriefVersion({
      id: `bv-${crypto.randomUUID().slice(0, 8)}`,
      intakeSessionId: session.id,
      version: nextVersion,
      brief: out.brief,
      aiSummary: out.aiSummary,
      editedBy: 'DDS Expo AI',
      changeSummary: 'Initial AI Project Brief generated from customer requirements',
      createdAt: new Date().toISOString(),
    });

    db.createAuditLog({
      userId: actorId,
      userEmail: req.user?.email || 'guest@ddsexpoai.ai',
      action: 'INTAKE_BRIEF_GENERATED',
      details: { intakeSessionId: session.id, version: nextVersion },
    });

    res.json({ success: true, data: session });
  } catch (err: any) {
    handleAIControllerError(res, err, 'Failed to generate structured project brief');
  }
}

export async function clarifyIntakeBrief(req: AuthenticatedRequest, res: Response): Promise<void> {
  const session = sqliteStore.getIntakeSessionById(req.params.id);
  if (!session) {
    res.status(404).json({ success: false, message: 'Intake session not found.' });
    return;
  }
  if (!canAccessSession(req, session)) {
    res.status(403).json({ success: false, message: 'Access denied.' });
    return;
  }
  if (!session.brief) {
    res.status(400).json({ success: false, message: 'Generate initial project brief first.' });
    return;
  }

  const actorId = req.user?.id || session.clientId || 'guest';
  const answer = String(req.body.answer || '').trim();
  if (!answer) {
    res.status(400).json({ success: false, message: 'Please provide an answer to clarify the requirement.' });
    return;
  }

  session.clarificationHistory.push({
    id: `clar-${crypto.randomUUID().slice(0, 8)}`,
    role: 'client',
    message: answer,
    timestamp: new Date().toISOString(),
  });

  const baseTranscript = session.customerEditedTranscript || session.cleanedTranscript || session.originalTranscript;

  try {
    const out = await aiService.clarifyIntakeBrief(
      session.brief,
      baseTranscript,
      session.clarificationHistory,
      answer,
      actorId
    );

    const nextVersion = session.briefVersion + 1;
    session.brief = out.brief;
    session.aiSummary = out.aiSummary;
    session.briefVersion = nextVersion;
    session.status = out.readyForConfirmation || !out.nextQuestion ? 'AWAITING_CLIENT_CONFIRMATION' : 'NEEDS_CLARIFICATION';

    if (out.nextQuestion && !out.readyForConfirmation) {
      session.clarificationHistory.push({
        id: `clar-${crypto.randomUUID().slice(0, 8)}`,
        role: 'assistant',
        message: out.nextQuestion,
        fieldTargeted: out.fieldTargeted || undefined,
        timestamp: new Date().toISOString(),
      });
    }

    session.updatedAt = new Date().toISOString();
    sqliteStore.saveIntakeSession(session);
    sqliteStore.saveBriefVersion({
      id: `bv-${crypto.randomUUID().slice(0, 8)}`,
      intakeSessionId: session.id,
      version: nextVersion,
      brief: out.brief,
      aiSummary: out.aiSummary,
      editedBy: req.user ? `${req.user.firstName} ${req.user.lastName} + DDS Expo AI` : 'Visitor + DDS Expo AI',
      changeSummary: `Clarification update: "${answer.slice(0, 80)}"`,
      createdAt: new Date().toISOString(),
    });

    res.json({ success: true, data: session });
  } catch (err: any) {
    handleAIControllerError(res, err, 'Failed to process clarification');
  }
}

export async function updateIntakeBriefManually(req: AuthenticatedRequest, res: Response): Promise<void> {
  const session = sqliteStore.getIntakeSessionById(req.params.id);
  if (!session) {
    res.status(404).json({ success: false, message: 'Intake session not found.' });
    return;
  }
  if (!req.user || !canAccessSession(req, session)) {
    res.status(403).json({ success: false, message: 'Access denied.' });
    return;
  }
  if (session.clientId === 'guest') {
    session.clientId = req.user.id;
  }

  const incomingBrief = req.body.brief as Partial<ProjectBrief> | undefined;
  if (!incomingBrief || typeof incomingBrief !== 'object') {
    res.status(400).json({ success: false, message: 'Brief object is required.' });
    return;
  }

  const emptyBrief: ProjectBrief = session.brief || {
    projectTitle: 'Untitled Project',
    projectCategory: 'Web & Software Development',
    projectType: 'Web Application',
    businessObjective: '',
    problemBeingSolved: '',
    targetAudience: '',
    desiredPlatform: null,
    functionalRequirements: [],
    technicalRequirements: [],
    mainFeatures: [],
    optionalFeatures: [],
    uiUxExpectations: null,
    thirdPartyIntegrations: [],
    requiredDeliverables: [],
    requiredTechnicalSkills: [],
    preferredTechnologies: [],
    budgetMin: null,
    budgetMax: null,
    currency: 'INR',
    expectedDeadline: null,
    estimatedDuration: null,
    projectUrgency: null,
    maintenanceRequirements: null,
    dependencies: [],
    referenceLinks: session.referenceLinks || [],
    acceptanceCriteria: [],
    successCriteria: [],
    risksAndConstraints: [],
    unansweredQuestions: [],
    confidenceByField: {},
    assumptionsRequiringConfirmation: [],
  };

  const merged: ProjectBrief = { ...emptyBrief, ...incomingBrief };
  const nextVersion = (session.briefVersion || 0) + 1;

  session.brief = merged;
  if (typeof req.body.aiSummary === 'string') {
    session.aiSummary = req.body.aiSummary;
  }
  session.briefVersion = nextVersion;
  session.status = 'AWAITING_CLIENT_CONFIRMATION';
  session.updatedAt = new Date().toISOString();
  sqliteStore.saveIntakeSession(session);

  sqliteStore.saveBriefVersion({
    id: `bv-${crypto.randomUUID().slice(0, 8)}`,
    intakeSessionId: session.id,
    version: nextVersion,
    brief: merged,
    aiSummary: session.aiSummary,
    editedBy: `${req.user.firstName} ${req.user.lastName}`,
    changeSummary: req.body.changeSummary || 'Manual customer brief edit',
    createdAt: new Date().toISOString(),
  });

  db.createAuditLog({
    userId: req.user.id,
    userEmail: req.user.email,
    action: 'INTAKE_BRIEF_EDITED',
    details: { intakeSessionId: session.id, version: nextVersion },
  });

  res.json({ success: true, data: session });
}

export async function confirmIntakeAndCreateProject(req: AuthenticatedRequest, res: Response): Promise<void> {
  const session = sqliteStore.getIntakeSessionById(req.params.id);
  if (!session) {
    res.status(404).json({ success: false, message: 'Intake session not found.' });
    return;
  }
  if (!req.user || !canAccessSession(req, session)) {
    res.status(403).json({ success: false, message: 'Access denied.' });
    return;
  }
  if (session.clientId === 'guest') {
    session.clientId = req.user.id;
  }
  if (!session.brief || !session.brief.projectTitle) {
    res.status(400).json({ success: false, message: 'Project brief must be reviewed before confirmation.' });
    return;
  }

  if (session.createdProjectId) {
    const existingProject = db.findProjectById(session.createdProjectId);
    if (existingProject) {
      res.json({ success: true, data: { session, project: existingProject } });
      return;
    }
  }

  const clientUser = db.findUserById(session.clientId) || req.user;
  const sellerProfile = db.findSellerProfileByUserId(clientUser.id);
  const brief = session.brief;

  const categories = db.listCategories();
  const matchedCat =
    categories.find((c) => c.name.toLowerCase().includes((brief.projectCategory || '').toLowerCase())) ||
    categories[0];

  const descriptionMarkdown = [
    `### Business Objective\n${brief.businessObjective || session.aiSummary}`,
    brief.problemBeingSolved ? `### Problem Statement\n${brief.problemBeingSolved}` : '',
    brief.mainFeatures?.length ? `### Main Features\n${brief.mainFeatures.map((f) => `- ${f}`).join('\n')}` : '',
    brief.functionalRequirements?.length
      ? `### Functional Requirements\n${brief.functionalRequirements.map((f) => `- ${f}`).join('\n')}`
      : '',
    brief.requiredDeliverables?.length
      ? `### Deliverables\n${brief.requiredDeliverables.map((d) => `- ${d}`).join('\n')}`
      : '',
    brief.acceptanceCriteria?.length
      ? `### Acceptance Criteria\n${brief.acceptanceCriteria.map((a) => `- ${a}`).join('\n')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const skills = Array.from(
    new Set([...(brief.requiredTechnicalSkills || []), ...(brief.preferredTechnologies || [])])
  );

  const project = db.createProject({
    sellerId: clientUser.id,
    sellerName: `${clientUser.firstName} ${clientUser.lastName}`,
    sellerCompany: sellerProfile?.businessName || sellerProfile?.companyName || 'DDS Expo Client',
    sellerLocation: sellerProfile?.location || '',
    title: brief.projectTitle,
    description: descriptionMarkdown,
    categoryId: matchedCat?.id || 'cat-1',
    categoryName: matchedCat?.name || brief.projectCategory || 'Web & Software Development',
    subcategoryName: brief.projectType || 'Custom Software',
    skills: skills.length ? skills : ['React', 'TypeScript'],
    budgetType: 'fixed',
    budgetMin: brief.budgetMin || 0,
    budgetMax: brief.budgetMax || brief.budgetMin || 0,
    fixedAmount: brief.budgetMax || brief.budgetMin || 0,
    experienceLevel: 'Intermediate',
    scope: (brief.mainFeatures?.length || 0) > 6 ? 'Large' : (brief.mainFeatures?.length || 0) > 3 ? 'Medium' : 'Small',
    deadline: brief.expectedDeadline || new Date(Date.now() + 21 * 86400000).toISOString().split('T')[0],
    duration: brief.estimatedDuration || 'Flexible',
    deliverables: brief.requiredDeliverables || [],
    attachments: session.attachments.map((a) => `/api/files/${a.fileId}`),
    status: 'CLIENT_CONFIRMED',
    isRemote: true,
  });

  // Update intake attachment protected files with the created projectId
  for (const att of session.attachments) {
    const f = sqliteStore.getProtectedFileById(att.fileId);
    if (f) {
      sqliteStore.saveProtectedFile({ ...f, projectId: project.id });
    }
  }

  session.status = 'CLIENT_CONFIRMED';
  session.createdProjectId = project.id;
  session.updatedAt = new Date().toISOString();
  sqliteStore.saveIntakeSession(session);

  db.createAuditLog({
    userId: req.user.id,
    userEmail: req.user.email,
    action: 'PROJECT_CONFIRMED_FROM_INTAKE',
    details: { intakeSessionId: session.id, projectId: project.id, briefVersion: session.briefVersion },
  });

  // Automatically trigger intelligent dual-channel matching
  const matching = matchingEngine.dispatchProjectMatching(project.id, session.preferredChannel || 'AUTO', req.user.id);
  const refreshedProject = db.findProjectById(project.id) || project;

  res.status(201).json({
    success: true,
    message: 'Project brief confirmed and matching initiated.',
    data: {
      session,
      project: refreshedProject,
      matching,
    },
  });
}
