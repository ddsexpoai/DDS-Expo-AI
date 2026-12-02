import { Request, Response } from 'express';
import crypto from 'crypto';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { db } from '../models/db';
import { sqliteStore } from '../models/sqliteStore';
import { DeliverableRecord, PortfolioItemRecord, TimeLogRecord } from '../types';

function canAccessProjectWorkspace(req: AuthenticatedRequest, projectId: string): boolean {
  const user = req.user;
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  const project = db.findProjectById(projectId);
  if (!project) return false;
  if (project.sellerId === user.id) return true;
  const contracts = db.listContracts({ projectId });
  if (contracts.some((c) => c.freelancerUserId === user.id || c.sellerId === user.id)) return true;
  const assignments = sqliteStore.listAssignments({ projectId });
  if (
    assignments.some(
      (a) =>
        (a.candidateUserId === user.id || (user.staffId && a.candidateId === user.staffId)) &&
        (a.status === 'ACCEPTED' || a.status === 'PENDING')
    )
  ) {
    return true;
  }
  return false;
}

export async function getPublicMarketplaceStats(_req: Request, res: Response): Promise<void> {
  const allProjects = db.listProjects({ status: 'ALL' });
  const activeProjects = allProjects.filter((p) =>
    ['ACTIVE', 'IN_PROGRESS', 'PUBLISHED', 'ASSIGNMENT_PENDING'].includes(p.status)
  ).length;
  const completedContracts = db.listContracts({ status: 'COMPLETED' }).length;
  const freelancers = db.listUsers('FREELANCER').filter((u) => u.isActive && !u.isSuspended);
  const internalStaff = sqliteStore.listInternalStaff().filter((s) => s.employmentStatus === 'ACTIVE');
  const categories = db.listCategories();

  const brand = sqliteStore.getBrandSettings();

  res.json({
    success: true,
    data: {
      totalProjects: allProjects.length,
      activeProjects,
      completedContracts,
      availableDevelopers: freelancers.length + internalStaff.length,
      internalStaffCount: internalStaff.length,
      freelancersCount: freelancers.length,
      categoriesCount: categories.length,
      platformName: brand?.platformName || 'DDS Expo AI',
    },
  });
}

export async function getProjectWorkspace(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { projectId } = req.params;
  const project = db.findProjectById(projectId);
  if (!project) {
    res.status(404).json({ success: false, message: 'Project not found.' });
    return;
  }
  if (!canAccessProjectWorkspace(req, projectId)) {
    res.status(403).json({ success: false, message: 'Access denied to project workspace.' });
    return;
  }

  const contracts = db.listContracts({ projectId });
  const contract = contracts[0] || null;
  const milestones = contract ? db.listMilestones(contract.id, projectId) : db.listMilestones(undefined, projectId);
  const tasks = db.listProjectTasks(projectId, contract?.id);
  const completedTasks = tasks.filter((t) => t.status === 'COMPLETED').length;
  const progressPercent = tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0;

  const deliverables = sqliteStore.listDeliverables(projectId);
  const timeLogs = sqliteStore.listTimeLogs(projectId);
  const totalLoggedHours = Number(timeLogs.reduce((acc, l) => acc + (l.hours || 0), 0).toFixed(2));
  const activities = db.listProjectActivities(projectId, contract?.id, 50);
  const files = db.listProjectFiles(projectId);
  const assignments = sqliteStore.listAssignments({ projectId });
  const matchingRecords = sqliteStore.listMatchingRecords(projectId);
  const intakeSession =
    sqliteStore.listIntakeSessions().find((s) => s.createdProjectId === projectId) || null;

  res.json({
    success: true,
    data: {
      project,
      contract,
      milestones,
      tasks,
      progressPercent,
      deliverables,
      timeLogs,
      totalLoggedHours,
      activities,
      files,
      assignments,
      matchingRecords,
      intakeSession,
    },
  });
}

export async function createWorkspaceTask(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { projectId } = req.params;
  if (!req.user || !canAccessProjectWorkspace(req, projectId)) {
    res.status(403).json({ success: false, message: 'Access denied.' });
    return;
  }
  const contracts = db.listContracts({ projectId });
  const contractId = req.body.contractId || contracts[0]?.id || 'workspace';
  const task = db.createProjectTask({
    projectId,
    contractId,
    title: String(req.body.title || '').trim(),
    description: String(req.body.description || ''),
    status: req.body.status || 'TODO',
    priority: req.body.priority || 'MEDIUM',
    dueDate: req.body.dueDate || undefined,
    milestoneId: req.body.milestoneId || undefined,
    assigneeId: req.body.assigneeId || undefined,
    assigneeName: req.body.assigneeName || undefined,
    createdBy: req.user.id,
  });

  res.status(201).json({ success: true, data: task });
}

export async function updateWorkspaceTask(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }
  const actorName = `${req.user.firstName} ${req.user.lastName}`;
  const updated = db.updateProjectTask(req.params.taskId, req.body, actorName);
  if (!updated) {
    res.status(404).json({ success: false, message: 'Task not found.' });
    return;
  }
  res.json({ success: true, data: updated });
}

export async function deleteWorkspaceTask(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }
  const ok = db.deleteProjectTask(req.params.taskId);
  res.json({ success: ok });
}

export async function submitDeliverable(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { projectId } = req.params;
  if (!req.user || !canAccessProjectWorkspace(req, projectId)) {
    res.status(403).json({ success: false, message: 'Access denied.' });
    return;
  }
  const project = db.findProjectById(projectId);
  if (!project) {
    res.status(404).json({ success: false, message: 'Project not found.' });
    return;
  }

  const title = String(req.body.title || '').trim();
  const description = String(req.body.description || '').trim();
  if (!title) {
    res.status(400).json({ success: false, message: 'Deliverable title is required.' });
    return;
  }

  const record: DeliverableRecord = {
    id: `del-${crypto.randomUUID().slice(0, 8)}`,
    projectId,
    milestoneId: req.body.milestoneId || undefined,
    submittedBy: req.user.id,
    submittedByName: `${req.user.firstName} ${req.user.lastName}`,
    title,
    description,
    links: Array.isArray(req.body.links) ? req.body.links.map(String).filter(Boolean) : [],
    fileIds: Array.isArray(req.body.fileIds) ? req.body.fileIds.map(String).filter(Boolean) : [],
    status: 'SUBMITTED',
    createdAt: new Date().toISOString(),
  };
  sqliteStore.saveDeliverable(record);

  const contract = db.listContracts({ projectId })[0];
  db.logProjectActivity({
    projectId,
    contractId: contract?.id || 'workspace',
    actorId: req.user.id,
    actorName: record.submittedByName,
    actorRole: req.user.role,
    action: 'DELIVERY_SUBMITTED',
    details: `Submitted deliverable: ${record.title}`,
  });

  db.createNotification({
    userId: project.sellerId,
    type: 'DELIVERY_SUBMITTED',
    title: `Deliverable Submitted: ${record.title}`,
    message: `${record.submittedByName} submitted deliverables for "${project.title}".`,
    entityType: 'project',
    entityId: projectId,
    link: `/projects/${projectId}/workspace`,
  });

  db.createAuditLog({
    userId: req.user.id,
    userEmail: req.user.email,
    action: 'DELIVERABLE_SUBMITTED',
    details: { projectId, deliverableId: record.id, title: record.title },
  });

  res.status(201).json({ success: true, data: record });
}

export async function reviewDeliverable(req: AuthenticatedRequest, res: Response): Promise<void> {
  const deliverable = sqliteStore.getDeliverableById(req.params.id);
  if (!deliverable) {
    res.status(404).json({ success: false, message: 'Deliverable not found.' });
    return;
  }
  const project = db.findProjectById(deliverable.projectId);
  if (!req.user || !project || (project.sellerId !== req.user.id && req.user.role !== 'ADMIN')) {
    res.status(403).json({ success: false, message: 'Only the client or admin can review deliverables.' });
    return;
  }

  const nextStatus = req.body.status === 'ACCEPTED' ? 'ACCEPTED' : 'REVISION_REQUESTED';
  const updated: DeliverableRecord = {
    ...deliverable,
    status: nextStatus,
    revisionNotes: req.body.revisionNotes || undefined,
    reviewedBy: req.user.id,
    reviewedAt: new Date().toISOString(),
  };
  sqliteStore.saveDeliverable(updated);

  if (nextStatus === 'ACCEPTED') {
    db.updateProject(project.id, { status: 'IN_PROGRESS' });
  }

  db.createNotification({
    userId: deliverable.submittedBy,
    type: nextStatus === 'ACCEPTED' ? 'DELIVERY_APPROVED' : 'REVISION_REQUESTED',
    title:
      nextStatus === 'ACCEPTED'
        ? `Deliverable Approved: ${deliverable.title}`
        : `Revision Requested: ${deliverable.title}`,
    message:
      nextStatus === 'ACCEPTED'
        ? `Your deliverable for "${project.title}" was accepted.`
        : `Client requested changes: ${updated.revisionNotes || 'See workspace notes.'}`,
    entityType: 'project',
    entityId: project.id,
    link: `/projects/${project.id}/workspace`,
  });

  db.createAuditLog({
    userId: req.user.id,
    userEmail: req.user.email,
    action: nextStatus === 'ACCEPTED' ? 'DELIVERABLE_ACCEPTED' : 'DELIVERABLE_REVISION_REQUESTED',
    details: { projectId: project.id, deliverableId: deliverable.id },
  });

  res.json({ success: true, data: updated });
}

export async function logProjectTime(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { projectId } = req.params;
  if (!req.user || !canAccessProjectWorkspace(req, projectId)) {
    res.status(403).json({ success: false, message: 'Access denied.' });
    return;
  }
  const hours = Number(req.body.hours);
  if (!Number.isFinite(hours) || hours <= 0 || hours > 24) {
    res.status(400).json({ success: false, message: 'Hours must be between 0.1 and 24.' });
    return;
  }

  const entry: TimeLogRecord = {
    id: `tlog-${crypto.randomUUID().slice(0, 8)}`,
    projectId,
    taskId: req.body.taskId || undefined,
    developerId: req.user.id,
    developerName: `${req.user.firstName} ${req.user.lastName}`,
    hours,
    description: String(req.body.description || '').trim() || 'Development work',
    loggedDate: req.body.loggedDate || new Date().toISOString().split('T')[0],
    createdAt: new Date().toISOString(),
  };
  sqliteStore.saveTimeLog(entry);

  db.createAuditLog({
    userId: req.user.id,
    userEmail: req.user.email,
    action: 'PROJECT_TIME_LOGGED',
    details: { projectId, hours, timeLogId: entry.id },
  });

  res.status(201).json({ success: true, data: entry });
}

export async function listPortfolioItems(req: AuthenticatedRequest, res: Response): Promise<void> {
  const ownerId = (req.query.ownerId as string) || req.user?.id;
  if (!ownerId) {
    res.status(400).json({ success: false, message: 'ownerId query parameter is required.' });
    return;
  }
  const items = sqliteStore.listPortfolioItems(ownerId);
  res.json({ success: true, data: items });
}

export async function createPortfolioItem(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }
  const ownerType = req.user.role === 'STAFF' ? 'INTERNAL_STAFF' : 'FREELANCER';
  const ownerId = req.user.role === 'STAFF' && req.user.staffId ? req.user.staffId : req.user.id;
  const requestedCategory = req.body.category === 'EXTERNAL_VERIFIED' ? 'EXTERNAL_VERIFIED' : 'SELF_REPORTED';

  const item: PortfolioItemRecord = {
    id: `pf-${crypto.randomUUID().slice(0, 8)}`,
    ownerId,
    ownerType,
    category: requestedCategory,
    title: String(req.body.title || '').trim(),
    description: String(req.body.description || '').trim(),
    rolePerformed: String(req.body.rolePerformed || 'Developer').trim(),
    technologies: Array.isArray(req.body.technologies) ? req.body.technologies : [],
    startDate: req.body.startDate || undefined,
    completionDate: req.body.completionDate || undefined,
    screenshots: Array.isArray(req.body.screenshots) ? req.body.screenshots : [],
    githubUrl: req.body.githubUrl || undefined,
    driveUrl: req.body.driveUrl || undefined,
    liveUrl: req.body.liveUrl || undefined,
    deliverables: Array.isArray(req.body.deliverables) ? req.body.deliverables : [],
    verificationStatus: 'PENDING',
    clientApproved: false,
    createdAt: new Date().toISOString(),
  };

  if (!item.title || !item.description) {
    res.status(400).json({ success: false, message: 'Portfolio title and description are required.' });
    return;
  }

  sqliteStore.savePortfolioItem(item);
  db.createAuditLog({
    userId: req.user.id,
    userEmail: req.user.email,
    action: 'PORTFOLIO_ITEM_SUBMITTED',
    details: { portfolioId: item.id, category: item.category },
  });

  res.status(201).json({ success: true, data: item });
}

export async function deletePortfolioItem(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }
  const item = sqliteStore.getPortfolioItemById(req.params.id);
  if (!item) {
    res.status(404).json({ success: false, message: 'Portfolio item not found.' });
    return;
  }
  const isOwner = item.ownerId === req.user.id || (req.user.staffId && item.ownerId === req.user.staffId);
  if (!isOwner && req.user.role !== 'ADMIN') {
    res.status(403).json({ success: false, message: 'Access denied.' });
    return;
  }
  sqliteStore.deletePortfolioItem(item.id);
  res.json({ success: true });
}

export async function getStaffSelfPortal(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }
  const staff =
    (req.user.staffId ? sqliteStore.getInternalStaffById(req.user.staffId) : null) ||
    sqliteStore.getInternalStaffByUserId(req.user.id) ||
    sqliteStore.listInternalStaff().find((s) => s.email.toLowerCase() === req.user!.email.toLowerCase()) ||
    null;

  if (!staff) {
    res.status(404).json({ success: false, message: 'Internal staff profile not linked to this account.' });
    return;
  }

  const assignments = sqliteStore.listAssignments({ candidateId: staff.id }).map((a) => {
    const proj = db.findProjectById(a.projectId);
    return {
      ...a,
      projectTitle: proj?.title || 'Project',
      projectSkills: proj?.skills || [],
      projectDeadline: proj?.deadline || '',
    };
  });
  const idCard = sqliteStore.getActiveIDCardForStaff(staff.id);
  const portfolio = sqliteStore.listPortfolioItems(staff.id);
  const timeLogs = sqliteStore.listTimeLogs(undefined, req.user.id);
  const contracts = db.listContracts({ freelancerUserId: req.user.id });
  const offers = sqliteStore
    .listOfferLetters()
    .filter((o) => o.staffId === staff.id || o.candidateEmail.toLowerCase() === req.user!.email.toLowerCase());

  res.json({
    success: true,
    data: {
      staff,
      assignments,
      idCard,
      portfolio,
      timeLogs,
      contracts,
      offers,
    },
  });
}

export async function updateStaffSelfAvailability(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }
  const staff =
    (req.user.staffId ? sqliteStore.getInternalStaffById(req.user.staffId) : null) ||
    sqliteStore.getInternalStaffByUserId(req.user.id);
  if (!staff) {
    res.status(404).json({ success: false, message: 'Internal staff profile not found.' });
    return;
  }

  const updated = sqliteStore.saveInternalStaff({
    ...staff,
    workingHours: req.body.workingHours ?? staff.workingHours,
    weeklyAvailableHours:
      req.body.weeklyAvailableHours !== undefined
        ? Number(req.body.weeklyAvailableHours)
        : staff.weeklyAvailableHours,
    leaveSchedule: Array.isArray(req.body.leaveSchedule) ? req.body.leaveSchedule : staff.leaveSchedule,
    portfolioSummary:
      typeof req.body.portfolioSummary === 'string' ? req.body.portfolioSummary : staff.portfolioSummary,
    updatedAt: new Date().toISOString(),
  });

  db.createAuditLog({
    userId: req.user.id,
    userEmail: req.user.email,
    action: 'STAFF_UPDATED_AVAILABILITY',
    details: { staffId: staff.id, weeklyAvailableHours: updated.weeklyAvailableHours },
  });

  res.json({ success: true, data: updated });
}

export async function respondToOfferLetter(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }
  const offer = sqliteStore.getOfferLetterById(req.params.id);
  if (!offer) {
    res.status(404).json({ success: false, message: 'Offer letter not found.' });
    return;
  }
  const isRecipient =
    offer.candidateEmail.toLowerCase() === req.user.email.toLowerCase() ||
    (req.user.staffId && offer.staffId === req.user.staffId) ||
    req.user.role === 'ADMIN';
  if (!isRecipient) {
    res.status(403).json({ success: false, message: 'You are not authorized to respond to this offer letter.' });
    return;
  }
  if (offer.status !== 'ISSUED') {
    res.status(400).json({ success: false, message: `Offer letter in status ${offer.status} cannot be responded to.` });
    return;
  }

  const decision = req.body.decision === 'ACCEPTED' ? 'ACCEPTED' : 'DECLINED';
  const note = String(req.body.note || '').trim();
  const now = new Date().toISOString();

  offer.status = decision;
  offer.respondedAt = now;
  offer.responseNote = note;
  offer.versionHistory.push({
    version: offer.version,
    status: decision,
    editedBy: `${req.user.firstName} ${req.user.lastName}`,
    note: `Candidate ${decision.toLowerCase()} offer${note ? `: ${note}` : ''}`,
    timestamp: now,
  });
  offer.updatedAt = now;
  sqliteStore.saveOfferLetter(offer);

  db.createAuditLog({
    userId: req.user.id,
    userEmail: req.user.email,
    action: `OFFER_LETTER_${decision}`,
    details: { offerId: offer.id, candidateEmail: offer.candidateEmail },
  });

  res.json({ success: true, data: offer });
}
