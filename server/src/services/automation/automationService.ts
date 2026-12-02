import fs from 'fs';
import path from 'path';
import { config } from '../../config';
import { db } from '../../models/db';
import { sqliteStore } from '../../models/sqliteStore';
import { matchingEngine } from '../matching/matchingEngine';
import { ScheduledJobDocument } from '../../types';

export class AutomationService {
  private timer: NodeJS.Timeout | null = null;
  private isProcessing = false;
  private lastAudioSweepAt: string | null = null;
  private totalAudioPurged = 0;

  constructor() {
    this.startWorker(config.audioPurgeIntervalMs);
  }

  public startWorker(intervalMs: number = config.audioPurgeIntervalMs) {
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => {
      this.processQueue().catch((err) => console.error('Error in automation queue worker:', err));
      this.runPeriodicSweep().catch((err) => console.error('Error in periodic DDS automation sweep:', err));
    }, intervalMs);
  }

  public stopWorker() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public getSchedulerStatus() {
    return {
      active: Boolean(this.timer),
      intervalMs: config.audioPurgeIntervalMs,
      audioRetentionDays: config.audioRetentionDays,
      lastAudioSweepAt: this.lastAudioSweepAt,
      totalAudioPurged: this.totalAudioPurged,
    };
  }

  // --- REAL PERIODIC EXPIRY & AUDIO RETENTION ENFORCEMENT ---
  public async runPeriodicSweep(): Promise<{
    expiredAssignments: number;
    purgedAudioRecords: number;
  }> {
    const assignmentResult = matchingEngine.expireOverdueAssignments();
    const audioResult = this.purgeExpiredAudioRecords();
    return {
      expiredAssignments: assignmentResult.expiredCount,
      purgedAudioRecords: audioResult.purgedCount,
    };
  }

  public purgeExpiredAudioRecords(): { purgedCount: number; retentionDays: number; checkedAt: string } {
    const nowIso = new Date().toISOString();
    const expired = sqliteStore.listExpiredAudioRecords(nowIso);
    let purgedCount = 0;

    for (const rec of expired) {
      // Remove protected file metadata + physical file from private storage
      const fileRecord = sqliteStore.getProtectedFileById(rec.fileId);
      const deletedFromStore = sqliteStore.deleteProtectedFile(rec.fileId);
      if (!deletedFromStore && fileRecord?.storageFilename) {
        const fallbackDiskPath = path.join(config.privateStorageDir, fileRecord.storageFilename);
        if (fs.existsSync(fallbackDiskPath)) {
          try {
            fs.unlinkSync(fallbackDiskPath);
          } catch {
            // ignore unlink errors
          }
        }
      }

      sqliteStore.saveAudioRecord({
        ...rec,
        status: 'DELETED',
        deletedAt: nowIso,
      });

      db.createAuditLog({
        userId: rec.clientId,
        action: 'AUDIO_RETENTION_PURGED',
        details: {
          audioRecordId: rec.id,
          fileId: rec.fileId,
          intakeSessionId: rec.intakeSessionId,
          expiredAt: rec.expiresAt,
          deletedAt: nowIso,
          retentionDays: config.audioRetentionDays,
        },
      });
      purgedCount++;
    }

    this.lastAudioSweepAt = nowIso;
    this.totalAudioPurged += purgedCount;

    return { purgedCount, retentionDays: config.audioRetentionDays, checkedAt: nowIso };
  }

  // --- 1. DEADLINE & REMINDER SCANNER ---
  public async checkDeadlinesAndReminders(): Promise<{ remindersSent: number; expiredAssignments: number; purgedAudio: number }> {
    let remindersSent = 0;
    const now = Date.now();
    const oneDayMs = 86400000;

    const sweep = await this.runPeriodicSweep();

    const contracts = db.listContracts();
    for (const contract of contracts) {
      if (contract.status !== 'ACTIVE') continue;

      const contractMilestones = contract.milestones || db.listMilestones(contract.id);
      for (const ms of contractMilestones) {
        if (!ms.dueDate) continue;
        const dueTimestamp = new Date(ms.dueDate).getTime();
        const diffMs = dueTimestamp - now;
        const diffDays = Math.ceil(diffMs / oneDayMs);

        if (diffDays === 3) {
          db.createNotification({
            userId: contract.freelancerUserId || contract.freelancerId,
            type: 'MILESTONE_REMINDER',
            title: `Deadline approaching: ${ms.title}`,
            message: `Milestone "${ms.title}" for ${contract.projectTitle} is due in 3 days.`,
            entityType: 'milestone',
            entityId: ms.id,
            link: `/projects/${contract.projectId}/workspace`,
          });
          remindersSent++;
        }

        if (diffDays <= 1 && ms.workflowStatus === 'IN_PROGRESS') {
          db.createNotification({
            userId: contract.freelancerUserId || contract.freelancerId,
            type: 'MILESTONE_REMINDER',
            title: diffDays < 0 ? `Overdue milestone: ${ms.title}` : `Urgent: Milestone due tomorrow`,
            message: `Milestone "${ms.title}" requires submission on the project workspace.`,
            entityType: 'milestone',
            entityId: ms.id,
            link: `/projects/${contract.projectId}/workspace`,
          });
          remindersSent++;
        }

        if (ms.workflowStatus === 'SUBMITTED') {
          db.createNotification({
            userId: contract.sellerId,
            type: 'DELIVERY_PENDING_APPROVAL',
            title: `Deliverables ready for review`,
            message: `Developer submitted work for "${ms.title}". Review deliverables to approve & release escrow.`,
            entityType: 'milestone',
            entityId: ms.id,
            link: `/projects/${contract.projectId}/workspace`,
          });
          remindersSent++;
        }
      }
    }

    return {
      remindersSent,
      expiredAssignments: sweep.expiredAssignments,
      purgedAudio: sweep.purgedAudioRecords,
    };
  }

  // --- 2. SCHEDULED QUEUE PROCESSOR ---
  public async processQueue(): Promise<void> {
    if (this.isProcessing) return;
    this.isProcessing = true;

    try {
      let job = db.getNextPendingJob();
      while (job) {
        db.updateScheduledJob(job.id, { status: 'RUNNING' });

        try {
          await this.executeJob(job);
          db.updateScheduledJob(job.id, {
            status: 'COMPLETED',
            completedAt: new Date().toISOString(),
          });
        } catch (err: any) {
          const nextAttempts = job.attempts + 1;
          if (nextAttempts >= job.maxAttempts) {
            db.updateScheduledJob(job.id, {
              status: 'FAILED',
              attempts: nextAttempts,
              lastError: err.message,
            });
          } else {
            const delaySec = Math.pow(2, nextAttempts) * 10;
            const nextRunAt = new Date(Date.now() + delaySec * 1000).toISOString();
            db.updateScheduledJob(job.id, {
              status: 'RETRYING',
              attempts: nextAttempts,
              nextRunAt,
              lastError: err.message,
            });
          }
        }

        job = db.getNextPendingJob();
      }
    } finally {
      this.isProcessing = false;
    }
  }

  private async executeJob(job: ScheduledJobDocument): Promise<void> {
    switch (job.type) {
      case 'PROJECT_REMINDER':
      case 'MILESTONE_REMINDER':
        if (job.payload.userId && job.payload.message) {
          db.createNotification({
            userId: job.payload.userId,
            type: 'AUTOMATION_REMINDER',
            title: job.payload.title || 'DDS Expo AI Reminder',
            message: job.payload.message,
            entityType: 'system',
            link: job.payload.link,
          });
        }
        break;

      case 'REVIEW_REMINDER':
        if (job.payload.userId) {
          db.createNotification({
            userId: job.payload.userId,
            type: 'REVIEW_REMINDER',
            title: 'Please leave a review',
            message: `Your project "${job.payload.projectTitle}" completed. Share your feedback!`,
            entityType: 'project',
            entityId: job.payload.projectId,
            link: job.payload.link,
          });
        }
        break;

      case 'CLEANUP_TASK':
        this.purgeExpiredAudioRecords();
        matchingEngine.expireOverdueAssignments();
        break;

      default:
        console.log(`Executed scheduled job type: ${job.type}`);
    }
  }
}

export const automationService = new AutomationService();
