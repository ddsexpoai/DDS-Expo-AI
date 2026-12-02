import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Paperclip,
  CheckCircle2,
  Bookmark,
  Share2,
  ShieldCheck,
  Send,
  Plus,
  Trash2,
  Edit3,
  RotateCcw,
  ArrowLeft,
} from 'lucide-react';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { Avatar } from '../../components/common/Avatar';
import { Rating } from '../../components/common/Rating';
import { Alert } from '../../components/common/Alert';
import { EmptyState } from '../../components/common/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { marketplaceApi } from '../../services/marketplaceApi';
import { Project, Proposal, ProposalMilestone } from '../../types';
import { formatStatus } from '../../utils/format';

export const ProjectDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [project, setProject] = useState<Project | null>(null);
  const [seller, setSeller] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [existingProposal, setExistingProposal] = useState<Proposal | null>(null);

  const [proposalModalOpen, setProposalModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [loginPromptOpen, setLoginPromptOpen] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [bidAmount, setBidAmount] = useState<number>(0);
  const [estimatedDays, setEstimatedDays] = useState<number>(14);
  const [coverLetter, setCoverLetter] = useState<string>('');
  const [milestones, setMilestones] = useState<ProposalMilestone[]>([
    { description: 'Initial Architecture & Setup', amount: 0, durationDays: 5 },
  ]);

  useEffect(() => {
    async function loadData() {
      if (!id) return;
      setLoading(true);
      try {
        const { project: p, seller: s } = await marketplaceApi.getProjectById(id);
        setProject(p);
        setSeller(s);
        setBidAmount(p.budgetMin || 25000);
      } catch {
        setProject(null);
        setSeller(null);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [id]);

  useEffect(() => {
    async function checkUserProposal() {
      if (!id || !user || user.role !== 'FREELANCER') return;
      try {
        const prop = await marketplaceApi.checkMyProposal(id);
        if (prop) {
          setExistingProposal(prop);
          setBidAmount(prop.bidAmount);
          setEstimatedDays(prop.estimatedDays || 14);
          setCoverLetter(prop.coverLetter);
          if (prop.milestones && prop.milestones.length > 0) {
            setMilestones(prop.milestones);
          }
        }

        const { savedProjectIds } = await marketplaceApi.getSavedProjects();
        if (savedProjectIds.includes(id)) {
          setIsBookmarked(true);
        }
      } catch (err) {
        console.error('Failed to check user proposal status:', err);
      }
    }
    checkUserProposal();
  }, [id, user]);

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleBookmarkToggle = async () => {
    if (!user || user.role !== 'FREELANCER') {
      setLoginPromptOpen(true);
      return;
    }
    if (!project) return;
    try {
      const res = await marketplaceApi.toggleSaveProject(project.id);
      setIsBookmarked(res.isSaved);
    } catch (err) {
      console.error('Bookmark toggle failed:', err);
    }
  };

  const handleOpenProposalModal = () => {
    if (!user) {
      setLoginPromptOpen(true);
      return;
    }
    if (user.role !== 'FREELANCER') {
      setActionError('Only Freelancer accounts can submit proposals. You are currently signed in as ' + user.role);
      return;
    }
    setProposalModalOpen(true);
  };

  const handleAddMilestone = () => {
    setMilestones([...milestones, { description: '', amount: 5000, durationDays: 7 }]);
  };

  const handleRemoveMilestone = (index: number) => {
    setMilestones(milestones.filter((_, i) => i !== index));
  };

  const handleMilestoneChange = (index: number, field: keyof ProposalMilestone, value: any) => {
    const next = [...milestones];
    next[index] = { ...next[index], [field]: value };
    setMilestones(next);
  };

  const handleSubmitProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project) return;
    if (coverLetter.trim().length < 30) {
      setActionError('Cover letter must be at least 30 characters explaining your approach.');
      return;
    }
    if (bidAmount <= 0) {
      setActionError('Please specify a valid bid amount greater than ₹0.');
      return;
    }

    setSubmitting(true);
    setActionError(null);
    try {
      const proposal = await marketplaceApi.submitProposal({
        projectId: project.id,
        coverLetter,
        bidAmount,
        estimatedDays,
        milestones: milestones.filter((m) => m.description.trim().length > 0),
      });

      setExistingProposal(proposal);
      setProposalModalOpen(false);
      setActionSuccess('Your proposal has been submitted to the client! You can track its status in your dashboard.');
      setProject({ ...project, proposalCount: (project.proposalCount || 0) + 1 });
    } catch (err: any) {
      setActionError(err.message || 'Failed to submit proposal');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!existingProposal) return;
    setSubmitting(true);
    setActionError(null);
    try {
      const updated = await marketplaceApi.updateProposal(existingProposal.id, {
        coverLetter,
        bidAmount,
        estimatedDays,
        milestones,
      });
      setExistingProposal(updated);
      setEditModalOpen(false);
      setActionSuccess('Proposal updated successfully.');
    } catch (err: any) {
      setActionError(err.message || 'Failed to update proposal');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdrawProposal = async () => {
    if (!existingProposal) return;
    if (!confirm('Are you sure you want to withdraw your proposal? This cannot be undone.')) return;
    try {
      const withdrawn = await marketplaceApi.withdrawProposal(existingProposal.id);
      setExistingProposal(withdrawn);
      setActionSuccess('Your proposal has been withdrawn.');
      if (project && project.proposalCount > 0) {
        setProject({ ...project, proposalCount: project.proposalCount - 1 });
      }
    } catch (err: any) {
      setActionError(err.message || 'Failed to withdraw proposal');
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center text-brand-muted">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-sm">Loading project specifications...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
        <Breadcrumbs
          items={[
            { label: 'Find Work', href: '/find-work' },
            { label: 'Project Not Found' },
          ]}
        />
        <EmptyState
          icon={<ArrowLeft className="w-6 h-6" />}
          title="Project not found"
          description="This project does not exist or is no longer open for proposals."
          actionLabel="Browse Open Projects"
          onAction={() => navigate('/find-work')}
        />
      </div>
    );
  }

  const budgetMin = Number(project.budgetMin || 0);
  const budgetMax = Number(project.budgetMax || 0);
  const formattedBudget =
    project.budgetType === 'fixed'
      ? `₹${budgetMin.toLocaleString('en-IN')} – ₹${budgetMax.toLocaleString('en-IN')}`
      : `₹${budgetMin.toLocaleString('en-IN')} – ₹${budgetMax.toLocaleString('en-IN')}/hr`;

  const fee = Math.round(bidAmount * 0.1);
  const netEarnings = Math.max(0, bidAmount - fee);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Breadcrumbs
        items={[
          { label: 'Find Work', href: '/find-work' },
          { label: project.categoryName || project.category, href: `/categories` },
          { label: project.title },
        ]}
      />

      {copiedLink && (
        <Alert
          type="success"
          message="Project link copied to clipboard!"
          onDismiss={() => setCopiedLink(false)}
        />
      )}

      {actionSuccess && (
        <Alert
          type="success"
          message={actionSuccess}
          onDismiss={() => setActionSuccess(null)}
        />
      )}

      {actionError && (
        <Alert
          type="error"
          message={actionError}
          onDismiss={() => setActionError(null)}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white rounded-2xl border border-brand-border p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between gap-4 text-xs text-brand-muted border-b border-brand-lavender pb-4">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-brand-primary">
                  {project.subcategoryName || project.subcategory || project.categoryName || project.category}
                </span>
                <span className="text-brand-lilac">·</span>
                <span>
                  Posted{' '}
                  {project.postedTime ||
                    ((project as any).createdAt
                      ? new Date((project as any).createdAt).toLocaleDateString('en-IN')
                      : 'Recently')}
                </span>
                <span className="text-brand-lilac">·</span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-brand-subtle" />
                  <span>{project.isRemote !== false ? 'Remote / India' : project.sellerLocation || 'India'}</span>
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleBookmarkToggle}
                  className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                    isBookmarked
                      ? 'bg-brand-lavender border-brand-lilac text-brand-primary'
                      : 'border-brand-border text-brand-muted hover:text-brand-deep'
                  }`}
                  title={isBookmarked ? 'Saved' : 'Save Project'}
                  aria-label="Bookmark project"
                >
                  <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-brand-primary' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="p-1.5 rounded-lg border border-brand-border text-brand-muted hover:text-brand-deep transition-colors cursor-pointer"
                  title="Share Project"
                  aria-label="Share project"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                    project.status === 'PUBLISHED'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : project.status === 'IN_PROGRESS'
                      ? 'bg-brand-lavender text-brand-primary border border-brand-border'
                      : 'bg-brand-surface text-brand-muted border border-brand-border'
                  }`}
                >
                  {formatStatus(project.status)}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-brand-ink tracking-tight leading-snug">
                {project.title}
              </h1>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-brand-surface rounded-xl border border-brand-border text-xs">
              <div>
                <span className="text-brand-subtle block mb-0.5">Budget</span>
                <span className="font-bold text-brand-ink text-sm tabular-nums">{formattedBudget}</span>
              </div>
              <div>
                <span className="text-brand-subtle block mb-0.5">Experience</span>
                <span className="font-semibold text-brand-ink text-sm">{project.experienceLevel} Level</span>
              </div>
              <div>
                <span className="text-brand-subtle block mb-0.5">Estimated Duration</span>
                <span className="font-semibold text-brand-ink text-sm">{project.duration || project.deadline}</span>
              </div>
              <div>
                <span className="text-brand-subtle block mb-0.5">Project Scope</span>
                <span className="font-semibold text-brand-ink text-sm">{project.scope || 'Medium'} Scope</span>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-brand-deep">
                Project Overview & Requirements
              </h2>
              <p className="text-sm text-brand-ink leading-relaxed whitespace-pre-line">
                {project.description}
              </p>
            </div>

            {project.deliverables && project.deliverables.length > 0 && (
              <div className="space-y-3 pt-4 border-t border-brand-lavender">
                <h2 className="text-sm font-bold uppercase tracking-wider text-brand-deep">
                  Key Deliverables
                </h2>
                <ul className="space-y-2.5 text-xs sm:text-sm text-brand-ink">
                  {project.deliverables.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-brand-primary shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-3 pt-4 border-t border-brand-lavender">
              <h2 className="text-sm font-bold uppercase tracking-wider text-brand-deep">
                Skills & Technologies Required
              </h2>
              <div className="flex flex-wrap gap-2">
                {(project.skills || []).map((skill) => (
                  <span
                    key={skill}
                    className="px-3 py-1 bg-brand-surface border border-brand-border text-brand-deep text-xs font-medium rounded-lg"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            {project.attachments && project.attachments.length > 0 && (
              <div className="space-y-3 pt-4 border-t border-brand-lavender">
                <h2 className="text-sm font-bold uppercase tracking-wider text-brand-deep">
                  Project Attachments
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {project.attachments.map((file, i) => (
                    <div
                      key={i}
                      className="p-3 bg-brand-surface border border-brand-border rounded-lg flex items-center gap-3"
                    >
                      <Paperclip className="w-4 h-4 text-brand-primary shrink-0" />
                      <div className="min-w-0 flex-1 text-xs">
                        <p className="font-semibold text-brand-ink truncate">{file}</p>
                        <p className="text-brand-subtle">Attached Technical File</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3 pt-4 border-t border-brand-lavender text-xs text-brand-muted">
              <h2 className="text-sm font-bold uppercase tracking-wider text-brand-deep">
                Recorded Activity on this Project
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-2">
                <div>
                  <span className="text-brand-subtle block">Submitted Proposals</span>
                  <span className="font-bold text-brand-ink text-sm tabular-nums">
                    {project.proposalCount ?? 0}
                  </span>
                </div>
                <div>
                  <span className="text-brand-subtle block">Project Status</span>
                  <span className="font-bold text-brand-ink text-sm">
                    {formatStatus(project.status)}
                  </span>
                </div>
                <div>
                  <span className="text-brand-subtle block">Client Identity</span>
                  <span className="font-bold text-brand-primary text-sm">
                    {seller?.isVerified ? 'Verified Account' : 'Registered Client'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-5 shadow-xs">
            <div>
              <div className="text-2xl font-black text-brand-ink tabular-nums">
                {formattedBudget}
              </div>
              <p className="text-xs text-brand-muted mt-1">
                {project.budgetType === 'fixed'
                  ? 'Fixed price with milestone releases'
                  : 'Hourly billing with weekly tracking'}
              </p>
            </div>

            {existingProposal && existingProposal.status !== 'WITHDRAWN' ? (
              <div className="space-y-3 p-4 bg-brand-lavender border border-brand-lilac rounded-xl">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-brand-deep">Your Proposal</span>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                      existingProposal.status === 'SHORTLISTED'
                        ? 'bg-amber-100 text-amber-800'
                        : existingProposal.status === 'ACCEPTED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : existingProposal.status === 'REJECTED'
                        ? 'bg-red-100 text-red-800'
                        : 'bg-white text-brand-deep'
                    }`}
                  >
                    {existingProposal.status}
                  </span>
                </div>

                <div className="text-xs space-y-1 text-brand-ink">
                  <p>
                    <strong>Bid:</strong> ₹{Number(existingProposal.bidAmount || 0).toLocaleString('en-IN')} ({existingProposal.estimatedDays || 14} days)
                  </p>
                  <p className="line-clamp-2 text-brand-muted text-[11px] italic">
                    "{existingProposal.coverLetter}"
                  </p>
                </div>

                {existingProposal.status === 'SUBMITTED' && (
                  <div className="flex gap-2 pt-2 border-t border-brand-border">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 text-xs"
                      onClick={() => setEditModalOpen(true)}
                      leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                    >
                      Edit Proposal
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs text-red-600 hover:text-red-700"
                      onClick={handleWithdrawProposal}
                      leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                    >
                      Withdraw
                    </Button>
                  </div>
                )}
              </div>
            ) : existingProposal?.status === 'WITHDRAWN' ? (
              <div className="p-3 bg-brand-surface border border-brand-border rounded-lg text-xs text-brand-muted">
                You withdrew your proposal for this project.
                <button
                  onClick={() => setProposalModalOpen(true)}
                  className="block mt-1 text-brand-primary font-semibold hover:underline cursor-pointer"
                >
                  Submit a new proposal →
                </button>
              </div>
            ) : (
              <Button
                variant="primary"
                size="lg"
                className="w-full font-semibold shadow-xs"
                onClick={handleOpenProposalModal}
                leftIcon={<Send className="w-4 h-4" />}
              >
                Submit a Proposal
              </Button>
            )}

            <div className="flex items-center gap-2 text-xs text-brand-muted pt-2 border-t border-brand-lavender">
              <ShieldCheck className="w-4 h-4 text-brand-primary shrink-0" />
              <span>Protected by DDS Expo AI Milestone Governance</span>
            </div>
          </div>

          {seller && (
            <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-brand-deep">
                About the Client
              </h3>

              <div className="flex items-center gap-3">
                <Avatar name={seller.company || seller.name || project.sellerName} size="md" />
                <div className="min-w-0">
                  <span className="text-sm font-bold text-brand-ink truncate block">
                    {seller.company || project.sellerCompany}
                  </span>
                  <p className="text-xs text-brand-muted">{seller.name || project.sellerName}</p>
                </div>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-brand-lavender text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-brand-muted">Rating</span>
                  {Number(seller.reviewCount ?? 0) > 0 && Number(seller.rating) > 0 ? (
                    <Rating rating={Number(seller.rating)} reviewCount={Number(seller.reviewCount)} />
                  ) : (
                    <span className="text-xs text-brand-subtle">No reviews yet</span>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-brand-muted">Location</span>
                  <span className="font-medium text-brand-ink">{seller.location || project.sellerLocation || 'India'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-brand-muted">Projects Posted</span>
                  <span className="font-semibold text-brand-ink tabular-nums">
                    {seller.projectsPosted ?? 1}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-brand-muted">Member Since</span>
                  <span className="text-brand-ink">{seller.memberSince || '2025'}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal
        isOpen={proposalModalOpen}
        onClose={() => setProposalModalOpen(false)}
        title="Submit a Proposal"
        description={`Bidding on: ${project.title}`}
        maxWidth="lg"
      >
        <form onSubmit={handleSubmitProposal} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="projectdetailspage-your-total-bid-amount-inr" className="block text-xs font-semibold text-brand-ink mb-1.5">
                Your Total Bid Amount (₹ INR)
              </label>
              <input id="projectdetailspage-your-total-bid-amount-inr"
                type="number"
                min="100"
                value={bidAmount}
                onChange={(e) => setBidAmount(Number(e.target.value))}
                className="w-full text-xs bg-brand-surface border border-brand-border rounded-lg p-2.5 font-semibold text-brand-ink"
                required
              />
              <p className="text-[11px] text-brand-muted mt-1">
                Client's budget: {formattedBudget}
              </p>
            </div>

            <div>
              <label htmlFor="projectdetailspage-estimated-delivery-days" className="block text-xs font-semibold text-brand-ink mb-1.5">
                Estimated Delivery (Days)
              </label>
              <input id="projectdetailspage-estimated-delivery-days"
                type="number"
                min="1"
                value={estimatedDays}
                onChange={(e) => setEstimatedDays(Number(e.target.value))}
                className="w-full text-xs bg-brand-surface border border-brand-border rounded-lg p-2.5 font-semibold text-brand-ink"
                required
              />
              <p className="text-[11px] text-brand-muted mt-1">
                Client timeline: {project.duration || project.deadline}
              </p>
            </div>
          </div>

          <div className="bg-brand-surface border border-brand-border rounded-lg p-3 text-xs space-y-1.5">
            <div className="flex justify-between text-brand-muted">
              <span>Proposal Bid:</span>
              <span className="font-semibold text-brand-ink tabular-nums">₹{bidAmount.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-brand-subtle text-[11px]">
              <span>DDS Expo AI Service Fee (10%):</span>
              <span className="text-red-600 tabular-nums">-₹{fee.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between font-bold text-emerald-700 pt-1 border-t border-brand-border text-xs">
              <span>Estimated Net Earnings:</span>
              <span className="tabular-nums">₹{netEarnings.toLocaleString('en-IN')}</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <label className="font-semibold text-brand-ink">Cover Letter</label>
              <span className={`text-[11px] ${coverLetter.length >= 30 ? 'text-emerald-700' : 'text-brand-subtle'}`}>
                {coverLetter.length}/30 min chars
              </span>
            </div>
            <textarea
              rows={5}
              value={coverLetter}
              onChange={(e) => setCoverLetter(e.target.value)}
              placeholder="Explain why you are the best fit for this project. Outline your technical approach, previous relevant experience, and timeline..."
              className="w-full text-xs bg-white border border-brand-border rounded-lg p-3 focus:outline-none focus:border-brand-primary"
              required
            />
          </div>

          <div className="space-y-3 pt-2 border-t border-brand-lavender">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-brand-ink">Project Milestones</h4>
                <p className="text-[11px] text-brand-muted">Break work down into phased deliverables</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs"
                onClick={handleAddMilestone}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
              >
                Add Milestone
              </Button>
            </div>

            <div className="space-y-2">
              {milestones.map((m, idx) => (
                <div key={idx} className="flex gap-2 items-center">
                  <input
                    type="text"
                    placeholder="Milestone description"
                    value={m.description}
                    onChange={(e) => handleMilestoneChange(idx, 'description', e.target.value)}
                    className="flex-1 text-xs bg-white border border-brand-border rounded-lg p-2"
                  />
                  <input
                    type="number"
                    placeholder="₹ Amount"
                    value={m.amount}
                    onChange={(e) => handleMilestoneChange(idx, 'amount', Number(e.target.value))}
                    className="w-28 text-xs bg-white border border-brand-border rounded-lg p-2"
                  />
                  <input
                    type="number"
                    placeholder="Days"
                    value={m.durationDays}
                    onChange={(e) => handleMilestoneChange(idx, 'durationDays', Number(e.target.value))}
                    className="w-20 text-xs bg-white border border-brand-border rounded-lg p-2"
                  />
                  {milestones.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMilestone(idx)}
                      className="p-1.5 text-brand-subtle hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-brand-lavender">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setProposalModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={submitting}
              leftIcon={<Send className="w-3.5 h-3.5" />}
            >
              Submit Proposal Now
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Edit Submitted Proposal"
        description="Update your bid details or cover letter before client review"
        maxWidth="lg"
      >
        <form onSubmit={handleEditProposal} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="projectdetailspage-bid-amount-inr" className="block text-xs font-semibold text-brand-ink mb-1">Bid Amount (₹ INR)</label>
              <input id="projectdetailspage-bid-amount-inr"
                type="number"
                value={bidAmount}
                onChange={(e) => setBidAmount(Number(e.target.value))}
                className="w-full text-xs bg-brand-surface border border-brand-border rounded-lg p-2"
                required
              />
            </div>
            <div>
              <label htmlFor="projectdetailspage-estimated-days" className="block text-xs font-semibold text-brand-ink mb-1">Estimated Days</label>
              <input id="projectdetailspage-estimated-days"
                type="number"
                value={estimatedDays}
                onChange={(e) => setEstimatedDays(Number(e.target.value))}
                className="w-full text-xs bg-brand-surface border border-brand-border rounded-lg p-2"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="projectdetailspage-cover-letter" className="block text-xs font-semibold text-brand-ink mb-1">Cover Letter</label>
            <textarea id="projectdetailspage-cover-letter"
              rows={5}
              value={coverLetter}
              onChange={(e) => setCoverLetter(e.target.value)}
              className="w-full text-xs bg-white border border-brand-border rounded-lg p-2"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-brand-lavender">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={submitting}
            >
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={loginPromptOpen}
        onClose={() => setLoginPromptOpen(false)}
        title="Freelancer Sign In Required"
        description="Sign in to DDS Expo AI to submit proposals on approved projects"
      >
        <div className="space-y-4 text-xs text-brand-muted">
          <p>
            You must be logged in with a <strong>Freelancer Account</strong> to submit proposals and bookmark projects.
          </p>
          <div className="flex flex-col gap-2 pt-2">
            <Button
              variant="primary"
              size="md"
              className="w-full"
              onClick={() => navigate('/freelancer/login')}
            >
              Log in as Freelancer
            </Button>
            <Button
              variant="outline"
              size="md"
              className="w-full"
              onClick={() => navigate('/freelancer/register')}
            >
              Create Freelancer Profile
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
