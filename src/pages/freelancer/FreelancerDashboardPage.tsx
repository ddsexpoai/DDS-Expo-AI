import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  TrendingUp,
  Clock,
  Briefcase,
  DollarSign,
  CheckCircle2,
  ArrowUpRight,
  Search,
  Award,
  Settings,
  Bookmark,
  FileText,
  RotateCcw,
  Edit3,
  Trash2,
  Check,
  XCircle,
  MessageSquare,
  Shield,
  LifeBuoy,
  Sparkles,
  FolderGit2,
  Plus,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { Alert } from '../../components/common/Alert';
import { FreelancerProfile } from '../../types/auth';
import { Proposal, Project } from '../../types';
import { marketplaceApi } from '../../services/marketplaceApi';
import { ddsApi } from '../../services/ddsApi';
import { ContractsEscrowWorkspace } from '../../components/finance/ContractsEscrowWorkspace';
import { WalletEarningsWorkspace } from '../../components/finance/WalletEarningsWorkspace';
import { ChatWorkspace } from '../../components/chat/ChatWorkspace';
import { TrustVerificationCenter } from '../../components/trust/TrustVerificationCenter';
import { DisputesSupportModal } from '../../components/trust/DisputesSupportModal';
import { OrganizationManager } from '../../components/growth/OrganizationManager';
import { SubscriptionManager } from '../../components/growth/SubscriptionManager';
import { ReferralRewardsHub } from '../../components/growth/ReferralRewardsHub';
import { ReputationBadgeShowcase } from '../../components/growth/ReputationBadgeShowcase';
import { DeveloperPortal } from '../../components/growth/DeveloperPortal';
import { AIAgentOrchestrator } from '../../components/growth/AIAgentOrchestrator';
import { SkillAssessmentsHub } from '../../components/growth/SkillAssessmentsHub';
import { DashboardErrorBoundary } from '../../components/common/ErrorBoundary';
import { formatStatus } from '../../utils/format';

export const FreelancerDashboardPage: React.FC = () => {
  const { user, profile } = useAuth();
  const flProfile = profile as FreelancerProfile;

  // Real backend proposals, saved projects, matched assignments & portfolio
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [savedProjects, setSavedProjects] = useState<Project[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [portfolioItems, setPortfolioItems] = useState<any[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loadingData, setLoadingData] = useState(true);

  const [decliningAssignment, setDecliningAssignment] = useState<any | null>(null);
  const [declineReason, setDeclineReason] = useState('');
  const [pfTitle, setPfTitle] = useState('');
  const [pfDesc, setPfDesc] = useState('');
  const [pfTech, setPfTech] = useState('');
  const [pfUrl, setPfUrl] = useState('');
  const [pfCategory, setPfCategory] = useState<'SELF_REPORTED' | 'EXTERNAL_VERIFIED'>('SELF_REPORTED');

  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = (searchParams.get('tab') || '').toUpperCase();
  const validTabs = ['PROPOSALS', 'CONTRACTS', 'AI-AGENTS', 'SKILLS', 'DEVELOPER', 'TEAMS', 'MEMBERSHIP', 'REWARDS', 'MESSAGES', 'EARNINGS', 'TRUST', 'SAVED'];
  const [activeMainTab, setActiveMainTab] = useState<string>(
    validTabs.includes(tabParam) ? tabParam : 'PROPOSALS'
  );

  useEffect(() => {
    if (tabParam && validTabs.includes(tabParam)) {
      setActiveMainTab(tabParam);
    }
  }, [tabParam]);

  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Support / Dispute Modal
  const [disputeModalOpen, setDisputeModalOpen] = useState(false);
  const [disputeProjectId, setDisputeProjectId] = useState('proj-1');
  const [disputeContractId, setDisputeContractId] = useState('con-001');

  // Proposal Modals
  const [viewingProposal, setViewingProposal] = useState<Proposal | null>(null);
  const [editingProposal, setEditingProposal] = useState<Proposal | null>(null);
  const [editBidAmount, setEditBidAmount] = useState<number>(0);
  const [editEstimatedDays, setEditEstimatedDays] = useState<number>(14);
  const [editCoverLetter, setEditCoverLetter] = useState<string>('');
  const [submittingEdit, setSubmittingEdit] = useState(false);

  // Feedback notifications
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadFreelancerData = async () => {
    try {
      setLoadingData(true);
      const [propData, savedData, assignData, pfData] = await Promise.all([
        marketplaceApi.getMyProposals(statusFilter !== 'ALL' ? statusFilter : undefined),
        marketplaceApi.getSavedProjects(),
        ddsApi.getMyAssignments(true).catch(() => []),
        ddsApi.listPortfolio().catch(() => []),
      ]);
      setProposals(propData.proposals);
      setCounts(propData.counts);
      setSavedProjects(savedData.savedProjects);
      setAssignments(assignData);
      setPortfolioItems(pfData);
    } catch (err: any) {
      console.warn('Could not load freelancer data:', err);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    loadFreelancerData();
  }, [statusFilter]);

  // Handle edit proposal
  const openEditModal = (prop: Proposal) => {
    setEditingProposal(prop);
    setEditBidAmount(prop.bidAmount);
    setEditEstimatedDays(prop.estimatedDays || 14);
    setEditCoverLetter(prop.coverLetter);
  };

  const handleSaveProposalEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProposal) return;
    setSubmittingEdit(true);
    setErrorMsg(null);
    try {
      const updated = await marketplaceApi.updateProposal(editingProposal.id, {
        bidAmount: editBidAmount,
        estimatedDays: editEstimatedDays,
        coverLetter: editCoverLetter,
      });

      setProposals((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
      setEditingProposal(null);
      setSuccessMsg('Proposal updated successfully.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update proposal');
    } finally {
      setSubmittingEdit(false);
    }
  };

  // Handle withdraw proposal
  const handleWithdraw = async (propId: string) => {
    if (!confirm('Are you sure you want to withdraw this proposal?')) return;
    try {
      const withdrawn = await marketplaceApi.withdrawProposal(propId);
      setProposals((prev) => prev.map((p) => (p.id === propId ? withdrawn : p)));
      setSuccessMsg('Proposal withdrawn.');
      loadFreelancerData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to withdraw proposal');
    }
  };

  // Remove saved project
  const handleRemoveSaved = async (projectId: string) => {
    try {
      await marketplaceApi.toggleSaveProject(projectId);
      setSavedProjects((prev) => prev.filter((p) => p.id !== projectId));
      setSuccessMsg('Removed from bookmarks.');
    } catch (err: any) {
      setErrorMsg('Failed to update saved project');
    }
  };

  const realCompletion = flProfile?.profileCompletion ?? 80;

  return (
    <DashboardLayout role="freelancer">
      <div className="space-y-8">
        {/* Status Alerts */}
        {successMsg && <Alert type="success" message={successMsg} onDismiss={() => setSuccessMsg(null)} />}
        {errorMsg && <Alert type="error" message={errorMsg} onDismiss={() => setErrorMsg(null)} />}

        {/* Welcome Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-brand-border shadow-2xs">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-brand-ink tracking-tight">
                {(() => {
                  const hour = new Date().getHours();
                  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
                  return user?.firstName ? `${greeting}, ${user.firstName}` : greeting;
                })()}
              </h1>
              {user?.isVerified && (
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Verified Specialist
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-brand-muted mt-1">
              {flProfile?.professionalTitle ? (
                <span>Title: <strong className="text-brand-ink">{flProfile.professionalTitle}</strong> · </span>
              ) : null}
              You have <strong className="text-brand-ink">{counts.submitted || proposals.length} active proposals</strong> and{' '}
              <strong className="text-brand-ink">{savedProjects.length} bookmarked projects</strong>.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button to="/freelancer/settings" variant="outline" size="md" leftIcon={<Settings className="w-4 h-4" />}>
                Settings
            </Button>
            <Button to="/find-work" variant="primary" size="md" leftIcon={<Search className="w-4 h-4" />}>
                Find Projects
            </Button>
          </div>
        </div>

        {/* 4 Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-xl border border-brand-border flex flex-col justify-between space-y-3 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-brand-muted">
              <span>Submitted Proposals</span>
              <span className="text-brand-primary font-medium text-[11px]">Active</span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-brand-ink tabular-nums">
              {counts.submitted ?? proposals.filter((p) => p.status === 'SUBMITTED').length}
            </div>
            <div className="text-[11px] text-brand-subtle border-t border-brand-lavender pt-2">
              Awaiting client review
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-brand-border flex flex-col justify-between space-y-3 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-brand-subtle">
              <span>Shortlisted Bids</span>
              <span className="text-amber-700 font-medium text-[11px]">High interest</span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-brand-ink tabular-nums">
              {counts.shortlisted ?? proposals.filter((p) => p.status === 'SHORTLISTED').length}
            </div>
            <div className="text-[11px] text-brand-subtle border-t border-brand-border pt-2">
              Shortlisted by clients
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-brand-border flex flex-col justify-between space-y-3 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-brand-subtle">
              <span>Saved Projects</span>
              <span className="text-emerald-700 font-medium text-[11px]">Bookmarked</span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-brand-ink tabular-nums">
              {savedProjects.length}
            </div>
            <div className="text-[11px] text-brand-subtle border-t border-brand-border pt-2">
              Saved for later application
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-brand-border flex flex-col justify-between space-y-3 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-brand-subtle">
              <span>Hourly Rate</span>
              <span className="text-brand-subtle font-medium text-[11px]">Base</span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-brand-ink tabular-nums">
              ₹{(flProfile?.hourlyRate || 1500).toLocaleString('en-IN')}/hr
            </div>
            <div className="text-[11px] text-brand-subtle border-t border-brand-border pt-2">
              Standard billing rate
            </div>
          </div>
        </div>

        <DashboardErrorBoundary sectionName={activeMainTab || 'Freelancer Workspace'}>
        {activeMainTab === 'CONTRACTS' ? (
          <ContractsEscrowWorkspace />
        ) : activeMainTab === 'AI-AGENTS' ? (
          <AIAgentOrchestrator />
        ) : activeMainTab === 'SKILLS' ? (
          <SkillAssessmentsHub />
        ) : activeMainTab === 'DEVELOPER' ? (
          <DeveloperPortal />
        ) : activeMainTab === 'TEAMS' ? (
          <OrganizationManager />
        ) : activeMainTab === 'MEMBERSHIP' ? (
          <SubscriptionManager />
        ) : activeMainTab === 'REWARDS' ? (
          <ReferralRewardsHub />
        ) : activeMainTab === 'MESSAGES' ? (
          <ChatWorkspace />
        ) : activeMainTab === 'EARNINGS' ? (
          <WalletEarningsWorkspace />
        ) : activeMainTab === 'TRUST' ? (
          <div className="space-y-6">
            <ReputationBadgeShowcase />
            <TrustVerificationCenter />
          </div>
        ) : (
          /* Main Work Area: Tabs for My Proposals & Bookmarks */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column (8 cols): Matched Invitations, My Proposals, Saved Projects & Portfolio */}
            <div className="lg:col-span-8 space-y-6">
              {assignments.length > 0 && (
                <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-brand-deep flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-brand-primary" />
                      <span>AI Matched Project Invitations ({assignments.length})</span>
                    </h2>
                  </div>
                  <div className="space-y-3">
                    {assignments.map((a) => (
                      <div key={a.id} className="p-4 rounded-xl bg-brand-surface border border-brand-border space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-brand-ink">{a.projectTitle}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-brand-border text-brand-primary">
                            {formatStatus(a.status)} · {Math.round(a.matchScore)}% Match
                          </span>
                        </div>
                        <p className="text-brand-muted">{a.explanation}</p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          {a.status === 'PENDING' && (
                            <>
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={async () => {
                                  await ddsApi.acceptAssignment(a.id);
                                  setSuccessMsg('Project assignment accepted!');
                                  loadFreelancerData();
                                }}
                              >
                                Accept Assignment
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setDecliningAssignment(a)}
                              >
                                Decline
                              </Button>
                            </>
                          )}
                          {a.status === 'ACCEPTED' && (
                            <Button to={`/projects/${a.projectId}/workspace`} variant="primary" size="sm" rightIcon={<ExternalLink className="w-3.5 h-3.5" />}>
                                Open Project Workspace
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white rounded-xl border border-brand-border p-6 space-y-6">
                {/* Main Subtabs Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-brand-lavender pb-4">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveMainTab('PROPOSALS')}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      activeMainTab === 'PROPOSALS'
                        ? 'bg-brand-primary text-white shadow-2xs'
                        : 'text-brand-muted hover:bg-brand-lavender hover:text-brand-deep'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>My Proposals ({proposals.length})</span>
                  </button>

                  <button
                    onClick={() => setActiveMainTab('SAVED')}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      activeMainTab === 'SAVED'
                        ? 'bg-brand-primary text-white shadow-2xs'
                        : 'text-brand-muted hover:bg-brand-lavender hover:text-brand-deep'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>Saved Jobs ({savedProjects.length})</span>
                  </button>
                </div>

                {/* Status Filter for proposals */}
                {activeMainTab === 'PROPOSALS' && (
                  <div className="flex items-center gap-1.5 overflow-x-auto text-[11px] font-semibold">
                    {['ALL', 'SUBMITTED', 'SHORTLISTED', 'ACCEPTED', 'WITHDRAWN'].map((st) => (
                      <button
                        key={st}
                        onClick={() => setStatusFilter(st)}
                        className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
                          statusFilter === st
                            ? 'bg-brand-deep text-white'
                            : 'bg-brand-surface text-brand-muted hover:bg-brand-lavender'
                        }`}
                      >
                        {st === 'ALL' ? 'All' : st}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Proposals Tab Content */}
              {activeMainTab === 'PROPOSALS' ? (
                loadingData ? (
                  <div className="py-8 text-center text-xs text-brand-subtle">Loading your proposals...</div>
                ) : proposals.length > 0 ? (
                  <div className="divide-y divide-brand-lavender">
                    {proposals.map((prop) => (
                      <div
                        key={prop.id}
                        className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                                prop.status === 'SHORTLISTED'
                                  ? 'bg-amber-100 text-amber-800'
                                  : prop.status === 'ACCEPTED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : prop.status === 'REJECTED'
                                  ? 'bg-red-100 text-red-800'
                                  : prop.status === 'WITHDRAWN'
                                  ? 'bg-brand-lavender text-brand-subtle'
                                  : 'bg-brand-lavender text-brand-primary'
                              }`}
                            >
                              {formatStatus(prop.status)}
                            </span>
                            <span className="text-xs text-brand-subtle">·</span>
                            <span className="text-xs text-brand-subtle">
                              Applied {new Date(prop.createdAt || Date.now()).toLocaleDateString()}
                            </span>
                          </div>

                          <Link
                            to={`/projects/${prop.projectId}`}
                            className="text-sm font-bold text-brand-ink hover:text-brand-primary transition-colors block truncate"
                          >
                            {prop.projectTitle || prop.project?.title || 'Project Proposal'}
                          </Link>

                          <div className="flex items-center gap-3 text-xs text-brand-subtle flex-wrap">
                            <span>
                              Bid: <strong className="text-brand-ink tabular-nums">₹{(prop.bidAmount || 0).toLocaleString('en-IN')}</strong>
                            </span>
                            <span>·</span>
                            <span>Timeline: {prop.estimatedDays} days</span>
                            {prop.clientNotes && (
                              <span className="text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                Client Note: {prop.clientNotes}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Actions for proposal */}
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-xs"
                            onClick={() => setViewingProposal(prop)}
                          >
                            View
                          </Button>

                          {prop.status === 'SUBMITTED' && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-xs"
                                onClick={() => openEditModal(prop)}
                                leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                              >
                                Edit
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-xs text-red-600 hover:text-red-700"
                                onClick={() => handleWithdraw(prop.id)}
                              >
                                Withdraw
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-10 border border-dashed border-brand-border rounded-xl space-y-3">
                    <FileText className="w-8 h-8 text-brand-lilac mx-auto" />
                    <p className="text-sm font-semibold text-brand-muted">No proposals found under this filter.</p>
                    <Button to="/find-work" variant="primary" size="sm" leftIcon={<Search className="w-3.5 h-3.5" />}>
                        Browse Available Projects
                    </Button>
                  </div>
                )
              ) : (
                /* Saved Jobs Tab Content */
                savedProjects.length > 0 ? (
                  <div className="divide-y divide-brand-border">
                    {savedProjects.map((p) => (
                      <div
                        key={p.id}
                        className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0 flex-1">
                          <Link
                            to={`/projects/${p.id}`}
                            className="text-sm font-bold text-brand-ink hover:text-brand-primary transition-colors block truncate"
                          >
                            {p.title}
                          </Link>
                          <div className="flex items-center gap-3 text-xs text-brand-muted">
                            <span>
                              Budget: ₹{(p.budgetMin || 0).toLocaleString('en-IN')} – ₹{(p.budgetMax || 0).toLocaleString('en-IN')}
                            </span>
                            <span>·</span>
                            <span>{p.categoryName || p.category}</span>
                            <span>·</span>
                            <span>{p.proposalCount || 0} proposals</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Button to={`/projects/${p.id}`} variant="primary" size="sm">
                              Apply Now
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-brand-subtle hover:text-red-600"
                            onClick={() => handleRemoveSaved(p.id)}
                            title="Remove bookmark"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-10 border border-dashed border-brand-border rounded-xl space-y-3">
                    <Bookmark className="w-8 h-8 text-brand-light mx-auto" />
                    <p className="text-sm font-semibold text-brand-ink">You haven't bookmarked any projects yet.</p>
                    <Button to="/find-work" variant="primary" size="sm">
                        Explore Marketplace
                    </Button>
                  </div>
                )
              )}
            </div>

            {/* Verified Portfolio Section */}
            <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-brand-deep flex items-center gap-2">
                <FolderGit2 className="w-4 h-4 text-brand-primary" />
                <span>Portfolio & Proof of Work ({portfolioItems.length})</span>
              </h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!pfTitle.trim() || !pfDesc.trim()) return;
                  await ddsApi.createPortfolio({
                    title: pfTitle.trim(),
                    description: pfDesc.trim(),
                    category: pfCategory,
                    technologies: pfTech.split(',').map((s) => s.trim()).filter(Boolean),
                    liveUrl: pfUrl.trim() || undefined,
                  });
                  setPfTitle('');
                  setPfDesc('');
                  setPfTech('');
                  setPfUrl('');
                  setSuccessMsg('Portfolio item submitted.');
                  loadFreelancerData();
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-brand-surface p-4 rounded-xl border border-brand-border text-xs"
              >
                <input
                  type="text"
                  value={pfTitle}
                  onChange={(e) => setPfTitle(e.target.value)}
                  placeholder="Project title"
                  className="border border-brand-lilac rounded-lg p-2 bg-white"
                  required
                />
                <select
                  aria-label="Portfolio item type"
                  value={pfCategory}
                  onChange={(e) => setPfCategory(e.target.value as any)}
                  className="border border-brand-lilac rounded-lg p-2 bg-white"
                >
                  <option value="SELF_REPORTED">Self-Reported Portfolio</option>
                  <option value="EXTERNAL_VERIFIED">External Proof (Request Verification)</option>
                </select>
                <textarea
                  rows={2}
                  value={pfDesc}
                  onChange={(e) => setPfDesc(e.target.value)}
                  placeholder="Architecture & key deliverables..."
                  className="sm:col-span-2 border border-brand-lilac rounded-lg p-2 bg-white"
                  required
                />
                <input
                  type="text"
                  value={pfTech}
                  onChange={(e) => setPfTech(e.target.value)}
                  placeholder="Tech stack (React, Node.js)"
                  className="border border-brand-lilac rounded-lg p-2 bg-white"
                />
                <input
                  type="url"
                  value={pfUrl}
                  onChange={(e) => setPfUrl(e.target.value)}
                  placeholder="Live / Repo URL (optional)"
                  className="border border-brand-lilac rounded-lg p-2 bg-white"
                />
                <div className="sm:col-span-2 flex justify-end">
                  <Button type="submit" variant="primary" size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />}>
                    Add Portfolio Item
                  </Button>
                </div>
              </form>
              <div className="space-y-2 text-xs">
                {portfolioItems.map((item) => (
                  <div key={item.id} className="p-3 rounded-lg border border-brand-border flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-brand-ink">
                        {item.title}{' '}
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-brand-lavender text-brand-primary ml-1">
                          {item.category} · {item.verificationStatus}
                        </span>
                      </p>
                      <p className="text-brand-muted mt-0.5">{item.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => ddsApi.deletePortfolio(item.id).then(loadFreelancerData)}
                      className="text-brand-subtle hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column (4 cols): Profile Strength & Quick Actions */}
          <div className="lg:col-span-4 space-y-6">
            {/* Real Profile Strength Meter */}
            <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-brand-subtle">
                  Profile Strength
                </h3>
                <span className="text-xs font-bold text-brand-primary tabular-nums">
                  {realCompletion}% Complete
                </span>
              </div>

              <div className="w-full bg-brand-lavender rounded-full h-2 overflow-hidden">
                <div
                  className="bg-brand-primary h-2 rounded-full transition-all duration-300"
                  style={{ width: `${realCompletion}%` }}
                />
              </div>

              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="text-brand-ink">Account Registered</span>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-700">+20%</span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${
                        flProfile?.professionalTitle ? 'text-emerald-500' : 'text-brand-lilac'
                      }`}
                    />
                    <span className="text-brand-ink">Professional Title</span>
                  </div>
                  <span className="text-[11px] font-semibold text-brand-primary">+10%</span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${
                        flProfile?.skills?.length ? 'text-emerald-500' : 'text-brand-lilac'
                      }`}
                    />
                    <span className="text-brand-ink">Technical Skills</span>
                  </div>
                  <span className="text-[11px] font-semibold text-brand-primary">+15%</span>
                </div>
              </div>

              <div className="pt-2">
                <Button to="/freelancer/settings" variant="outline" size="sm" className="w-full">
                    Update Profile & Portfolio
                </Button>
              </div>
            </div>

            {/* Success Tip */}
            <div className="bg-brand-surface border border-brand-border rounded-xl p-5 space-y-2 text-xs text-brand-ink">
              <div className="flex items-center gap-1.5 font-bold text-brand-deep">
                <Award className="w-4 h-4 text-brand-primary" />
                <span>Freelancer Success Tip</span>
              </div>
              <p className="text-brand-muted leading-relaxed">
                Clear milestone schedules and realistic delivery timelines significantly improve proposal acceptance rates.
              </p>
            </div>
          </div>
        </div>
      )}
        </DashboardErrorBoundary>
      </div>

      {/* --- PROPOSAL DETAILS MODAL --- */}
      <Modal
        isOpen={Boolean(viewingProposal)}
        onClose={() => setViewingProposal(null)}
        title="Proposal Details"
        description={viewingProposal?.projectTitle || 'Project Proposal'}
        maxWidth="lg"
      >
        {viewingProposal && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3 bg-brand-surface rounded-lg border border-brand-border">
              <div>
                <span className="text-[11px] text-brand-muted block">Bid Amount:</span>
                <span className="text-base font-extrabold text-brand-ink tabular-nums">
                  ₹{Number(viewingProposal.bidAmount || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-brand-muted block">Status:</span>
                <span className="text-xs font-bold uppercase tracking-wider text-brand-primary">
                  {viewingProposal.status}
                </span>
              </div>
            </div>

            {viewingProposal.clientNotes && (
              <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-amber-900">
                <strong>Feedback from Client:</strong> {viewingProposal.clientNotes}
              </div>
            )}

            <div>
              <span className="font-semibold text-brand-ink block mb-1">Cover Letter:</span>
              <p className="p-3 bg-white rounded border border-brand-border whitespace-pre-line leading-relaxed text-brand-ink">
                {viewingProposal.coverLetter}
              </p>
            </div>

            {viewingProposal.milestones && viewingProposal.milestones.length > 0 && (
              <div>
                <span className="font-semibold text-brand-ink block mb-1">Milestones:</span>
                <div className="space-y-1.5">
                  {viewingProposal.milestones.map((m, i) => (
                    <div key={i} className="flex justify-between p-2 bg-brand-surface rounded border border-brand-border">
                      <span>{m.description}</span>
                      <span className="font-semibold text-brand-ink">₹{Number(m.amount || 0).toLocaleString('en-IN')} ({m.durationDays} days)</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-between items-center pt-2 border-t border-brand-lavender">
              <Link to={`/projects/${viewingProposal.projectId}`} className="text-brand-primary font-semibold hover:underline">
                View Project Page →
              </Link>
              <Button variant="primary" size="sm" onClick={() => setViewingProposal(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* --- EDIT PROPOSAL MODAL --- */}
      <Modal
        isOpen={Boolean(editingProposal)}
        onClose={() => setEditingProposal(null)}
        title="Edit Proposal"
        description="Update your bid details"
        maxWidth="lg"
      >
        <form onSubmit={handleSaveProposalEdit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="freelancerdashboardpage-bid-amount" className="block text-xs font-semibold text-brand-muted mb-1">Bid Amount ($)</label>
              <input id="freelancerdashboardpage-bid-amount"
                type="number"
                value={editBidAmount}
                onChange={(e) => setEditBidAmount(Number(e.target.value))}
                className="w-full text-xs bg-brand-surface border border-brand-lilac rounded-lg p-2 font-semibold"
                required
              />
            </div>
            <div>
              <label htmlFor="freelancerdashboardpage-estimated-days" className="block text-xs font-semibold text-brand-muted mb-1">Estimated Days</label>
              <input id="freelancerdashboardpage-estimated-days"
                type="number"
                value={editEstimatedDays}
                onChange={(e) => setEditEstimatedDays(Number(e.target.value))}
                className="w-full text-xs bg-brand-surface border border-brand-lilac rounded-lg p-2 font-semibold"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="freelancerdashboardpage-cover-letter" className="block text-xs font-semibold text-brand-muted mb-1">Cover Letter</label>
            <textarea id="freelancerdashboardpage-cover-letter"
              rows={5}
              value={editCoverLetter}
              onChange={(e) => setEditCoverLetter(e.target.value)}
              className="w-full text-xs bg-white border border-brand-lilac rounded-lg p-2.5"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-brand-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditingProposal(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={submittingEdit}
            >
              Save Updates
            </Button>
          </div>
        </form>
      </Modal>

      {/* Decline Assignment Modal */}
      <Modal
        isOpen={Boolean(decliningAssignment)}
        onClose={() => setDecliningAssignment(null)}
        title="Decline Matched Project Invitation"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!decliningAssignment || !declineReason.trim()) return;
            await ddsApi.declineAssignment(decliningAssignment.id, declineReason.trim());
            setDecliningAssignment(null);
            setDeclineReason('');
            setSuccessMsg('Assignment declined.');
            loadFreelancerData();
          }}
          className="space-y-4"
        >
          <textarea
            rows={3}
            value={declineReason}
            onChange={(e) => setDeclineReason(e.target.value)}
            placeholder="Reason for declining..."
            className="w-full text-xs border border-brand-lilac rounded-lg p-2.5"
            required
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setDecliningAssignment(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" size="sm">
              Confirm Decline
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
};
