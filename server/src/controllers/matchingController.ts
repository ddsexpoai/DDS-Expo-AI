import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { matchingEngine } from '../services/matching/matchingEngine';
import { sqliteStore } from '../models/sqliteStore';
import { db } from '../models/db';

export async function runMatchingForProject(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const project = db.findProjectById(req.params.projectId);
    if (!project) {
      res.status(404).json({ success: false, message: 'Project not found.' });
      return;
    }
    if (!req.user || (req.user.role !== 'ADMIN' && project.sellerId !== req.user.id)) {
      res.status(403).json({ success: false, message: 'Only the project owner or an administrator can trigger matching.' });
      return;
    }

    const channel = req.body.preferredChannel || 'AUTO';
    const result = matchingEngine.dispatchProjectMatching(project.id, channel, req.user.id);
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message || 'Matching dispatch failed.' });
  }
}

export async function getProjectMatchResults(req: AuthenticatedRequest, res: Response): Promise<void> {
  const project = db.findProjectById(req.params.projectId);
  if (!project) {
    res.status(404).json({ success: false, message: 'Project not found.' });
    return;
  }

  let records = sqliteStore.listMatchingRecords(project.id);
  if (records.length === 0) {
    records = matchingEngine.evaluateCandidatesForProject(project.id);
  }
  const assignments = sqliteStore.listAssignments({ projectId: project.id });
  const reservations = sqliteStore.listCapacityReservations(project.id);

  res.json({
    success: true,
    data: {
      records,
      assignments,
      reservations,
    },
  });
}

export async function getMyAssignments(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }

  let assignments = sqliteStore.listAssignments({ candidateUserId: req.user.id });
  if (req.user.staffId) {
    const byStaff = sqliteStore.listAssignments({ candidateId: req.user.staffId });
    const ids = new Set(assignments.map((a) => a.id));
    for (const a of byStaff) {
      if (!ids.has(a.id)) assignments.push(a);
    }
  }
  if (req.user.role === 'ADMIN' && req.query.all === 'true') {
    assignments = sqliteStore.listAssignments();
  }

  const enriched = assignments.map((a) => {
    const proj = db.findProjectById(a.projectId);
    return {
      ...a,
      projectTitle: proj?.title || 'Project',
      projectSkills: proj?.skills || [],
      projectBudgetMax: proj?.budgetMax || proj?.fixedAmount || 0,
      projectDeadline: proj?.deadline || '',
    };
  });

  res.json({ success: true, data: enriched });
}

export async function acceptAssignment(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }
  try {
    const out = matchingEngine.acceptAssignment(req.params.assignmentId, req.user);
    res.json({ success: true, message: 'Assignment accepted and project workspace activated.', data: out });
  } catch (err: any) {
    const status = err.message === 'FORBIDDEN_ASSIGNMENT_ACCESS' ? 403 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function declineAssignment(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }
  try {
    const reason = String(req.body.reason || 'Unavailable for this timeline');
    const out = matchingEngine.declineAssignment(req.params.assignmentId, req.user, reason);
    res.json({ success: true, message: 'Assignment declined and auto-reassignment executed.', data: out });
  } catch (err: any) {
    const status = err.message === 'FORBIDDEN_ASSIGNMENT_ACCESS' ? 403 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function manualOverrideAssignment(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'ADMIN') {
    res.status(403).json({ success: false, message: 'Admin privileges required.' });
    return;
  }
  try {
    const { candidateId, channel, overrideReason } = req.body;
    const out = matchingEngine.manualOverrideAssignment(
      req.params.projectId,
      candidateId,
      channel,
      String(overrideReason || ''),
      req.user
    );
    res.json({ success: true, message: 'Manual developer override recorded.', data: out });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message });
  }
}
