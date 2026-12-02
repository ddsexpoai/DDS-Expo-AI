import { Response } from 'express';
import { config, getIntegrationConfigReport } from '../config';
import { automationService } from '../services/automation/automationService';
import { db } from '../models/db';
import { sqliteStore } from '../models/sqliteStore';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { AdminPermission, UserRole } from '../types';

export async function getAdminOverview(req: AuthenticatedRequest, res: Response): Promise<void> {
  const allUsers = db.listUsers();
  const freelancers = allUsers.filter((u) => u.role === 'FREELANCER');
  const sellers = allUsers.filter((u) => u.role === 'SELLER');
  const staffUsers = allUsers.filter((u) => u.role === 'STAFF');
  const admins = allUsers.filter((u) => u.role === 'ADMIN');
  const suspended = allUsers.filter((u) => u.isSuspended);
  const internalStaff = sqliteStore.listInternalStaff();
  const projects = db.listProjects({ status: 'ALL' });
  const intakeSessions = sqliteStore.listIntakeSessions();
  const assignments = sqliteStore.listAssignments();
  const idCards = sqliteStore.listIDCards();
  const offerLetters = sqliteStore.listOfferLetters();
  const contracts = db.listContracts();
  const invoices = db.listInvoices();
  const payments = db.listPayments();
  const disputes = db.listDisputes();
  const supportTickets = db.listSupportTickets();

  const auditLogs = db.listAuditLogs(25);

  res.json({
    success: true,
    data: {
      stats: {
        totalUsers: allUsers.length,
        totalFreelancers: freelancers.length,
        totalSellers: sellers.length,
        totalStaffUsers: staffUsers.length,
        totalInternalStaff: internalStaff.length,
        totalAdmins: admins.length,
        totalSuspended: suspended.length,
        totalProjects: projects.length,
        totalIntakeSessions: intakeSessions.length,
        pendingAssignments: assignments.filter((a) => a.status === 'PENDING').length,
        activeIdCards: idCards.filter((c) => c.status === 'ACTIVE').length,
        issuedOfferLetters: offerLetters.filter((o) => o.status === 'ISSUED' || o.status === 'ACCEPTED').length,
      },
      finance: {
        paymentProvider: config.paymentProvider,
        contracts,
        invoices,
        payments,
      },
      disputes,
      supportTickets,
      recentLogs: auditLogs,
    },
  });
}

export async function listAdminUsers(req: AuthenticatedRequest, res: Response): Promise<void> {
  const role = req.query.role as UserRole | undefined;
  const users = db.listUsers(role);

  const sanitized = users.map((u) => {
    const { passwordHash: _ph, ...rest } = u;
    let profile: any = null;
    if (u.role === 'FREELANCER') {
      profile = db.findFreelancerProfileByUserId(u.id);
    } else if (u.role === 'SELLER') {
      profile = db.findSellerProfileByUserId(u.id);
    } else if (u.role === 'STAFF') {
      profile = (u.staffId ? sqliteStore.getInternalStaffById(u.staffId) : null) || sqliteStore.getInternalStaffByUserId(u.id);
    }
    return {
      ...rest,
      profile,
    };
  });

  res.json({
    success: true,
    data: sanitized,
  });
}

export async function updateUserPermissions(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { userId } = req.params;
  const user = db.findUserById(userId);
  if (!user) {
    res.status(404).json({ success: false, message: 'User not found.' });
    return;
  }

  const nextPerms = Array.isArray(req.body.adminPermissions)
    ? (req.body.adminPermissions as AdminPermission[])
    : user.adminPermissions;
  const nextRole = req.body.role as UserRole | undefined;

  const updated = db.updateUser(userId, {
    ...(nextRole ? { role: nextRole } : {}),
    adminPermissions: nextPerms,
  });

  db.createAuditLog({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'ADMIN_UPDATED_USER_PERMISSIONS',
    details: { targetUserId: userId, role: updated.role, adminPermissions: updated.adminPermissions },
  });

  const { passwordHash: _ph, ...safe } = updated;
  res.json({ success: true, data: safe });
}

export async function toggleUserSuspension(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { userId } = req.params;
  const user = db.findUserById(userId);

  if (!user) {
    res.status(404).json({ success: false, message: 'User not found' });
    return;
  }

  if (user.role === 'ADMIN') {
    res.status(400).json({ success: false, message: 'Cannot suspend an administrator account.' });
    return;
  }

  const nextSuspended = !user.isSuspended;
  const updated = db.updateUser(userId, { isSuspended: nextSuspended });

  if (nextSuspended) {
    db.removeUserSessions(userId);
  }

  db.createAuditLog({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: nextSuspended ? 'ADMIN_SUSPENDED_USER' : 'ADMIN_UNSUSPENDED_USER',
    details: { targetUserId: userId, targetEmail: user.email },
  });

  res.json({
    success: true,
    message: `User ${user.email} has been ${nextSuspended ? 'suspended' : 're-activated'}.`,
    data: {
      id: updated.id,
      isSuspended: updated.isSuspended,
    },
  });
}

export async function getAdminAuditLogs(req: AuthenticatedRequest, res: Response): Promise<void> {
  const limit = parseInt(req.query.limit as string, 10) || 100;
  const logs = db.listAuditLogs(limit);

  res.json({
    success: true,
    data: logs,
  });
}

export async function getAdminConfigReport(_req: AuthenticatedRequest, res: Response): Promise<void> {
  res.json({
    success: true,
    data: {
      ...getIntegrationConfigReport(),
      audioRetentionScheduler: automationService.getSchedulerStatus(),
    },
  });
}
