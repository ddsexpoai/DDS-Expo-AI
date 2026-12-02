import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { db } from '../models/db';
import { aiProvider, AIProviderError, sanitizePromptInput } from '../services/ai/aiProvider';
import { AIAgentType, AIRiskLevel } from '../types';

const AGENT_GUIDANCE: Record<AIAgentType, { role: string; schema: string }> = {
  PROJECT_AGENT: {
    role: 'Project Scope & Architecture Agent for DDS Expo AI',
    schema: `{
      "summaryText": "string (clear markdown/bullet executive scoping analysis)",
      "structuredOutput": {
        "estimatedDurationDays": "number | null",
        "recommendedBudgetMin": "number | null",
        "recommendedBudgetMax": "number | null",
        "milestones": [{ "name": "string", "percent": "number", "amount": "number | null" }],
        "keySkills": ["string"],
        "keyRisks": ["string"]
      }
    }`,
  },
  FREELANCER_AGENT: {
    role: 'Freelancer Proposal & Positioning Coach for DDS Expo AI',
    schema: `{
      "summaryText": "string (draft proposal pitch and positioning recommendations based strictly on input context)",
      "structuredOutput": {
        "recommendedApproach": ["string"],
        "suggestedQuestionsForClient": ["string"],
        "recommendedDeliverableDays": "number | null",
        "keySkillsToHighlight": ["string"]
      }
    }`,
  },
  SELLER_AGENT: {
    role: 'Client Hiring & Technical Screening Agent for DDS Expo AI',
    schema: `{
      "summaryText": "string (candidate evaluation criteria, risk considerations, and screening checklist)",
      "structuredOutput": {
        "evaluationCriteria": ["string"],
        "riskSignalsToCheck": ["string"],
        "interviewQuestions": ["string"]
      }
    }`,
  },
  MATCHING_AGENT: {
    role: 'Semantic Marketplace Compatibility Agent for DDS Expo AI',
    schema: `{
      "summaryText": "string (factual compatibility and skill-gap analysis)",
      "structuredOutput": {
        "requiredSkills": ["string"],
        "compatibilityDimensions": ["string"],
        "matchingRecommendations": ["string"]
      }
    }`,
  },
  SUPPORT_AGENT: {
    role: 'Trust, Support & Policy Mediation Triage Agent for DDS Expo AI',
    schema: `{
      "summaryText": "string (neutral policy-aligned triage guidance noting human review requirements for financial actions)",
      "structuredOutput": {
        "issueCategory": "string",
        "suggestedAction": "string",
        "requiresHumanEscalation": "boolean",
        "checklist": ["string"]
      }
    }`,
  },
  RISK_AGENT: {
    role: 'Risk, Compliance & Anti-Circumvention Intelligence Agent for DDS Expo AI',
    schema: `{
      "summaryText": "string (factual compliance & anomaly assessment without inventing unverified scores)",
      "structuredOutput": {
        "riskIndicators": ["string"],
        "complianceChecksRequired": ["string"],
        "recommendedGovernanceAction": "string"
      }
    }`,
  },
  ADMIN_ASSISTANT: {
    role: 'Executive Platform Governance Assistant for DDS Expo AI',
    schema: `{
      "summaryText": "string (executive governance analysis and recommended administrative controls)",
      "structuredOutput": {
        "auditFindings": ["string"],
        "recommendedActions": ["string"],
        "requiresHumanSignOff": "boolean"
      }
    }`,
  },
};

export async function runAgentTask(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const userId = req.user?.id;
    const userRole = req.user?.role || 'FREELANCER';
    if (!userId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const {
      agentType,
      actionName,
      inputPrompt,
      contextPayload,
      riskLevel = 'LOW_RISK',
      allowedTools = ['search', 'marketplace_db', 'calculator'],
      deniedTools = ['direct_fund_transfer', 'system_config_override'],
    } = req.body;

    if (!agentType || !actionName || !inputPrompt) {
      res.status(400).json({ success: false, message: 'agentType, actionName, and inputPrompt are required' });
      return;
    }

    const typedAgent = (AGENT_GUIDANCE[agentType as AIAgentType] ? agentType : 'ADMIN_ASSISTANT') as AIAgentType;
    const guidance = AGENT_GUIDANCE[typedAgent];

    const prompt = `Execute the following DDS Expo AI agent directive faithfully without fabricating fake client histories, fake metrics, or fake transaction statuses.

Agent Type: ${typedAgent}
Action Name: ${String(actionName)}
Operator Role: ${userRole}
Risk Level Gate: ${String(riskLevel)}
Allowed Tools: ${Array.isArray(allowedTools) ? allowedTools.join(', ') : 'none'}
Context Payload: ${contextPayload ? sanitizePromptInput(JSON.stringify(contextPayload)) : 'None'}

Directive:
${sanitizePromptInput(String(inputPrompt))}`;

    const aiResult = await aiProvider.generateStructuredOutput<{
      summaryText: string;
      structuredOutput: Record<string, any>;
    }>(
      prompt,
      guidance.schema,
      `You are the ${guidance.role}. Produce accurate, actionable analysis grounded strictly in the provided context.`
    );

    db.logAIUsage({
      userId,
      feature: `AGENT_${typedAgent}`,
      provider: aiResult.provider,
      model: aiResult.model,
      inputTokens: aiResult.inputTokens,
      outputTokens: aiResult.outputTokens,
      estimatedCost: aiResult.inputTokens * 0.00000015 + aiResult.outputTokens * 0.0000006,
      durationMs: aiResult.durationMs,
      success: true,
    });

    const outputResult = aiResult.result?.summaryText || JSON.stringify(aiResult.result, null, 2);
    const structuredOutput = aiResult.result?.structuredOutput || {};

    const task = db.createAIAgentTask({
      userId,
      userRole,
      agentType: typedAgent,
      actionName,
      riskLevel: riskLevel as AIRiskLevel,
      allowedTools,
      deniedTools,
      inputPrompt,
      contextPayload,
      outputResult,
      structuredOutput,
      durationMs: aiResult.durationMs,
    });

    res.status(201).json({
      success: true,
      message:
        task.executionStatus === 'AWAITING_APPROVAL'
          ? 'Task submitted and queued for human approval'
          : 'Agent task executed successfully',
      task,
    });
  } catch (err: any) {
    if (err instanceof AIProviderError) {
      db.logAIUsage({
        userId: req.user?.id,
        feature: 'AGENT_ORCHESTRATOR',
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
        inputTokens: 0,
        outputTokens: 0,
        estimatedCost: 0,
        durationMs: 0,
        success: false,
      });
      res.status(err.code === 'AI_NOT_CONFIGURED' ? 503 : 502).json({
        success: false,
        code: err.code,
        message: err.message,
      });
      return;
    }
    res.status(500).json({ success: false, message: err.message || 'Failed to execute agent task' });
  }
}

export async function listAgentTasks(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const userId = req.user?.role === 'ADMIN' ? undefined : req.user?.id;
    const agentType = req.query.agentType as AIAgentType | undefined;
    const status = req.query.status as string | undefined;

    const tasks = db.listAIAgentTasks(userId, agentType, status);
    res.json({ success: true, tasks });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message || 'Failed to list agent tasks' });
  }
}

export async function getAgentTaskById(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const task = db.getAIAgentTaskById(id);
    if (!task) {
      res.status(404).json({ success: false, message: 'Agent task not found' });
      return;
    }
    res.json({ success: true, task });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message || 'Failed to fetch agent task' });
  }
}

export async function approveAgentTask(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const userId = req.user?.id;
    const { id } = req.params;
    if (!userId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const task = db.approveAIAgentTask(id, userId);
    if (!task) {
      res.status(404).json({ success: false, message: 'Task not found' });
      return;
    }

    res.json({ success: true, message: 'Agent action approved and executed', task });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message || 'Failed to approve task' });
  }
}

export async function rejectAgentTask(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const userId = req.user?.id;
    const { id } = req.params;
    const { reason = 'Rejected by operator' } = req.body;
    if (!userId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const task = db.rejectAIAgentTask(id, userId, reason);
    if (!task) {
      res.status(404).json({ success: false, message: 'Task not found' });
      return;
    }

    res.json({ success: true, message: 'Agent action rejected', task });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message || 'Failed to reject task' });
  }
}

export async function getAgentCapabilities(_req: AuthenticatedRequest, res: Response): Promise<void> {
  res.json({
    success: true,
    agents: [
      {
        type: 'PROJECT_AGENT',
        title: 'Project Scope & Architecture Agent',
        description: 'Auto-generates technical scope, milestone breakdowns, budget estimations and deliverables specifications.',
        defaultRisk: 'LOW_RISK',
        tools: ['marketplace_db', 'budget_calculator', 'milestone_planner'],
      },
      {
        type: 'FREELANCER_AGENT',
        title: 'Freelancer Pitch & Win-Rate Agent',
        description: 'Drafts competitive proposals, tunes rate positioning, and matches certified portfolio items to project specs.',
        defaultRisk: 'LOW_RISK',
        tools: ['portfolio_matcher', 'rate_benchmarking', 'pitch_tuner'],
      },
      {
        type: 'SELLER_AGENT',
        title: 'Client Hiring & Candidate Screener Agent',
        description: 'Analyzes applicant proposals, builds comparative scoring matrices, and drafts tailored technical interview questions.',
        defaultRisk: 'LOW_RISK',
        tools: ['applicant_ranker', 'resume_parser', 'interview_assistant'],
      },
      {
        type: 'MATCHING_AGENT',
        title: 'Semantic Marketplace Matcher Agent',
        description: 'Computes deep multi-vector compatibility across verified skillsets, timezone overlap, and historical delivery velocity.',
        defaultRisk: 'LOW_RISK',
        tools: ['vector_skill_matcher', 'reputation_graph', 'availability_index'],
      },
      {
        type: 'SUPPORT_AGENT',
        title: 'Support & Mediation Triage Agent',
        description: 'Synthesizes platform terms, reviews milestone evidence, and guides conflict resolution.',
        defaultRisk: 'MEDIUM_RISK',
        tools: ['dispute_history', 'policy_kb', 'resolution_suggester'],
      },
      {
        type: 'RISK_AGENT',
        title: 'Risk & Fraud Intelligence Agent',
        description: 'Scans for anomalous activity, suspicious velocity, duplicate accounts, and anti-circumvention signals.',
        defaultRisk: 'HIGH_RISK',
        tools: ['velocity_scanner', 'ip_geolocation', 'identity_crosscheck'],
      },
      {
        type: 'ADMIN_ASSISTANT',
        title: 'Executive Platform Governance Assistant',
        description: 'Executes platform-wide compliance audits, generates regulatory tax reports, and summarizes platform dispute metrics.',
        defaultRisk: 'HIGH_RISK',
        tools: ['escrow_auditor', 'tax_compliance_engine', 'incident_dispatcher'],
      },
    ],
  });
}
