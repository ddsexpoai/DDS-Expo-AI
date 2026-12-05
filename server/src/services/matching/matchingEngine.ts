import crypto from 'crypto';
import { config } from '../../config';
import { db } from '../../models/db';
import { sqliteStore, SkillTaxonomyRow } from '../../models/sqliteStore';
import {
  AssignmentDocument,
  MatchingRecordDocument,
  ProjectDocument,
  UserDocument,
} from '../../types';

const ALGORITHM_VERSION = 'ddsexpo-match-v2.0';

function buildSkillNormalizer(taxonomy: SkillTaxonomyRow[]): (skill: string) => string {
  const map = new Map<string, string>();
  for (const row of taxonomy) {
    const canon = row.canonicalName.trim().toLowerCase();
    map.set(canon, canon);
    for (const syn of row.synonyms || []) {
      map.set(syn.trim().toLowerCase(), canon);
    }
  }
  return (raw: string) => {
    const k = raw.trim().toLowerCase();
    return map.get(k) || k;
  };
}

function estimateWeeklyWorkloadHours(project: ProjectDocument): number {
  if (project.scope === 'Large') return 25;
  if (project.scope === 'Medium') return 15;
  return 10;
}

function isOnLeaveNow(leaveSchedule: { startDate: string; endDate: string }[]): boolean {
  if (!leaveSchedule || leaveSchedule.length === 0) return false;
  const now = Date.now();
  const windowEnd = now + 7 * 86400000;
  return leaveSchedule.some((l) => {
    const s = new Date(l.startDate).getTime();
    const e = new Date(l.endDate).getTime();
    return !Number.isNaN(s) && !Number.isNaN(e) && s <= windowEnd && e >= now;
  });
}

export const matchingEngine = {
  evaluateCandidatesForProject(projectId: string): MatchingRecordDocument[] {
    const project = db.findProjectById(projectId);
    if (!project) throw new Error('PROJECT_NOT_FOUND');

    const weights = sqliteStore.getMatchingWeights() || {
      id: 'default',
      technicalSkills: 30,
      relevantPortfolio: 20,
      verifiedExperience: 15,
      availabilityFit: 15,
      budgetCompatibility: 10,
      communicationFit: 5,
      verificationQuality: 5,
      acceptanceTimeoutHours: 24,
      shortlistLimit: 5,
      updatedAt: new Date().toISOString(),
    };

    const normalize = buildSkillNormalizer(sqliteStore.listSkillTaxonomy());
    const projectSkillsRaw = project.skills || [];
    const projectSkillsNorm = Array.from(new Set(projectSkillsRaw.map(normalize).filter(Boolean)));
    const estHours = estimateWeeklyWorkloadHours(project);
    const nowIso = new Date().toISOString();
    const records: MatchingRecordDocument[] = [];

    // --- Channel A: Internal Staff ---
    // Internal staff were removed from DDS Expo: only verified freelancers are matched.
    const staffList = [] as ReturnType<typeof sqliteStore.listInternalStaff>;
    for (const staff of staffList) {
      const remainingHours = Math.max(0, Number((staff.weeklyAvailableHours - staff.currentWorkloadHours).toFixed(2)));
      const onLeave = isOnLeaveNow(staff.leaveSchedule || []);

      let eligible = true;
      let disqualificationReason: string | undefined;

      if (staff.employmentStatus !== 'ACTIVE') {
        eligible = false;
        disqualificationReason = `Employment status is ${staff.employmentStatus}`;
      } else if (onLeave) {
        eligible = false;
        disqualificationReason = 'Developer has scheduled leave during project start window';
      } else if (remainingHours < estHours) {
        eligible = false;
        disqualificationReason = `Insufficient weekly capacity (${remainingHours}h free vs ${estHours}h required)`;
      }

      const staffSkillsNorm = new Set((staff.skills || []).map(normalize));
      const matchedSkills: string[] = [];
      const missingSkills: string[] = [];
      let proficiencyScoreSum = 0;

      for (const reqNorm of projectSkillsNorm) {
        if (staffSkillsNorm.has(reqNorm)) {
          const originalLabel = projectSkillsRaw.find((s) => normalize(s) === reqNorm) || reqNorm;
          matchedSkills.push(originalLabel);
          const matchedKey = staff.skills.find((s) => normalize(s) === reqNorm);
          const prof = matchedKey ? staff.skillProficiencies?.[matchedKey] : undefined;
          proficiencyScoreSum +=
            prof === 'EXPERT' ? 1.0 : prof === 'ADVANCED' ? 0.9 : prof === 'INTERMEDIATE' ? 0.75 : 0.8;
        } else {
          const originalLabel = projectSkillsRaw.find((s) => normalize(s) === reqNorm) || reqNorm;
          missingSkills.push(originalLabel);
        }
      }

      const skillRatio = projectSkillsNorm.length > 0 ? proficiencyScoreSum / projectSkillsNorm.length : 0.5;
      const technicalSkillsScore = Number((Math.min(1, skillRatio) * weights.technicalSkills).toFixed(2));

      const staffPortfolio = sqliteStore.listPortfolioItems(staff.id);
      const verifiedPortfolioCount = staffPortfolio.filter((p) => p.verificationStatus === 'VERIFIED').length;
      const portfolioSkillHits = staffPortfolio.filter((p) =>
        p.technologies.some((t) => projectSkillsNorm.includes(normalize(t)))
      ).length;
      const summaryHits = projectSkillsNorm.filter((s) =>
        (staff.portfolioSummary || '').toLowerCase().includes(s)
      ).length;
      const portfolioFactor = Math.min(
        1,
        verifiedPortfolioCount * 0.35 + portfolioSkillHits * 0.25 + (summaryHits > 0 ? 0.45 : 0.2) + Math.min(0.3, staff.previousProjectsCount * 0.05)
      );
      const relevantPortfolioScore = Number((portfolioFactor * weights.relevantPortfolio).toFixed(2));

      const expFactor = Math.min(1, (staff.yearsOfExperience || 0) / 6);
      const verifiedExperienceScore = Number((expFactor * weights.verifiedExperience).toFixed(2));

      const availFactor = staff.weeklyAvailableHours > 0 ? Math.min(1, remainingHours / Math.max(estHours, staff.weeklyAvailableHours * 0.6)) : 0;
      const availabilityFitScore = Number((availFactor * weights.availabilityFit).toFixed(2));

      const budgetCompatibilityScore = Number((0.9 * weights.budgetCompatibility).toFixed(2));

      const linkedUser = staff.userId ? db.findUserById(staff.userId) : undefined;
      const commFactor = linkedUser?.responseRate ? Math.min(1, linkedUser.responseRate / 100) : 0.9;
      const communicationFitScore = Number((commFactor * weights.communicationFit).toFixed(2));

      const qualFactor = Math.min(1, (staff.onTimeDeliveryRate || 95) / 100);
      const verificationQualityScore = Number((qualFactor * weights.verificationQuality).toFixed(2));

      const totalScore = eligible
        ? Number(
            (
              technicalSkillsScore +
              relevantPortfolioScore +
              verifiedExperienceScore +
              availabilityFitScore +
              budgetCompatibilityScore +
              communicationFitScore +
              verificationQualityScore
            ).toFixed(2)
          )
        : 0;

      const evidenceUsed: string[] = [
        `Employee ID ${staff.employeeId} (${staff.designation})`,
        `${matchedSkills.length}/${projectSkillsNorm.length} required skills matched`,
        `${staff.yearsOfExperience} years verified staff experience`,
        `${remainingHours}h/${staff.weeklyAvailableHours}h weekly capacity available`,
      ];
      if (verifiedPortfolioCount > 0) {
        evidenceUsed.push(`${verifiedPortfolioCount} verified DDS portfolio project(s)`);
      }

      const explanation = eligible
        ? `${staff.fullName} (${staff.employeeId}) matches ${matchedSkills.length} of ${projectSkillsNorm.length} required skills with ${remainingHours}h/week free capacity and ${staff.yearsOfExperience}y experience.`
        : `Not eligible: ${disqualificationReason}`;

      records.push({
        id: `match-${crypto.randomUUID().slice(0, 8)}`,
        projectId,
        candidateId: staff.id,
        candidateUserId: staff.userId,
        candidateName: staff.fullName,
        channel: 'INTERNAL_STAFF',
        algorithmVersion: ALGORITHM_VERSION,
        eligible,
        disqualificationReason,
        totalScore,
        scoreBreakdown: {
          technicalSkills: technicalSkillsScore,
          relevantPortfolio: relevantPortfolioScore,
          verifiedExperience: verifiedExperienceScore,
          availabilityFit: availabilityFitScore,
          budgetCompatibility: budgetCompatibilityScore,
          communicationFit: communicationFitScore,
          verificationQuality: verificationQualityScore,
        },
        matchedSkills,
        missingSkills,
        evidenceUsed,
        availabilityCalculation: `${staff.weeklyAvailableHours}h total - ${staff.currentWorkloadHours}h booked = ${remainingHours}h free (needs ${estHours}h/wk)`,
        estimatedWorkloadHours: estHours,
        budgetCompatibility: 'Covered under DDS Internal Delivery Allocation',
        explanation,
        createdAt: nowIso,
      });
    }

    // --- Channel B: Freelancers ---
    const freelancerUsers = db.listUsers('FREELANCER');
    for (const user of freelancerUsers) {
      const profile = db.findFreelancerProfileByUserId(user.id);
      if (!profile) continue;

      let eligible = true;
      let disqualificationReason: string | undefined;
      if (!user.isActive || user.isSuspended) {
        eligible = false;
        disqualificationReason = 'Account inactive or suspended';
      } else if (profile.availability === 'Busy' || user.availability === 'Not Available') {
        eligible = false;
        disqualificationReason = `Current availability marked as ${profile.availability}`;
      }

      const flSkillsNorm = new Set((profile.skills || []).map(normalize));
      const matchedSkills: string[] = [];
      const missingSkills: string[] = [];
      for (const reqNorm of projectSkillsNorm) {
        const originalLabel = projectSkillsRaw.find((s) => normalize(s) === reqNorm) || reqNorm;
        if (flSkillsNorm.has(reqNorm)) {
          matchedSkills.push(originalLabel);
        } else {
          missingSkills.push(originalLabel);
        }
      }

      const skillRatio = projectSkillsNorm.length > 0 ? matchedSkills.length / projectSkillsNorm.length : 0.4;
      const technicalSkillsScore = Number((Math.min(1, skillRatio) * weights.technicalSkills).toFixed(2));

      const flPortfolio = sqliteStore.listPortfolioItems(user.id);
      const verifiedPortfolioCount = flPortfolio.filter((p) => p.verificationStatus === 'VERIFIED').length;
      const selfReportedCount = (profile.portfolio || []).length + flPortfolio.filter((p) => p.verificationStatus !== 'VERIFIED').length;
      const portfolioFactor = Math.min(1, verifiedPortfolioCount * 0.45 + Math.min(0.4, selfReportedCount * 0.15));
      const relevantPortfolioScore = Number((portfolioFactor * weights.relevantPortfolio).toFixed(2));

      const expFactor = Math.min(1, (profile.yearsOfExperience || 1) / 6);
      const verifiedExperienceScore = Number((expFactor * weights.verifiedExperience).toFixed(2));

      const availFactor = profile.availability === 'Available Now' ? 1.0 : 0.65;
      const availabilityFitScore = Number((availFactor * weights.availabilityFit).toFixed(2));

      let budgetFactor = 0.75;
      let budgetCompatibilityText = 'Within marketplace hourly norms';
      if (project.budgetMax > 0 && profile.hourlyRate > 0) {
        const impliedMaxHourly = project.budgetType === 'hourly' ? project.budgetMax : project.budgetMax / Math.max(10, estHours * 2);
        if (profile.hourlyRate <= impliedMaxHourly) {
          budgetFactor = 1.0;
          budgetCompatibilityText = `Hourly rate (${profile.hourlyRate}/hr) fits project budget`;
        } else {
          budgetFactor = Math.max(0.2, impliedMaxHourly / profile.hourlyRate);
          budgetCompatibilityText = `Hourly rate (${profile.hourlyRate}/hr) is above baseline estimate`;
        }
      }
      const budgetCompatibilityScore = Number((budgetFactor * weights.budgetCompatibility).toFixed(2));

      const commFactor = user.responseRate ? Math.min(1, user.responseRate / 100) : 0.75;
      const communicationFitScore = Number((commFactor * weights.communicationFit).toFixed(2));

      const reviewAgg = db.getReviewAggregation(user.id);
      const verChecks = [user.isEmailVerified, user.isIdentityVerified, user.isPhoneVerified].filter(Boolean).length;
      const ratingBonus = reviewAgg.totalReviews > 0 ? (reviewAgg.averageRating / 5) * 0.4 : 0.1;
      const qualFactor = Math.min(1, (verChecks / 3) * 0.6 + ratingBonus);
      const verificationQualityScore = Number((qualFactor * weights.verificationQuality).toFixed(2));

      const totalScore = eligible
        ? Number(
            (
              technicalSkillsScore +
              relevantPortfolioScore +
              verifiedExperienceScore +
              availabilityFitScore +
              budgetCompatibilityScore +
              communicationFitScore +
              verificationQualityScore
            ).toFixed(2)
          )
        : 0;

      const completedContracts = db.listContracts({ freelancerUserId: user.id, status: 'COMPLETED' }).length;
      const evidenceUsed: string[] = [
        `${profile.professionalTitle || 'Freelancer'}`,
        `${matchedSkills.length}/${projectSkillsNorm.length} skills matched`,
        `${profile.yearsOfExperience || 0}y declared experience`,
        `Verified checks: ${verChecks}/3`,
      ];
      if (completedContracts > 0) evidenceUsed.push(`${completedContracts} completed DDS project(s)`);
      if (verifiedPortfolioCount > 0) evidenceUsed.push(`${verifiedPortfolioCount} verified portfolio item(s)`);

      const fullName = `${user.firstName} ${user.lastName}`.trim();
      const explanation = eligible
        ? `${fullName} matches ${matchedSkills.length}/${projectSkillsNorm.length} required skills with ${profile.availability} status and ${verChecks}/3 platform verifications.`
        : `Not eligible: ${disqualificationReason}`;

      records.push({
        id: `match-${crypto.randomUUID().slice(0, 8)}`,
        projectId,
        candidateId: user.id,
        candidateUserId: user.id,
        candidateName: fullName,
        channel: 'FREELANCER',
        algorithmVersion: ALGORITHM_VERSION,
        eligible,
        disqualificationReason,
        totalScore,
        scoreBreakdown: {
          technicalSkills: technicalSkillsScore,
          relevantPortfolio: relevantPortfolioScore,
          verifiedExperience: verifiedExperienceScore,
          availabilityFit: availabilityFitScore,
          budgetCompatibility: budgetCompatibilityScore,
          communicationFit: communicationFitScore,
          verificationQuality: verificationQualityScore,
        },
        matchedSkills,
        missingSkills,
        evidenceUsed,
        availabilityCalculation: `Profile status: ${profile.availability}`,
        estimatedWorkloadHours: estHours,
        budgetCompatibility: budgetCompatibilityText,
        explanation,
        createdAt: nowIso,
      });
    }

    records.sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      return b.totalScore - a.totalScore;
    });

    sqliteStore.saveMatchingRecords(projectId, records);
    return records;
  },

  dispatchProjectMatching(
    projectId: string,
    preferredChannel: 'AUTO' | 'INTERNAL_STAFF' | 'FREELANCER' | string = 'AUTO',
    actorUserId?: string
  ): {
    channelUsed: 'INTERNAL_STAFF' | 'FREELANCER' | 'NONE';
    assignments: AssignmentDocument[];
    records: MatchingRecordDocument[];
    escalatedToAdmin: boolean;
  } {
    // Internal staff channel removed: every project goes to freelancers.
    void preferredChannel;
    const channelMode = 'FREELANCER' as 'AUTO' | 'INTERNAL_STAFF' | 'FREELANCER';
    const project = db.findProjectById(projectId);
    if (!project) throw new Error('PROJECT_NOT_FOUND');

    const weights = sqliteStore.getMatchingWeights();
    const timeoutHours = weights?.acceptanceTimeoutHours || 24;
    const shortlistLimit = weights?.shortlistLimit || 5;
    const expiresAt = new Date(Date.now() + timeoutHours * 3600000).toISOString();

    const records = this.evaluateCandidatesForProject(projectId);
    const previousAssignments = sqliteStore.listAssignments({ projectId });
    const excludedCandidateIds = new Set(
      previousAssignments
        .filter((a) => ['DECLINED', 'EXPIRED', 'OVERRIDDEN'].includes(a.status))
        .map((a) => a.candidateId)
    );

    const eligibleStaff = records.filter(
      (r) => r.channel === 'INTERNAL_STAFF' && r.eligible && !excludedCandidateIds.has(r.candidateId)
    );
    const eligibleFreelancers = records.filter(
      (r) => r.channel === 'FREELANCER' && r.eligible && !excludedCandidateIds.has(r.candidateId)
    );

    // Channel A priority if INTERNAL_STAFF or AUTO with qualified staff
    if (channelMode === 'INTERNAL_STAFF' || (channelMode === 'AUTO' && eligibleStaff.length > 0)) {
      for (let i = 0; i < eligibleStaff.length; i++) {
        const cand = eligibleStaff[i];
        const reservation = sqliteStore.reserveStaffCapacityAtomic(
          projectId,
          cand.candidateId,
          cand.estimatedWorkloadHours,
          expiresAt
        );
        if (!reservation.ok) continue;

        const assignment: AssignmentDocument = {
          id: `asgn-${crypto.randomUUID().slice(0, 8)}`,
          projectId,
          candidateId: cand.candidateId,
          candidateUserId: cand.candidateUserId,
          candidateName: cand.candidateName,
          channel: 'INTERNAL_STAFF',
          status: 'PENDING',
          priorityRank: i + 1,
          matchScore: cand.totalScore,
          matchExplanation: cand.explanation,
          reservationId: reservation.reservation.id,
          expiresAt,
          createdAt: new Date().toISOString(),
        };
        sqliteStore.saveAssignment(assignment);
        db.updateProject(projectId, { status: 'ASSIGNMENT_PENDING' });

        if (cand.candidateUserId) {
          db.createNotification({
            userId: cand.candidateUserId,
            type: 'CONTRACT_RECEIVED',
            title: `New Internal Project Assignment: ${project.title}`,
            message: `You matched at ${cand.totalScore}/100. Accept or decline within ${timeoutHours}h.`,
            entityType: 'project',
            entityId: projectId,
            link: `/staff/dashboard`,
          });
        }

        db.createAuditLog({
          userId: actorUserId,
          action: 'MATCH_STAFF_DISPATCHED',
          details: { projectId, staffId: cand.candidateId, assignmentId: assignment.id, score: cand.totalScore },
        });

        return {
          channelUsed: 'INTERNAL_STAFF',
          assignments: [assignment],
          records,
          escalatedToAdmin: false,
        };
      }
    }

    // Channel B: Freelancer Shortlist Invitations
    if (channelMode === 'FREELANCER' || channelMode === 'AUTO') {
      const shortlist = eligibleFreelancers.slice(0, shortlistLimit);
      if (shortlist.length > 0) {
        const createdAssignments: AssignmentDocument[] = [];
        shortlist.forEach((cand, idx) => {
          const assignment: AssignmentDocument = {
            id: `asgn-${crypto.randomUUID().slice(0, 8)}`,
            projectId,
            candidateId: cand.candidateId,
            candidateUserId: cand.candidateUserId,
            candidateName: cand.candidateName,
            channel: 'FREELANCER',
            status: 'PENDING',
            priorityRank: idx + 1,
            matchScore: cand.totalScore,
            matchExplanation: cand.explanation,
            expiresAt,
            createdAt: new Date().toISOString(),
          };
          sqliteStore.saveAssignment(assignment);
          createdAssignments.push(assignment);

          if (cand.candidateUserId) {
            db.createNotification({
              userId: cand.candidateUserId,
              type: 'PROPOSAL_SHORTLISTED',
              title: `Project Match Invitation: ${project.title}`,
              message: `DDS Expo AI matched you (${cand.totalScore}/100) for "${project.title}".`,
              entityType: 'project',
              entityId: projectId,
              link: `/projects/${projectId}`,
            });
          }
        });

        db.updateProject(projectId, { status: 'PUBLISHED' });
        db.createAuditLog({
          userId: actorUserId,
          action: 'MATCH_FREELANCERS_INVITED',
          details: { projectId, count: createdAssignments.length },
        });

        return {
          channelUsed: 'FREELANCER',
          assignments: createdAssignments,
          records,
          escalatedToAdmin: false,
        };
      }
    }

    // Exhausted — Escalate to Admin
    db.updateProject(projectId, { status: 'REASSIGNMENT_REQUIRED' });
    const admins = db.listUsers('ADMIN');
    for (const admin of admins) {
      db.createNotification({
        userId: admin.id,
        type: 'ACCOUNT_WARNING',
        title: `Manual Assignment Required: ${project.title}`,
        message: `Automated matching found no remaining eligible developers for "${project.title}".`,
        entityType: 'project',
        entityId: projectId,
        link: `/admin/dashboard`,
      });
    }
    db.createAuditLog({
      userId: actorUserId,
      action: 'MATCH_ESCALATED_TO_ADMIN',
      details: { projectId, preferredChannel },
    });

    return {
      channelUsed: 'NONE',
      assignments: [],
      records,
      escalatedToAdmin: true,
    };
  },

  acceptAssignment(assignmentId: string, actingUser: UserDocument): { assignment: AssignmentDocument; contractId: string } {
    const assignment = sqliteStore.getAssignmentById(assignmentId);
    if (!assignment) throw new Error('ASSIGNMENT_NOT_FOUND');
    if (assignment.status !== 'PENDING') throw new Error(`ASSIGNMENT_ALREADY_${assignment.status}`);

    const isOwner =
      assignment.candidateUserId === actingUser.id ||
      assignment.candidateId === actingUser.staffId ||
      actingUser.role === 'ADMIN';
    if (!isOwner) throw new Error('FORBIDDEN_ASSIGNMENT_ACCESS');

    const project = db.findProjectById(assignment.projectId);
    if (!project) throw new Error('PROJECT_NOT_FOUND');

    if (assignment.reservationId) {
      sqliteStore.confirmCapacityReservation(assignment.reservationId);
    }

    const updated: AssignmentDocument = {
      ...assignment,
      status: 'ACCEPTED',
      respondedAt: new Date().toISOString(),
    };
    sqliteStore.saveAssignment(updated);

    // Mark any other pending assignments on this project as OVERRIDDEN and release their reservations
    const peers = sqliteStore.listAssignments({ projectId: project.id, status: 'PENDING' });
    for (const peer of peers) {
      if (peer.id !== updated.id) {
        if (peer.reservationId) sqliteStore.releaseCapacityReservation(peer.reservationId, 'RELEASED');
        sqliteStore.saveAssignment({ ...peer, status: 'OVERRIDDEN', respondedAt: new Date().toISOString() });
      }
    }

    db.updateProject(project.id, { status: 'ACTIVE' });

    // Ensure Contract & Milestone exist for workspace execution
    const existingContracts = db.listContracts({ projectId: project.id });
    let contract = existingContracts[0];
    if (!contract) {
      const targetUserId = assignment.candidateUserId || actingUser.id;
      const totalAmount = project.fixedAmount || project.budgetMax || project.budgetMin || 25000;
      contract = db.createContract({
        projectId: project.id,
        projectTitle: project.title,
        proposalId: `match-${assignment.id}`,
        sellerId: project.sellerId,
        sellerName: project.sellerName,
        sellerCompany: project.sellerCompany || 'Client',
        freelancerId: assignment.candidateId,
        freelancerUserId: targetUserId,
        freelancerName: assignment.candidateName,
        freelancerTitle: assignment.channel === 'INTERNAL_STAFF' ? 'DDS Expo Internal Developer' : 'Verified Specialist',
        totalAmount,
        totalBudget: totalAmount,
        currency: 'INR',
        status: 'ACTIVE',
      });

      db.createMilestone({
        contractId: contract.id,
        projectId: project.id,
        title: 'Milestone 1: Kickoff, Architecture & Core Delivery',
        description: project.deliverables?.join(', ') || 'Core milestone deliverables per confirmed brief.',
        amount: totalAmount,
        currency: 'INR',
        paymentStatus:
          config.paymentProvider === 'DISABLED'
            ? 'UNFUNDED'
            : assignment.channel === 'INTERNAL_STAFF'
            ? 'FUNDED'
            : 'UNFUNDED',
        workflowStatus: 'IN_PROGRESS',
        dueDate: project.deadline || new Date(Date.now() + 14 * 86400000).toISOString(),
      });
    }

    db.createNotification({
      userId: project.sellerId,
      type: 'CONTRACT_ACCEPTED',
      title: `Developer Assigned: ${assignment.candidateName}`,
      message: `${assignment.candidateName} accepted "${project.title}". Your project workspace is now active.`,
      entityType: 'project',
      entityId: project.id,
      link: `/projects/${project.id}/workspace`,
    });

    db.createAuditLog({
      userId: actingUser.id,
      userEmail: actingUser.email,
      action: 'ASSIGNMENT_ACCEPTED',
      details: { assignmentId: updated.id, projectId: project.id, contractId: contract.id },
    });

    return { assignment: updated, contractId: contract.id };
  },

  declineAssignment(assignmentId: string, actingUser: UserDocument, reason = 'Declined by developer') {
    const assignment = sqliteStore.getAssignmentById(assignmentId);
    if (!assignment) throw new Error('ASSIGNMENT_NOT_FOUND');
    if (assignment.status !== 'PENDING') throw new Error(`ASSIGNMENT_ALREADY_${assignment.status}`);

    const isOwner =
      assignment.candidateUserId === actingUser.id ||
      assignment.candidateId === actingUser.staffId ||
      actingUser.role === 'ADMIN';
    if (!isOwner) throw new Error('FORBIDDEN_ASSIGNMENT_ACCESS');

    if (assignment.reservationId) {
      sqliteStore.releaseCapacityReservation(assignment.reservationId, 'RELEASED');
    }

    const updated: AssignmentDocument = {
      ...assignment,
      status: 'DECLINED',
      declineReason: reason,
      respondedAt: new Date().toISOString(),
    };
    sqliteStore.saveAssignment(updated);

    db.createAuditLog({
      userId: actingUser.id,
      userEmail: actingUser.email,
      action: 'ASSIGNMENT_DECLINED',
      details: { assignmentId: updated.id, projectId: assignment.projectId, reason },
    });

    // Automatically cascade to next best ranked candidate
    const nextResult = this.dispatchProjectMatching(
      assignment.projectId,
      assignment.channel === 'INTERNAL_STAFF' ? 'AUTO' : 'FREELANCER',
      actingUser.id
    );

    return { declined: updated, nextDispatch: nextResult };
  },

  expireOverdueAssignments(): { expiredCount: number; reassignedProjects: string[] } {
    const nowIso = new Date().toISOString();
    const pending = sqliteStore.listAssignments({ status: 'PENDING' });
    const overdue = pending.filter((a) => a.expiresAt <= nowIso);
    const reassignedProjects: string[] = [];

    for (const asgn of overdue) {
      if (asgn.reservationId) {
        sqliteStore.releaseCapacityReservation(asgn.reservationId, 'EXPIRED');
      }
      sqliteStore.saveAssignment({
        ...asgn,
        status: 'EXPIRED',
        respondedAt: nowIso,
      });

      db.createAuditLog({
        action: 'ASSIGNMENT_EXPIRED_AUTO_REASSIGN',
        details: { assignmentId: asgn.id, projectId: asgn.projectId, candidateId: asgn.candidateId },
      });

      // Only dispatch next if there are no other active/pending assignments on the project
      const stillActive = sqliteStore.listAssignments({ projectId: asgn.projectId }).filter(
        (x) => x.status === 'PENDING' || x.status === 'ACCEPTED'
      );
      if (stillActive.length === 0) {
        this.dispatchProjectMatching(asgn.projectId, 'AUTO');
        reassignedProjects.push(asgn.projectId);
      }
    }

    return { expiredCount: overdue.length, reassignedProjects };
  },

  manualOverrideAssignment(
    projectId: string,
    candidateId: string,
    channel: 'INTERNAL_STAFF' | 'FREELANCER',
    overrideReason: string,
    adminUser: UserDocument
  ) {
    const project = db.findProjectById(projectId);
    if (!project) throw new Error('PROJECT_NOT_FOUND');
    if (!overrideReason.trim()) throw new Error('OVERRIDE_REASON_REQUIRED');

    // Release any pending reservations and mark existing pending assignments OVERRIDDEN
    const existing = sqliteStore.listAssignments({ projectId });
    for (const a of existing) {
      if (a.status === 'PENDING') {
        if (a.reservationId) sqliteStore.releaseCapacityReservation(a.reservationId, 'RELEASED');
        sqliteStore.saveAssignment({
          ...a,
          status: 'OVERRIDDEN',
          overrideReason,
          overriddenBy: adminUser.id,
          respondedAt: new Date().toISOString(),
        });
      }
    }

    let candidateName = '';
    let candidateUserId: string | undefined;
    let reservationId: string | undefined;

    if (channel === 'INTERNAL_STAFF') {
      const staff = sqliteStore.getInternalStaffById(candidateId);
      if (!staff) throw new Error('STAFF_NOT_FOUND');
      candidateName = staff.fullName;
      candidateUserId = staff.userId;
      const resv = sqliteStore.reserveStaffCapacityAtomic(
        projectId,
        staff.id,
        estimateWeeklyWorkloadHours(project),
        new Date(Date.now() + 24 * 3600000).toISOString()
      );
      if (!resv.ok) {
        throw new Error(`CANNOT_RESERVE_STAFF_CAPACITY:${resv.reason}`);
      }
      reservationId = resv.reservation.id;
    } else {
      const fl = db.findUserById(candidateId);
      if (!fl || fl.role !== 'FREELANCER') throw new Error('FREELANCER_NOT_FOUND');
      candidateName = `${fl.firstName} ${fl.lastName}`.trim();
      candidateUserId = fl.id;
    }

    const assignment: AssignmentDocument = {
      id: `asgn-${crypto.randomUUID().slice(0, 8)}`,
      projectId,
      candidateId,
      candidateUserId,
      candidateName,
      channel,
      status: 'PENDING',
      priorityRank: 0,
      matchScore: 100,
      matchExplanation: `Manual Admin Override: ${overrideReason}`,
      reservationId,
      overrideReason,
      overriddenBy: adminUser.id,
      expiresAt: new Date(Date.now() + 24 * 3600000).toISOString(),
      createdAt: new Date().toISOString(),
    };
    sqliteStore.saveAssignment(assignment);
    db.updateProject(projectId, { status: 'ASSIGNMENT_PENDING' });

    if (candidateUserId) {
      db.createNotification({
        userId: candidateUserId,
        type: 'CONTRACT_RECEIVED',
        title: `Direct Project Assignment: ${project.title}`,
        message: `Admin assigned you to "${project.title}". Reason: ${overrideReason}`,
        entityType: 'project',
        entityId: projectId,
        link: channel === 'INTERNAL_STAFF' ? '/staff/dashboard' : '/freelancer/dashboard',
      });
    }

    db.createAuditLog({
      userId: adminUser.id,
      userEmail: adminUser.email,
      action: 'ADMIN_MANUAL_ASSIGNMENT_OVERRIDE',
      details: { projectId, candidateId, channel, overrideReason, assignmentId: assignment.id },
    });

    return assignment;
  },
};
