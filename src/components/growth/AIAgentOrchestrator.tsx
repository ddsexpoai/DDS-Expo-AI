import React, { useState, useEffect } from 'react';
import {
  Bot,
  Sparkles,
  Shield,
  CheckCircle2,
  XCircle,
  Clock,
  Play,
  Layers,
  ChevronRight,
  TrendingUp,
  AlertTriangle,
  Zap,
} from 'lucide-react';
import {
  ecosystemApi,
  AIAgentType,
  AIAgentTaskItem,
} from '../../services/ecosystemApi';

interface AgentDef {
  type: AIAgentType;
  name: string;
  roleTag: string;
  description: string;
  icon: string;
  color: string;
  presetPrompts: string[];
}

const AGENTS: AgentDef[] = [
  {
    type: 'PROJECT_AGENT',
    name: 'Project Architect Agent',
    roleTag: 'Seller / Client',
    description: 'Auto-scopes project requirements, generates structured milestones, and recommends optimal budget ranges.',
    icon: '🏗️',
    color: 'from-brand-primary to-brand-secondary',
    presetPrompts: [
      'Scope a Next.js 15 & Supabase SaaS MVP with subscription billing',
      'Break down a React Native iOS & Android fitness tracking application into 4 milestone deliverables',
      'Estimate optimal budget and timeline for a high-traffic AI chat application',
    ],
  },
  {
    type: 'FREELANCER_AGENT',
    name: 'Freelancer Win-Rate Agent',
    roleTag: 'Freelancer / Agency',
    description: 'Generates high-converting proposal pitches, analyzes competitor bid pricing, and selects best portfolio proofs.',
    icon: '🚀',
    color: 'from-brand-primary to-brand-secondary',
    presetPrompts: [
      'Write a high-converting technical pitch for a Fintech React project',
      'Optimize my hourly rate benchmark for a 3-month Senior Full-Stack role',
      'Highlight my verified skill badges in an enterprise proposal cover letter',
    ],
  },
  {
    type: 'SELLER_AGENT',
    name: 'Client Hiring Screener Agent',
    roleTag: 'Seller / Enterprise',
    description: 'Ranks incoming proposal bids, identifies talent risk signals, and drafts customized technical interview questions.',
    icon: '🎯',
    color: 'from-brand-deep to-brand-primary',
    presetPrompts: [
      'Analyze 5 candidate proposals and generate a shortlisting matrix',
      'Draft 4 in-depth technical screening questions for a backend Node.js contractor',
      'Review milestone deliverable against scope specifications before escrow release',
    ],
  },
  {
    type: 'MATCHING_AGENT',
    name: 'Semantic Matcher Agent',
    roleTag: 'Platform Ecosystem',
    description: 'Calculates multi-vector compatibility across skill sets, timezone overlap, and historical delivery velocity.',
    icon: '⚡',
    color: 'from-brand-deep to-brand-secondary',
    presetPrompts: [
      'Compute compatibility score between my freelancer profile and Project #102',
      'Analyze talent market supply for full-stack TypeScript engineers in GMT-5',
    ],
  },
  {
    type: 'SUPPORT_AGENT',
    name: 'Dispute & Policy Triage Agent',
    roleTag: 'Trust & Safety',
    description: 'Reviews contract terms, analyzes evidence files, and suggests fair dispute resolution agreements.',
    icon: '⚖️',
    color: 'from-brand-primary to-brand-deep',
    presetPrompts: [
      'Triage a milestone delivery revision dispute under platform TOS Section 8',
      'Synthesize escrow fund release guidelines for completed deliverables',
    ],
  },
  {
    type: 'RISK_AGENT',
    name: 'Risk & Fraud Intelligence Agent',
    roleTag: 'Enterprise / Admin',
    description: 'Scans for anomalous transaction velocity, IP geolocation mismatches, and anti-circumvention indicators.',
    icon: '🛡️',
    color: 'from-brand-hover to-brand-vivid',
    presetPrompts: [
      'Run comprehensive trust & compliance audit on new contractor account',
      'Verify contractor tax residency and international payment compliance',
    ],
  },
];

export const AIAgentOrchestrator: React.FC = () => {
  const [selectedAgent, setSelectedAgent] = useState<AgentDef>(AGENTS[0]);
  const [promptText, setPromptText] = useState(AGENTS[0].presetPrompts[0]);
  const [riskLevel, setRiskLevel] = useState<'LOW_RISK' | 'MEDIUM_RISK' | 'HIGH_RISK'>('LOW_RISK');

  const [running, setRunning] = useState(false);
  const [activeTask, setActiveTask] = useState<AIAgentTaskItem | null>(null);
  const [allTasks, setAllTasks] = useState<AIAgentTaskItem[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [filterTab, setFilterTab] = useState<'all' | 'pending' | 'completed'>('all');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [rejectingTaskId, setRejectingTaskId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('Requires manual review');

  useEffect(() => {
    loadTasks();
  }, []);

  const loadTasks = async () => {
    setLoadingTasks(true);
    try {
      const res = await ecosystemApi.listAgentTasks();
      if (res.success) {
        setAllTasks(res.tasks || []);
      } else {
        setErrorMessage((res as any).message || 'Failed to load agent tasks');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to load agent tasks');
    } finally {
      setLoadingTasks(false);
    }
  };

  const handleRunAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptText.trim()) return;

    setRunning(true);
    setErrorMessage(null);
    try {
      const res = await ecosystemApi.runAgentTask({
        agentType: selectedAgent.type,
        actionName: `execute_${selectedAgent.type.toLowerCase()}`,
        inputPrompt: promptText,
        riskLevel,
      });

      if (res.success && res.task) {
        setActiveTask(res.task);
        setAllTasks((prev) => [res.task, ...prev]);
      } else {
        setErrorMessage(res.message || 'Agent execution failed. Please try again.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Agent execution failed.');
    } finally {
      setRunning(false);
    }
  };

  const handleApprove = async (id: string) => {
    setErrorMessage(null);
    try {
      const res = await ecosystemApi.approveAgentTask(id);
      if (res.success && res.task) {
        setAllTasks((prev) => prev.map((t) => (t.id === id ? res.task : t)));
        if (activeTask?.id === id) setActiveTask(res.task);
      } else {
        setErrorMessage((res as any).message || 'Failed to approve agent task');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to approve agent task');
    }
  };

  const handleOpenReject = (id: string) => {
    setRejectionReason('Requires manual review');
    setRejectingTaskId(id);
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingTaskId || !rejectionReason.trim()) return;

    setErrorMessage(null);
    try {
      const res = await ecosystemApi.rejectAgentTask(rejectingTaskId, rejectionReason.trim());
      if (res.success && res.task) {
        setAllTasks((prev) => prev.map((t) => (t.id === rejectingTaskId ? res.task : t)));
        if (activeTask?.id === rejectingTaskId) setActiveTask(res.task);
        setRejectingTaskId(null);
      } else {
        setErrorMessage((res as any).message || 'Failed to reject agent task');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to reject agent task');
    }
  };

  const filteredTasks = allTasks.filter((t) => {
    if (filterTab === 'pending') return t.approvalStatus === 'PENDING_APPROVAL';
    if (filterTab === 'completed') return t.executionStatus === 'COMPLETED';
    return true;
  });

  return (
    <div className="space-y-8">
      {/* Error Banner */}
      {errorMessage && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="font-semibold text-rose-700 hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="dds-gradient-dark rounded-2xl p-6 lg:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 text-brand-mist rounded-full text-xs font-semibold uppercase tracking-wider mb-4 border border-white/25">
            <Bot className="w-3.5 h-3.5" />
            Controlled Agent Orchestration Engine
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-white mb-2">
            AI Agents & Human-Approved Automations
          </h1>
          <p className="text-brand-mist/90 text-sm lg:text-base leading-relaxed">
            Deploy specialized task-bounded AI agents to accelerate candidate sourcing, scope milestones, optimize pitch win-rates, and enforce governance rules with strict human approval gates.
          </p>
        </div>
      </div>

      {/* Agents Selector Grid */}
      <div>
        <h2 className="text-base font-bold text-brand-ink mb-3 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-brand-primary" />
          Select AI Agent Capability
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {AGENTS.map((agent) => {
            const isSelected = selectedAgent.type === agent.type;
            return (
              <button
                key={agent.type}
                onClick={() => {
                  setSelectedAgent(agent);
                  setPromptText(agent.presetPrompts[0]);
                  setRiskLevel(agent.type === 'RISK_AGENT' ? 'HIGH_RISK' : 'LOW_RISK');
                }}
                className={`p-5 rounded-2xl border text-left transition-all relative overflow-hidden flex flex-col justify-between cursor-pointer ${
                  isSelected
                    ? 'border-brand-primary ring-2 ring-brand-border shadow-md bg-brand-surface'
                    : 'border-brand-border bg-white hover:border-brand-light hover:shadow-sm'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-2xl">{agent.icon}</span>
                    <span className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-brand-lavender text-brand-deep border border-brand-border">
                      {agent.roleTag}
                    </span>
                  </div>
                  <h3 className="font-bold text-brand-ink text-sm mb-1">{agent.name}</h3>
                  <p className="text-xs text-brand-muted line-clamp-2">{agent.description}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-brand-border/60 flex items-center justify-between text-xs font-semibold text-brand-primary">
                  <span>{isSelected ? 'Active Agent' : 'Select Agent'}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Execution Console & Live Output */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Interactive Prompt Console */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-brand-border p-6 shadow-sm flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-brand-border/60 mb-4">
              <div className="flex items-center gap-2.5">
                <span className="text-xl">{selectedAgent.icon}</span>
                <div>
                  <h3 className="font-bold text-brand-ink text-sm">{selectedAgent.name}</h3>
                  <p className="text-xs text-brand-muted">Configured with Role Scopes & Permission Bounds</p>
                </div>
              </div>
              <span className="px-2.5 py-0.5 text-xs bg-brand-lavender text-brand-primary border border-brand-border font-semibold rounded-md">
                Active
              </span>
            </div>

            {/* Presets */}
            <div className="mb-4">
              <label className="block text-xs font-bold text-brand-ink uppercase tracking-wider mb-2">
                Preset Scenarios
              </label>
              <div className="space-y-1.5">
                {selectedAgent.presetPrompts.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPromptText(preset)}
                    className={`w-full text-left p-2 rounded-xl text-xs transition-all border cursor-pointer ${
                      promptText === preset
                        ? 'border-brand-primary bg-brand-lavender text-brand-deep font-medium'
                        : 'border-brand-border text-brand-muted hover:bg-brand-surface'
                    }`}
                  >
                    "{preset}"
                  </button>
                ))}
              </div>
            </div>

            {/* Form */}
            <form onSubmit={handleRunAgent} className="space-y-4">
              <div>
                <label htmlFor="aiagentorchestrator-input-directives-context" className="block text-xs font-bold text-brand-ink uppercase tracking-wider mb-1.5">
                  Input Directives / Context
                </label>
                <textarea id="aiagentorchestrator-input-directives-context"
                  rows={4}
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  placeholder="Enter task requirements or parameters for the agent..."
                  className="w-full px-3.5 py-2.5 bg-brand-surface border border-brand-border rounded-xl text-xs text-brand-ink focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-brand-muted uppercase tracking-wider mb-1.5">
                  Governance Risk Level Gate
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setRiskLevel('LOW_RISK')}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                      riskLevel === 'LOW_RISK'
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                        : 'border-brand-border text-brand-muted'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    Low Risk (Auto)
                  </button>

                  <button
                    type="button"
                    onClick={() => setRiskLevel('MEDIUM_RISK')}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                      riskLevel === 'MEDIUM_RISK'
                        ? 'border-amber-500 bg-amber-50 text-amber-800'
                        : 'border-brand-border text-brand-muted'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Medium Risk
                  </button>

                  <button
                    type="button"
                    onClick={() => setRiskLevel('HIGH_RISK')}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                      riskLevel === 'HIGH_RISK'
                        ? 'border-rose-500 bg-rose-50 text-rose-800'
                        : 'border-brand-border text-brand-muted'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    High Risk (Approval)
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={running}
                className="w-full py-3 dds-gradient-primary hover:opacity-95 text-white rounded-xl text-sm font-bold shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {running ? (
                  <>
                    <Clock className="w-4 h-4 animate-spin" />
                    Orchestrating Agent Reasoning...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    Execute Agent Task
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Right: Live Output Display */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-brand-border p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-brand-border/60 mb-4">
              <h3 className="font-bold text-brand-ink text-sm flex items-center gap-2">
                <Bot className="w-4 h-4 text-brand-primary" />
                Live Agent Task Output
              </h3>
              {activeTask && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    activeTask.approvalStatus === 'PENDING_APPROVAL'
                      ? 'bg-amber-50 text-amber-700'
                      : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {activeTask.executionStatus}
                </span>
              )}
            </div>

            {!activeTask ? (
              <div className="py-16 text-center text-brand-subtle text-xs flex flex-col items-center">
                <Bot className="w-12 h-12 mb-2 opacity-30 text-brand-primary" />
                Select an agent scenario and execute to review verified outputs and recommendations.
              </div>
            ) : (
              <div className="space-y-4">
                {activeTask.approvalStatus === 'PENDING_APPROVAL' && (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
                    <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
                      <AlertTriangle className="w-4 h-4 text-amber-700" />
                      Human-in-the-Loop Approval Required
                    </div>
                    <p className="text-xs text-amber-800">
                      This action has been classified as High Risk. An authorized operator must approve this action before final execution.
                    </p>
                    <div className="flex items-center gap-2 pt-2">
                      <button
                        onClick={() => handleApprove(activeTask.id)}
                        className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve & Execute
                      </button>
                      <button
                        onClick={() => handleOpenReject(activeTask.id)}
                        className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject Action
                      </button>
                    </div>
                  </div>
                )}

                <div className="p-4 bg-brand-ink text-brand-mist rounded-xl text-xs font-mono whitespace-pre-line leading-relaxed max-h-64 overflow-y-auto">
                  {activeTask.outputResult}
                </div>

                {activeTask.structuredOutput && (
                  <div>
                    <h4 className="text-xs font-bold text-brand-ink uppercase tracking-wider mb-2">
                      Structured Payload & Metrics
                    </h4>
                    <pre className="p-3 bg-brand-surface border border-brand-border rounded-xl text-xs text-brand-deep font-mono overflow-x-auto max-h-40">
                      {JSON.stringify(activeTask.structuredOutput, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Human Approval Queue & Task History */}
      <div className="bg-white rounded-2xl border border-brand-border p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-brand-border/60 mb-4">
          <div>
            <h3 className="font-bold text-brand-ink text-base">Agent Orchestration Audit Trail</h3>
            <p className="text-xs text-brand-muted">
              Immutable execution history with permission records and human approval signatures.
            </p>
          </div>

          <div className="flex items-center gap-1.5 bg-brand-lavender p-1 rounded-xl text-xs border border-brand-border">
            <button
              onClick={() => setFilterTab('all')}
              className={`px-3 py-1 rounded-lg font-medium transition-all ${
                filterTab === 'all' ? 'bg-white text-brand-ink shadow-sm' : 'text-brand-muted'
              }`}
            >
              All Tasks ({allTasks.length})
            </button>
            <button
              onClick={() => setFilterTab('pending')}
              className={`px-3 py-1 rounded-lg font-medium transition-all ${
                filterTab === 'pending' ? 'bg-white text-brand-ink shadow-sm' : 'text-brand-muted'
              }`}
            >
              Pending Approval ({allTasks.filter((t) => t.approvalStatus === 'PENDING_APPROVAL').length})
            </button>
            <button
              onClick={() => setFilterTab('completed')}
              className={`px-3 py-1 rounded-lg font-medium transition-all ${
                filterTab === 'completed' ? 'bg-white text-brand-ink shadow-sm' : 'text-brand-muted'
              }`}
            >
              Completed ({allTasks.filter((t) => t.executionStatus === 'COMPLETED').length})
            </button>
          </div>
        </div>

        {filteredTasks.length === 0 ? (
          <div className="p-8 text-center text-brand-subtle text-xs">No agent tasks match this filter.</div>
        ) : (
          <div className="divide-y divide-brand-border/60">
            {filteredTasks.map((t) => (
              <div key={t.id} className="py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-brand-lavender text-brand-primary rounded-xl">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-brand-ink text-xs">{t.agentType}</span>
                      <span className="text-[11px] text-brand-subtle font-mono">({t.actionName})</span>
                    </div>
                    <p className="text-xs text-brand-muted line-clamp-1 max-w-lg">{t.inputPrompt}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      t.executionStatus === 'COMPLETED'
                        ? 'bg-emerald-50 text-emerald-700'
                        : t.executionStatus === 'AWAITING_APPROVAL'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {t.approvalStatus === 'PENDING_APPROVAL' ? 'Awaiting Human Approval' : t.executionStatus}
                  </span>

                  {t.approvalStatus === 'PENDING_APPROVAL' && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleApprove(t.id)}
                        className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-lg"
                        title="Approve"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleOpenReject(t.id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                        title="Reject"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <button
                    onClick={() => setActiveTask(t)}
                    className="text-xs text-brand-primary hover:text-brand-deep font-semibold cursor-pointer"
                  >
                    View Details
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Inline Rejection Reason Modal */}
      {rejectingTaskId && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmReject}
            className="bg-white rounded-2xl border border-brand-border max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <h3 className="text-sm font-bold text-brand-ink">Reject Agent Action</h3>
            <p className="text-xs text-brand-muted">
              Provide an audit-log reason for rejecting this agent task before final execution.
            </p>
            <input
              type="text"
              required
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Specify rejection reason..."
              className="w-full px-3.5 py-2 bg-brand-surface border border-brand-border rounded-xl text-xs text-brand-ink focus:outline-none focus:border-brand-primary"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectingTaskId(null)}
                className="px-3.5 py-1.5 rounded-lg border border-brand-border text-xs font-semibold text-brand-muted hover:bg-brand-surface cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
