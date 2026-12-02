import { Response } from 'express';
import { config } from '../config';
import { db } from '../models/db';
import { AuthenticatedRequest } from '../middleware/authMiddleware';

export async function listContracts(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const contracts =
      req.user.role === 'SELLER'
        ? db.listContracts({ sellerId: req.user.id })
        : req.user.role === 'FREELANCER' || req.user.role === 'STAFF'
        ? db.listContracts().filter(
            (c) =>
              c.freelancerUserId === req.user!.id ||
              Boolean(req.user!.staffId && c.freelancerId === req.user!.staffId)
          )
        : db.listContracts();

    const withMilestones = contracts.map((c) => {
      const ms = db.listMilestones(c.id);
      const fundedCount = ms.filter((m) => m.paymentStatus === 'FUNDED' || m.paymentStatus === 'RELEASED').length;
      const completedCount = ms.filter((m) => m.workflowStatus === 'APPROVED' || m.paymentStatus === 'RELEASED').length;
      const totalAmount = c.totalAmount ?? (c as any).totalBudget ?? 0;
      return {
        ...c,
        totalAmount,
        totalBudget: (c as any).totalBudget ?? totalAmount,
        milestones: ms,
        milestonesCount: ms.length,
        fundedCount,
        completedCount,
        progressPercent: ms.length > 0 ? Math.round((completedCount / ms.length) * 100) : 0,
      };
    });

    res.json({
      success: true,
      data: { contracts: withMilestones },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: 'Failed to fetch contracts', code: 'SERVER_ERROR' });
  }
}

export async function getContractById(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const { id } = req.params;
    const contract = db.findContractById(id);
    if (!contract) {
      res.status(404).json({ success: false, message: 'Contract not found', code: 'NOT_FOUND' });
      return;
    }

    const isDeveloperOwner =
      contract.freelancerUserId === req.user.id ||
      Boolean(req.user.staffId && contract.freelancerId === req.user.staffId);

    if (contract.sellerId !== req.user.id && !isDeveloperOwner && req.user.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Unauthorized for this contract', code: 'FORBIDDEN' });
      return;
    }

    const milestones = db.listMilestones(contract.id);
    const payments = db.listPayments().filter((p) => p.contractId === contract.id);
    const totalAmount = contract.totalAmount ?? (contract as any).totalBudget ?? 0;

    res.json({
      success: true,
      data: {
        contract: {
          ...contract,
          totalAmount,
          totalBudget: (contract as any).totalBudget ?? totalAmount,
          milestones,
        },
        milestones,
        payments,
      },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: 'Failed to fetch contract details' });
  }
}

export async function createMilestone(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user || req.user.role !== 'SELLER') {
      res.status(403).json({ success: false, message: 'Only clients can add contract milestones', code: 'FORBIDDEN' });
      return;
    }

    const { contractId, title, description, amount, dueDate } = req.body;
    if (!contractId || !title || !amount) {
      res.status(400).json({ success: false, message: 'Contract ID, title, and amount are required', code: 'VALIDATION_ERROR' });
      return;
    }

    const contract = db.findContractById(contractId);
    if (!contract || contract.sellerId !== req.user.id) {
      res.status(403).json({ success: false, message: 'Unauthorized for this contract' });
      return;
    }

    const paymentsDisabled = config.paymentProvider === 'DISABLED';
    const newMilestone = db.createMilestone({
      contractId,
      projectId: contract.projectId,
      title: title.trim(),
      description: description || '',
      amount: Number(amount),
      currency: contract.currency,
      paymentStatus: 'UNFUNDED',
      workflowStatus: paymentsDisabled ? 'IN_PROGRESS' : 'PENDING',
      dueDate: dueDate || '2 weeks',
    });

    res.status(201).json({
      success: true,
      message: paymentsDisabled
        ? 'Milestone created and active for delivery tracking (payment integration is currently disabled).'
        : 'Milestone created. Fund milestone to start work.',
      data: { milestone: newMilestone },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: 'Failed to create milestone' });
  }
}

export async function submitMilestoneDelivery(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user || (req.user.role !== 'FREELANCER' && req.user.role !== 'STAFF')) {
      res.status(403).json({ success: false, message: 'Only assigned developers can submit work', code: 'FORBIDDEN' });
      return;
    }

    const { id } = req.params;
    const { deliveryNotes, deliveryFiles } = req.body;

    const milestone = db.findMilestoneById(id);
    if (!milestone) {
      res.status(404).json({ success: false, message: 'Milestone not found' });
      return;
    }

    const contract = db.findContractById(milestone.contractId);
    const isDeveloperOwner =
      Boolean(contract) &&
      (contract!.freelancerUserId === req.user.id ||
        Boolean(req.user.staffId && contract!.freelancerId === req.user.staffId));
    if (!contract || !isDeveloperOwner) {
      res.status(403).json({ success: false, message: 'Unauthorized for this milestone' });
      return;
    }

    if (config.paymentProvider !== 'DISABLED' && milestone.paymentStatus !== 'FUNDED') {
      res.status(400).json({
        success: false,
        message: 'Cannot deliver work on unfunded milestone. Employer must fund escrow first.',
        code: 'NOT_FUNDED',
      });
      return;
    }

    const updated = db.updateMilestone(id, {
      workflowStatus: 'SUBMITTED',
      deliveryNotes: deliveryNotes || 'Work completed and submitted for client approval.',
      deliveryFiles: deliveryFiles || [],
      deliveredAt: new Date().toISOString(),
    });

    db.createNotification({
      userId: contract.sellerId,
      type: 'DELIVERY_SUBMITTED',
      title: `Milestone Submitted: ${milestone.title}`,
      message: `${contract.freelancerName} submitted deliverables for "${milestone.title}".`,
      entityType: 'project',
      entityId: contract.projectId,
      link: `/projects/${contract.projectId}/workspace`,
    });

    res.json({
      success: true,
      message:
        config.paymentProvider === 'DISABLED'
          ? 'Milestone delivery submitted! The client can review and approve your deliverable.'
          : 'Milestone delivery submitted! The client will review and approve payment.',
      data: { milestone: updated },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: 'Failed to submit milestone delivery' });
  }
}

export async function approveMilestoneDeliverable(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user || (req.user.role !== 'SELLER' && req.user.role !== 'ADMIN')) {
      res.status(403).json({
        success: false,
        message: 'Only the client or an administrator can approve milestone deliverables',
        code: 'FORBIDDEN',
      });
      return;
    }

    const { id } = req.params;
    const milestone = db.findMilestoneById(id);
    if (!milestone) {
      res.status(404).json({ success: false, message: 'Milestone not found', code: 'NOT_FOUND' });
      return;
    }

    const contract = db.findContractById(milestone.contractId);
    if (!contract) {
      res.status(404).json({ success: false, message: 'Contract not found', code: 'NOT_FOUND' });
      return;
    }

    if (contract.sellerId !== req.user.id && req.user.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Unauthorized for this milestone', code: 'FORBIDDEN' });
      return;
    }

    if (milestone.workflowStatus === 'APPROVED') {
      res.json({
        success: true,
        message: 'Milestone deliverable is already approved.',
        data: { milestone },
      });
      return;
    }

    const now = new Date().toISOString();
    const updated = db.updateMilestone(id, {
      workflowStatus: 'APPROVED',
      approvedAt: now,
    });

    db.logProjectActivity({
      projectId: contract.projectId,
      contractId: contract.id,
      actorId: req.user.id,
      actorName: `${req.user.firstName} ${req.user.lastName}`.trim(),
      actorRole: req.user.role,
      action: 'MILESTONE_UPDATED',
      details: `Approved deliverable for milestone "${milestone.title}"${config.paymentProvider === 'DISABLED' ? ' (no escrow settlement — payments disabled)' : ''}.`,
    });

    db.createNotification({
      userId: contract.freelancerUserId,
      type: 'DELIVERY_APPROVED',
      title: `Deliverable Approved: ${milestone.title}`,
      message: `Client approved your deliverable for "${milestone.title}".`,
      entityType: 'project',
      entityId: contract.projectId,
      link: `/projects/${contract.projectId}/workspace`,
    });

    db.createAuditLog({
      userId: req.user.id,
      userEmail: req.user.email,
      action: 'MILESTONE_DELIVERABLE_APPROVED',
      details: {
        milestoneId: milestone.id,
        contractId: contract.id,
        projectId: contract.projectId,
        paymentStatus: milestone.paymentStatus,
        paymentsDisabled: config.paymentProvider === 'DISABLED',
      },
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      message:
        config.paymentProvider === 'DISABLED'
          ? `Milestone "${milestone.title}" deliverable approved! (No escrow release recorded while payment integration is disabled.)`
          : `Milestone "${milestone.title}" deliverable approved.`,
      data: { milestone: updated },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: 'Failed to approve milestone deliverable', code: 'SERVER_ERROR' });
  }
}
