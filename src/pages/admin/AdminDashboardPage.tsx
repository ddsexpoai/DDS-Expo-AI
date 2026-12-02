import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Shield,
  RefreshCw,
  Search,
  Plus,
  CreditCard,
  FileCheck,
  Award,
  CheckCircle2,
  XCircle,
  Users,
  Sliders,
  Globe,
  ExternalLink,
  Trash2,
  Wallet,
  Scale,
  BarChart3,
  Lock,
} from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Button } from '../../components/common/Button';
import { Avatar } from '../../components/common/Avatar';
import { Alert } from '../../components/common/Alert';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { DashboardErrorBoundary } from '../../components/common/ErrorBoundary';
import { FinanceLedgerPanel, DisputesPanel, ModerationReportsPanel } from '../../components/admin/AdminLedgerPanels';
import { useAuth } from '../../context/AuthContext';
import { marketplaceApi } from '../../services/marketplaceApi';
import { ddsApi, BrandSettings } from '../../services/ddsApi';
import { Project, Category, ProjectStatus } from '../../types';
import { AdminPermission } from '../../types/auth';
import { DeveloperPortal } from '../../components/growth/DeveloperPortal';
import { AIAgentOrchestrator } from '../../components/growth/AIAgentOrchestrator';
import { PlatformGovernanceHub } from '../../components/growth/PlatformGovernanceHub';
import { formatStatus } from '../../utils/format';

interface AdminUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: 'FREELANCER' | 'SELLER' | 'STAFF' | 'ADMIN';
  adminPermissions?: AdminPermission[];
  isVerified: boolean;
  isActive: boolean;
  isSuspended: boolean;
  createdAt: string;
}

const ALL_PERMISSIONS: AdminPermission[] = [
  'ALL',
  'USERS',
  'PROJECTS',
  'MATCHING',
  'HR_READ',
  'HR_WRITE',
  'HR_SENSITIVE',
  'FINANCE',
  'AI_MANAGE',
  'AUTOMATION',
  'BRAND_SETTINGS',
  'AUDIT_LOGS',
];

export const AdminDashboardPage: React.FC = () => {
  const { user, refreshSession } = useAuth();
  const [searchParams] = useSearchParams();
  const tabParam = (searchParams.get('tab') || '').toUpperCase();
  const validTabs = [
    'USERS',
    'STAFF',
    'MATCHING',
    'PORTFOLIO',
    'PROJECTS',
    'FINANCE',
    'DISPUTES',
    'REPORTS',
    'BRAND',
    'CATEGORIES',
    'AI-AGENTS',
    'DEVELOPER',
    'GOVERNANCE',
  ];
  const [activeTab, setActiveTab] = useState<string>(validTabs.includes(tabParam) ? tabParam : 'USERS');

  useEffect(() => {
    if (tabParam && validTabs.includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const [usersList, setUsersList] = useState<AdminUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [overviewStats, setOverviewStats] = useState<any | null>(null);
  const [financeData, setFinanceData] = useState<{
    paymentProvider: string;
    contracts: any[];
    invoices: any[];
    payments: any[];
  }>({ paymentProvider: 'DISABLED', contracts: [], invoices: [], payments: [] });
  const [disputesList, setDisputesList] = useState<any[]>([]);
  const [supportTicketsList, setSupportTicketsList] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [projectsList, setProjectsList] = useState<Project[]>([]);
  const [categoriesList, setCategoriesList] = useState<Category[]>([]);
  const [staffList, setStaffList] = useState<any[]>([]);
  const [portfolioQueue, setPortfolioQueue] = useState<any[]>([]);
  const [skillsList, setSkillsList] = useState<any[]>([]);
  const [weights, setWeights] = useState<any | null>(null);
  const [brand, setBrand] = useState<BrandSettings | null>(null);
  const [loading, setLoading] = useState(true);

  // Category modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [subcatsInput, setSubcatsInput] = useState('');

  // Permissions modal
  const [permTarget, setPermTarget] = useState<AdminUser | null>(null);
  const [permRole, setPermRole] = useState<string>('ADMIN');
  const [permSelected, setPermSelected] = useState<AdminPermission[]>([]);

  // Create Staff modal
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [newStaff, setNewStaff] = useState({
    fullName: '',
    email: '',
    phone: '',
    level: 'inhouse',
    designation: '',
    department: 'Web, Tech & AI Automation',
    joiningDate: new Date().toISOString().split('T')[0],
    skills: 'React, TypeScript, Node.js',
    weeklyAvailableHours: 40,
    createLoginAccount: true,
    initialPassword: '',
  });

  // Skill taxonomy quick form
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCategory, setNewSkillCategory] = useState('Engineering');
  const [newSkillSynonyms, setNewSkillSynonyms] = useState('');

  // Matching override modal
  const [overrideProjectId, setOverrideProjectId] = useState<string | null>(null);
  const [overrideCandidateId, setOverrideCandidateId] = useState('');
  const [overrideChannel, setOverrideChannel] = useState<'INTERNAL_STAFF' | 'FREELANCER'>('INTERNAL_STAFF');
  const [overrideReason, setOverrideReason] = useState('');

  const fetchAdminData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('ddsexpo_token');
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

      const [usersRes, overviewRes, projectsRes, catsRes, staffRes, pfRes, skillsRes, weightsRes, brandRes] =
        await Promise.all([
          fetch('/api/admin/users', { headers, credentials: 'include' }),
          fetch('/api/admin/overview', { headers, credentials: 'include' }),
          fetch('/api/projects?status=ALL', { headers, credentials: 'include' }),
          fetch('/api/categories'),
          ddsApi.listInternalStaff().catch(() => []),
          ddsApi.listPortfolioQueue().catch(() => []),
          ddsApi.listSkillTaxonomy().catch(() => []),
          ddsApi.getMatchingWeights().catch(() => null),
          ddsApi.getBrandSettings().catch(() => null),
        ]);

      if (usersRes.ok) {
        const uJson = await usersRes.json();
        if (uJson.success) setUsersList(uJson.data);
      }
      if (overviewRes.ok) {
        const oJson = await overviewRes.json();
        if (oJson.success) {
          if (oJson.data.recentLogs) setAuditLogs(oJson.data.recentLogs);
          if (oJson.data.stats) setOverviewStats(oJson.data.stats);
          if (oJson.data.finance) setFinanceData(oJson.data.finance);
          if (Array.isArray(oJson.data.disputes)) setDisputesList(oJson.data.disputes);
          if (Array.isArray(oJson.data.supportTickets)) setSupportTicketsList(oJson.data.supportTickets);
        }
      }
      if (projectsRes.ok) {
        const pJson = await projectsRes.json();
        if (pJson.success) setProjectsList(pJson.data.projects);
      }
      if (catsRes.ok) {
        const cJson = await catsRes.json();
        if (cJson.success) setCategoriesList(cJson.data.categories);
      }
      setStaffList(staffRes);
      setPortfolioQueue(pfRes);
      setSkillsList(skillsRes);
      if (weightsRes) setWeights(weightsRes);
      if (brandRes) setBrand(brandRes);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to fetch admin data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, []);

  const handleToggleSuspend = async (userId: string) => {
    try {
      const token = localStorage.getItem('ddsexpo_token');
      const res = await fetch(`/api/admin/users/${userId}/suspend`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const json = await res.json();
      if (json.success) {
        setActionFeedback(json.message);
        setUsersList((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, isSuspended: json.data.isSuspended } : u))
        );
      } else {
        setErrorMsg(json.message);
      }
    } catch {
      setErrorMsg('Failed to update suspension status.');
    }
  };

  const handleSavePermissions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!permTarget) return;
    try {
      await ddsApi.updateUserPermissions(permTarget.id, {
        role: permRole,
        adminPermissions: permSelected,
      });
      setPermTarget(null);
      setActionFeedback('User role and permissions updated.');
      fetchAdminData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to update permissions.');
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created: any = await ddsApi.createInternalStaff({
        ...newStaff,
        skills: newStaff.skills.split(',').map((s) => s.trim()).filter(Boolean),
      });
      setStaffModalOpen(false);
      setActionFeedback(`Staff employee created with atomic ID ${created.employeeId}.`);
      fetchAdminData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to create internal staff.');
    }
  };

  const handleSaveWeights = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!weights) return;
    try {
      const updated = await ddsApi.updateMatchingWeights(weights);
      setWeights(updated);
      setActionFeedback('Matching scoring weights saved.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Weights must total 100%.');
    }
  };

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkillName.trim()) return;
    try {
      await ddsApi.upsertSkillTaxonomy({
        canonicalName: newSkillName.trim(),
        category: newSkillCategory,
        synonyms: newSkillSynonyms,
      });
      setNewSkillName('');
      setNewSkillSynonyms('');
      setActionFeedback('Skill taxonomy entry saved.');
      fetchAdminData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save skill.');
    }
  };

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brand) return;
    try {
      const updated = await ddsApi.updateBrandSettings(brand);
      setBrand(updated);
      setActionFeedback('Official DDS Expo AI brand settings saved.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update brand settings.');
    }
  };

  const handleOverrideSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideProjectId || !overrideCandidateId || !overrideReason.trim()) return;
    try {
      await ddsApi.manualOverrideAssignment(overrideProjectId, {
        candidateId: overrideCandidateId,
        channel: overrideChannel,
        overrideReason: overrideReason.trim(),
      });
      setOverrideProjectId(null);
      setOverrideReason('');
      setActionFeedback('Manual assignment override applied and logged.');
      fetchAdminData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to override project assignment.');
    }
  };

  const handleUpdateProjectStatus = async (projectId: string, newStatus: ProjectStatus) => {
    try {
      await marketplaceApi.updateProjectStatus(projectId, newStatus);
      setProjectsList((prev) =>
        prev.map((p) => (p.id === projectId ? { ...p, status: newStatus } : p))
      );
      setActionFeedback(`Project status updated to ${newStatus}.`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update project status');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName || !catDesc) return;
    try {
      const token = localStorage.getItem('ddsexpo_token');
      const subcats = subcatsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name, i) => ({
          id: `sub-${Date.now()}-${i}`,
          name,
          slug: name.toLowerCase().replace(/\s+/g, '-'),
        }));

      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        credentials: 'include',
        body: JSON.stringify({
          name: catName,
          slug: catName.toLowerCase().replace(/\s+/g, '-'),
          description: catDesc,
          icon: 'Folder',
          subcategories: subcats,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setCategoriesList([...categoriesList, json.data.category]);
        setCatModalOpen(false);
        setCatName('');
        setCatDesc('');
        setSubcatsInput('');
        setActionFeedback('Category added successfully.');
      } else {
        setErrorMsg(json.message);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create category');
    }
  };

  const filteredUsers = usersList.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return `${u.firstName} ${u.lastName}`.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    }
    return true;
  });

  const weightSum = weights
    ? Number(weights.technicalSkills) +
      Number(weights.relevantPortfolio) +
      Number(weights.verifiedExperience) +
      Number(weights.availabilityFit) +
      Number(weights.budgetCompatibility) +
      Number(weights.communicationFit) +
      Number(weights.verificationQuality)
    : 100;

  return (
    <DashboardLayout role="admin">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 dds-gradient-dark text-white p-6 rounded-2xl shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-brand-light" />
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                DDS Expo AI Operations &amp; HR Console
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-brand-border mt-1">
              Manage platform users, internal staff roster, AI matching weights, HR ID cards &amp; offer letters, and brand configuration.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button to="/admin/hr/id-cards" variant="primary" size="sm" leftIcon={<CreditCard className="w-3.5 h-3.5" />}>
                ID Card Center
            </Button>
            <Button to="/admin/hr/offer-letters" variant="outline-inverse" size="sm" leftIcon={<FileCheck className="w-3.5 h-3.5" />}>
                Offer Letters
            </Button>
            <Button
              variant="outline-inverse"
              size="sm"
              onClick={fetchAdminData}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            >
              Refresh
            </Button>
          </div>
        </div>

        {actionFeedback && <Alert type="success" message={actionFeedback} onDismiss={() => setActionFeedback(null)} />}
        {errorMsg && <Alert type="error" message={errorMsg} onDismiss={() => setErrorMsg(null)} />}

        {/* 4 Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-xl border border-brand-border space-y-1 shadow-2xs">
            <span className="text-xs text-brand-muted font-medium">Registered Accounts</span>
            <div className="text-3xl font-extrabold text-brand-ink tabular-nums">{usersList.length}</div>
            <p className="text-[11px] text-brand-subtle">Clients, Freelancers, Staff, Admins</p>
          </div>
          <div className="bg-white p-5 rounded-xl border border-brand-border space-y-1 shadow-2xs">
            <span className="text-xs text-brand-muted font-medium">Internal Staff Roster</span>
            <div className="text-3xl font-extrabold text-brand-primary tabular-nums">{staffList.length}</div>
            <p className="text-[11px] text-brand-subtle">Managed DDS delivery engineers</p>
          </div>
          <div className="bg-white p-5 rounded-xl border border-brand-border space-y-1 shadow-2xs">
            <span className="text-xs text-brand-muted font-medium">Total Projects</span>
            <div className="text-3xl font-extrabold text-brand-ink tabular-nums">{projectsList.length}</div>
            <p className="text-[11px] text-emerald-700">Marketplace &amp; Voice AI projects</p>
          </div>
          <div className="bg-white p-5 rounded-xl border border-brand-border space-y-1 shadow-2xs">
            <span className="text-xs text-brand-muted font-medium">Pending Portfolio Reviews</span>
            <div className="text-3xl font-extrabold text-amber-700 tabular-nums">
              {portfolioQueue.filter((p) => p.verificationStatus === 'PENDING').length}
            </div>
            <p className="text-[11px] text-brand-subtle">Awaiting HR verification</p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-brand-border pb-2 overflow-x-auto">
          {[
            { id: 'USERS', label: `Users (${usersList.length})` },
            { id: 'STAFF', label: `Internal Staff (${staffList.length})` },
            { id: 'MATCHING', label: 'Matching & Skills' },
            { id: 'PORTFOLIO', label: `Portfolio Queue (${portfolioQueue.length})` },
            { id: 'PROJECTS', label: `Projects (${projectsList.length})` },
            { id: 'FINANCE', label: 'Finance' },
            { id: 'DISPUTES', label: `Disputes (${disputesList.length})` },
            { id: 'REPORTS', label: 'Reports' },
            { id: 'BRAND', label: 'Brand Settings' },
            { id: 'AI-AGENTS', label: 'AI Orchestrator' },
            { id: 'DEVELOPER', label: 'Developer Ecosystem' },
            { id: 'GOVERNANCE', label: 'Platform Health' },
            { id: 'CATEGORIES', label: `Categories (${categoriesList.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer shrink-0 ${
                activeTab === tab.id ? 'bg-brand-primary text-white' : 'text-brand-muted hover:bg-brand-lavender hover:text-brand-deep'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <DashboardErrorBoundary sectionName={activeTab || 'Admin Console'}>
        {activeTab === 'AI-AGENTS' && <AIAgentOrchestrator />}
        {activeTab === 'DEVELOPER' && <DeveloperPortal />}
        {activeTab === 'GOVERNANCE' && <PlatformGovernanceHub />}

        {/* USERS TAB */}
        {activeTab === 'USERS' && (
          <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink">
                  User Accounts &amp; RBAC ({filteredUsers.length})
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-brand-subtle absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Filter users..."
                    aria-label="Filter users by name or email"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 pr-2.5 py-1.5 text-xs border border-brand-border rounded-lg bg-white text-brand-ink focus:border-brand-primary focus:outline-none"
                  />
                </div>
                <select
                  aria-label="Filter users by role"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="text-xs border border-brand-border rounded-lg px-2.5 py-1.5 bg-white text-brand-ink focus:border-brand-primary focus:outline-none"
                >
                  <option value="all">All Roles</option>
                  <option value="SELLER">Clients</option>
                  <option value="FREELANCER">Freelancers</option>
                  <option value="STAFF">Internal Staff</option>
                  <option value="ADMIN">Admins</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="User accounts table">
              <table className="w-full text-left text-xs">
                <thead className="bg-brand-surface text-brand-muted uppercase tracking-wider text-[10px] border-y border-brand-border">
                  <tr>
                    <th className="py-3 px-3">User</th>
                    <th className="py-3 px-3">Role</th>
                    <th className="py-3 px-3">Email</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-brand-surface">
                      <td className="py-3 px-3 flex items-center gap-2.5 font-medium text-brand-ink">
                        <Avatar name={`${u.firstName} ${u.lastName}`} size="sm" />
                        <div>
                          <p className="font-semibold text-brand-ink">{u.firstName} {u.lastName}</p>
                          <p className="text-[11px] text-brand-subtle">{u.id}</p>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-lavender text-brand-deep border border-brand-border">
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-brand-muted font-mono text-[11px]">{u.email}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            u.isSuspended
                              ? 'bg-red-50 text-red-700'
                              : u.isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-brand-lavender text-brand-muted'
                          }`}
                        >
                          {u.isSuspended ? 'Suspended' : u.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right space-x-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-[11px] h-7 px-2.5"
                          onClick={() => {
                            setPermTarget(u);
                            setPermRole(u.role);
                            setPermSelected(u.adminPermissions || []);
                          }}
                        >
                          Permissions
                        </Button>
                        {u.role !== 'ADMIN' && (
                          <Button
                            variant={u.isSuspended ? 'outline' : 'danger'}
                            size="sm"
                            className="text-[11px] h-7 px-2.5"
                            onClick={() => handleToggleSuspend(u.id)}
                          >
                            {u.isSuspended ? 'Reactivate' : 'Suspend'}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* INTERNAL STAFF TAB */}
        {activeTab === 'STAFF' && (
          <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink flex items-center gap-2">
                  <Users className="w-4 h-4 text-brand-primary" />
                  <span>Internal Staff Directory ({staffList.length})</span>
                </h2>
                <p className="text-xs text-brand-muted">Atomic Employee IDs, live weekly capacity, and HR portal accounts</p>
              </div>
              <Button variant="primary" size="sm" onClick={() => setStaffModalOpen(true)} leftIcon={<Plus className="w-3.5 h-3.5" />}>
                Add Internal Staff
              </Button>
            </div>

            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Internal staff table">
              <table className="w-full text-left text-xs">
                <thead className="bg-brand-surface text-brand-muted uppercase text-[10px] border-y border-brand-border">
                  <tr>
                    <th className="py-2.5 px-3">Employee ID</th>
                    <th className="py-2.5 px-3">Name &amp; Role</th>
                    <th className="py-2.5 px-3">Level</th>
                    <th className="py-2.5 px-3">Capacity</th>
                    <th className="py-2.5 px-3">Skills</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border">
                  {staffList.map((s) => (
                    <tr key={s.id} className="hover:bg-brand-surface">
                      <td className="py-2.5 px-3 font-mono font-bold text-brand-deep">{s.employeeId}</td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-brand-ink">{s.fullName}</p>
                        <p className="text-[11px] text-brand-muted">{s.designation} · {s.department}</p>
                      </td>
                      <td className="py-2.5 px-3 uppercase text-brand-ink">{s.level}</td>
                      <td className="py-2.5 px-3 tabular-nums text-brand-ink">
                        {s.currentWorkloadHours} / {s.weeklyAvailableHours} hrs
                      </td>
                      <td className="py-2.5 px-3 max-w-[220px] truncate text-brand-muted">{(s.skills || []).join(', ')}</td>
                      <td className="py-2.5 px-3">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                          {s.employmentStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* MATCHING & SKILLS TAB */}
        {activeTab === 'MATCHING' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white rounded-xl border border-brand-border p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-brand-primary" />
                  <span>Deterministic Matching Weights</span>
                </h2>
                <span className={`text-xs font-bold ${Math.abs(weightSum - 100) < 0.01 ? 'text-emerald-700' : 'text-red-600'}`}>
                  Total: {weightSum}%
                </span>
              </div>

              {weights && (
                <form onSubmit={handleSaveWeights} className="grid grid-cols-2 gap-3 text-xs">
                  {[
                    { key: 'technicalSkills', label: 'Technical Skills (%)' },
                    { key: 'relevantPortfolio', label: 'Relevant Portfolio (%)' },
                    { key: 'verifiedExperience', label: 'Verified Experience (%)' },
                    { key: 'availabilityFit', label: 'Availability & Capacity (%)' },
                    { key: 'budgetCompatibility', label: 'Budget Compatibility (%)' },
                    { key: 'communicationFit', label: 'Communication Fit (%)' },
                    { key: 'verificationQuality', label: 'Verification Quality (%)' },
                    { key: 'acceptanceTimeoutHours', label: 'Offer Timeout (Hours)' },
                  ].map((field) => (
                    <div key={field.key}>
                      <label htmlFor={`weight-${field.key}`} className="block font-semibold text-brand-ink mb-1">{field.label}</label>
                      <input
                        id={`weight-${field.key}`}
                        type="number"
                        value={weights[field.key]}
                        onChange={(e) => setWeights({ ...weights, [field.key]: Number(e.target.value) })}
                        className="w-full border border-brand-border rounded-lg p-2 focus:border-brand-primary focus:outline-none"
                      />
                    </div>
                  ))}
                  <div className="col-span-2 pt-2">
                    <Button type="submit" variant="primary" size="sm" className="w-full">
                      Save Matching Configuration
                    </Button>
                  </div>
                </form>
              )}
            </div>

            <div className="lg:col-span-6 bg-white rounded-xl border border-brand-border p-6 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink flex items-center gap-2">
                <Award className="w-4 h-4 text-brand-primary" />
                <span>Skill Taxonomy &amp; Synonyms ({skillsList.length})</span>
              </h2>
              <form onSubmit={handleAddSkill} className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <input
                  type="text"
                  value={newSkillName}
                  onChange={(e) => setNewSkillName(e.target.value)}
                  placeholder="Canonical skill (e.g. React)"
                  className="border border-brand-border rounded-lg p-2 focus:border-brand-primary focus:outline-none"
                  required
                />
                <input
                  type="text"
                  value={newSkillSynonyms}
                  onChange={(e) => setNewSkillSynonyms(e.target.value)}
                  placeholder="Synonyms (reactjs, react.js)"
                  className="border border-brand-border rounded-lg p-2 focus:border-brand-primary focus:outline-none"
                />
                <Button type="submit" variant="primary" size="sm">Add Skill</Button>
              </form>
              <div className="divide-y divide-brand-border max-h-64 overflow-y-auto text-xs">
                {skillsList.map((sk) => (
                  <div key={sk.id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-brand-ink">{sk.canonicalName}</span>
                      <span className="text-brand-muted ml-2">({(sk.synonyms || []).join(', ')})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => ddsApi.deleteSkillTaxonomy(sk.id).then(fetchAdminData)}
                      className="text-brand-subtle hover:text-red-600 cursor-pointer p-2 -m-2 rounded-lg"
                      aria-label={`Remove skill ${sk.canonicalName}`}
                      title={`Remove skill ${sk.canonicalName}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* PORTFOLIO QUEUE TAB */}
        {activeTab === 'PORTFOLIO' && (
          <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink">
              Developer Portfolio Verification Queue ({portfolioQueue.length})
            </h2>
            {portfolioQueue.length === 0 ? (
              <p className="text-xs text-brand-subtle py-8 text-center">No portfolio items submitted yet.</p>
            ) : (
              <div className="divide-y divide-brand-border text-xs">
                {portfolioQueue.map((item) => (
                  <div key={item.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-brand-ink">{item.title}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-lavender text-brand-deep">
                          {item.ownerType} · {item.category} · {item.verificationStatus}
                        </span>
                      </div>
                      <p className="text-brand-muted mt-0.5">{item.description}</p>
                    </div>
                    {item.verificationStatus === 'PENDING' && (
                      <div className="flex gap-2 shrink-0">
                        <Button
                          variant="primary"
                          size="sm"
                          leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          onClick={() => ddsApi.verifyPortfolio(item.id, 'VERIFIED', 'EXTERNAL_VERIFIED').then(fetchAdminData)}
                        >
                          Verify
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          leftIcon={<XCircle className="w-3.5 h-3.5" />}
                          onClick={() => ddsApi.verifyPortfolio(item.id, 'REJECTED').then(fetchAdminData)}
                        >
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* PROJECTS TAB */}
        {activeTab === 'PROJECTS' && (
          <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink">
              Projects Moderation &amp; Assignment Override ({projectsList.length})
            </h2>
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Projects table">
              <table className="w-full text-left text-xs">
                <thead className="bg-brand-surface text-brand-muted uppercase text-[10px] border-y border-brand-border">
                  <tr>
                    <th className="py-2.5 px-3">Project</th>
                    <th className="py-2.5 px-3">Client</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border">
                  {projectsList.map((p) => (
                    <tr key={p.id} className="hover:bg-brand-surface">
                      <td className="py-2.5 px-3">
                        <Link to={`/projects/${p.id}/workspace`} className="font-bold text-brand-ink hover:text-brand-primary">
                          {p.title}
                        </Link>
                      </td>
                      <td className="py-2.5 px-3 text-brand-muted">{p.sellerCompany || p.sellerName}</td>
                      <td className="py-2.5 px-3 font-semibold text-brand-deep">{formatStatus(p.status)}</td>
                      <td className="py-2.5 px-3 text-right space-x-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => {
                            setOverrideProjectId(p.id);
                            setOverrideCandidateId(staffList[0]?.id || '');
                          }}
                        >
                          Assign Staff
                        </Button>
                        <Button to={`/projects/${p.id}/workspace`} variant="ghost" size="sm" className="h-7 text-xs" rightIcon={<ExternalLink className="w-3 h-3" />}>
                            Workspace
                        </Button>
                        {p.status === 'PUBLISHED' ? (
                          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleUpdateProjectStatus(p.id, 'ARCHIVED')}>
                            Archive
                          </Button>
                        ) : (
                          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleUpdateProjectStatus(p.id, 'PUBLISHED')}>
                            Publish
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* BRAND SETTINGS TAB */}
        {activeTab === 'BRAND' && brand && (
          <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink flex items-center gap-2">
              <Globe className="w-4 h-4 text-brand-primary" />
              <span>DDS Expo AI Brand &amp; Retention Settings</span>
            </h2>
            <form onSubmit={handleSaveBrand} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label htmlFor="brand-platform-name" className="block font-semibold text-brand-ink mb-1">Platform Name</label>
                <input id="brand-platform-name" type="text" value={brand.platformName} onChange={(e) => setBrand({ ...brand, platformName: e.target.value })} className="w-full border border-brand-border rounded-lg p-2.5 focus:border-brand-primary focus:outline-none" />
              </div>
              <div>
                <label htmlFor="brand-canonical-url" className="block font-semibold text-brand-ink mb-1">Canonical URL</label>
                <input id="brand-canonical-url" type="text" value={brand.canonicalUrl} onChange={(e) => setBrand({ ...brand, canonicalUrl: e.target.value })} className="w-full border border-brand-border rounded-lg p-2.5 focus:border-brand-primary focus:outline-none" />
              </div>
              <div>
                <label htmlFor="brand-legal-entity-name" className="block font-semibold text-brand-ink mb-1">Legal Entity Name</label>
                <input id="brand-legal-entity-name" type="text" value={brand.legalEntity} onChange={(e) => setBrand({ ...brand, legalEntity: e.target.value })} className="w-full border border-brand-border rounded-lg p-2.5 focus:border-brand-primary focus:outline-none" />
              </div>
              <div>
                <label htmlFor="brand-registered-address" className="block font-semibold text-brand-ink mb-1">Registered Address</label>
                <input id="brand-registered-address" type="text" value={brand.registeredAddress} onChange={(e) => setBrand({ ...brand, registeredAddress: e.target.value })} className="w-full border border-brand-border rounded-lg p-2.5 focus:border-brand-primary focus:outline-none" />
              </div>
              <div>
                <label htmlFor="brand-hr-contact-email" className="block font-semibold text-brand-ink mb-1">HR Contact Email</label>
                <input id="brand-hr-contact-email" type="email" value={brand.hrEmail} onChange={(e) => setBrand({ ...brand, hrEmail: e.target.value })} className="w-full border border-brand-border rounded-lg p-2.5 focus:border-brand-primary focus:outline-none" />
              </div>
              <div>
                <label htmlFor="brand-support-email" className="block font-semibold text-brand-ink mb-1">Support Email</label>
                <input id="brand-support-email" type="email" value={brand.supportEmail} onChange={(e) => setBrand({ ...brand, supportEmail: e.target.value })} className="w-full border border-brand-border rounded-lg p-2.5 focus:border-brand-primary focus:outline-none" />
              </div>
              <div>
                <label htmlFor="brand-id-card-website-display" className="block font-semibold text-brand-ink mb-1">ID Card Website Display</label>
                <input id="brand-id-card-website-display" type="text" value={brand.websiteDisplay} onChange={(e) => setBrand({ ...brand, websiteDisplay: e.target.value })} className="w-full border border-brand-border rounded-lg p-2.5 focus:border-brand-primary focus:outline-none" />
              </div>
              <div>
                <label htmlFor="brand-social-handle" className="block font-semibold text-brand-ink mb-1">Social Handle</label>
                <input id="brand-social-handle" type="text" value={brand.socialHandle} onChange={(e) => setBrand({ ...brand, socialHandle: e.target.value })} className="w-full border border-brand-border rounded-lg p-2.5 focus:border-brand-primary focus:outline-none" />
              </div>
              <div>
                <label htmlFor="brand-voice-audio-retention-days" className="block font-semibold text-brand-ink mb-1">Voice Audio Retention (Days)</label>
                <input id="brand-voice-audio-retention-days" type="number" min={1} value={brand.audioRetentionDays} onChange={(e) => setBrand({ ...brand, audioRetentionDays: Number(e.target.value) })} className="w-full border border-brand-border rounded-lg p-2.5 focus:border-brand-primary focus:outline-none" />
              </div>
              <div>
                <label htmlFor="brand-hr-signatory-name" className="block font-semibold text-brand-ink mb-1">Offer Letter Signatory Name</label>
                <input id="brand-hr-signatory-name" type="text" placeholder="e.g. Priya Sharma" value={brand.hrSignatoryName || ''} onChange={(e) => setBrand({ ...brand, hrSignatoryName: e.target.value })} className="w-full border border-brand-border rounded-lg p-2.5 focus:border-brand-primary focus:outline-none" />
              </div>
              <div>
                <label htmlFor="brand-hr-signatory-title" className="block font-semibold text-brand-ink mb-1">Offer Letter Signatory Title</label>
                <input id="brand-hr-signatory-title" type="text" placeholder="e.g. Head of Human Resources" value={brand.hrSignatoryTitle || ''} onChange={(e) => setBrand({ ...brand, hrSignatoryTitle: e.target.value })} className="w-full border border-brand-border rounded-lg p-2.5 focus:border-brand-primary focus:outline-none" />
              </div>
              <div className="sm:col-span-2 pt-2">
                <Button type="submit" variant="primary" size="md">
                  Save Brand &amp; Governance Settings
                </Button>
              </div>
            </form>
          </div>
        )}

        {/* FINANCE & ESCROW TAB */}
        {activeTab === 'FINANCE' && (
          <div className="space-y-6">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-900">
              <Wallet className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Payment Gateway Mode: {financeData.paymentProvider}</p>
                <p className="mt-0.5">
                  Payment processing is currently disabled while the platform is in pre-launch testing mode. Real Razorpay orders, escrow releases, wallet credits, refunds, and payouts are blocked.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-xl border border-brand-border p-5 space-y-1">
                <span className="text-xs text-brand-muted font-medium">Total Contracts</span>
                <div className="text-2xl font-extrabold text-brand-ink tabular-nums">{financeData.contracts.length}</div>
                <p className="text-[11px] text-brand-subtle">Active &amp; completed agreements</p>
              </div>
              <div className="bg-white rounded-xl border border-brand-border p-5 space-y-1">
                <span className="text-xs text-brand-muted font-medium">Recorded Invoices</span>
                <div className="text-2xl font-extrabold text-brand-primary tabular-nums">{financeData.invoices.length}</div>
                <p className="text-[11px] text-brand-subtle">Read-only audit ledger</p>
              </div>
              <div className="bg-white rounded-xl border border-brand-border p-5 space-y-1">
                <span className="text-xs text-brand-muted font-medium">Payment Transactions</span>
                <div className="text-2xl font-extrabold text-brand-ink tabular-nums">{financeData.payments.length}</div>
                <p className="text-[11px] text-brand-subtle">Escrow &amp; milestone ledger</p>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink">
                Invoices &amp; Financial Ledger ({financeData.invoices.length})
              </h2>
              {financeData.invoices.length === 0 ? (
                <p className="text-xs text-brand-muted py-8 text-center">No invoices or financial transactions recorded yet.</p>
              ) : (
                <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Invoices table">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-brand-surface text-brand-muted uppercase text-[10px] border-y border-brand-border">
                      <tr>
                        <th className="py-2.5 px-3">Invoice #</th>
                        <th className="py-2.5 px-3">Project</th>
                        <th className="py-2.5 px-3">Total (INR)</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Issued</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-border">
                      {financeData.invoices.map((inv: any) => (
                        <tr key={inv.id} className="hover:bg-brand-surface">
                          <td className="py-2.5 px-3 font-mono font-bold text-brand-deep">{inv.invoiceNumber || inv.id}</td>
                          <td className="py-2.5 px-3 text-brand-ink">{inv.projectTitle || inv.contractId}</td>
                          <td className="py-2.5 px-3 font-semibold tabular-nums">₹{(inv.total || inv.subtotal || 0).toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-3">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-lavender text-brand-deep">{inv.status}</span>
                          </td>
                          <td className="py-2.5 px-3 text-brand-subtle">{new Date(inv.issuedAt || Date.now()).toLocaleDateString('en-IN')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <FinanceLedgerPanel />
          </div>
        )}

        {/* DISPUTES & SUPPORT TAB */}
        {activeTab === 'DISPUTES' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <DisputesPanel />

            <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink">
                Support Tickets ({supportTicketsList.length})
              </h2>
              {supportTicketsList.length === 0 ? (
                <p className="text-xs text-brand-muted py-8 text-center">No open support tickets.</p>
              ) : (
                <div className="divide-y divide-brand-border text-xs">
                  {supportTicketsList.map((t: any) => (
                    <div key={t.id} className="py-3 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-brand-ink">{t.subject}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-lavender text-brand-deep">
                          {t.status} · {t.priority}
                        </span>
                      </div>
                      <p className="text-brand-muted">{t.userName} ({t.userEmail})</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* PLATFORM REPORTS TAB */}
        {activeTab === 'REPORTS' && (
          <div className="space-y-6">
          <div className="bg-white rounded-xl border border-brand-border p-6 space-y-6">
            <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-brand-primary" />
              <span>DDS Expo AI Operational &amp; HR Analytics Report</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-brand-surface border border-brand-border space-y-1">
                <span className="text-brand-muted font-semibold">Voice AI Intake Sessions</span>
                <p className="text-2xl font-extrabold text-brand-deep tabular-nums">{overviewStats?.totalIntakeSessions ?? 0}</p>
                <span className="text-[11px] text-brand-subtle">Scoped project briefs</span>
              </div>
              <div className="p-4 rounded-xl bg-brand-surface border border-brand-border space-y-1">
                <span className="text-brand-muted font-semibold">Pending Developer Matches</span>
                <p className="text-2xl font-extrabold text-brand-primary tabular-nums">{overviewStats?.pendingAssignments ?? 0}</p>
                <span className="text-[11px] text-brand-subtle">Awaiting developer acceptance</span>
              </div>
              <div className="p-4 rounded-xl bg-brand-surface border border-brand-border space-y-1">
                <span className="text-brand-muted font-semibold">Active Staff ID Cards</span>
                <p className="text-2xl font-extrabold text-emerald-700 tabular-nums">{overviewStats?.activeIdCards ?? 0}</p>
                <span className="text-[11px] text-brand-subtle">CR80 verified badges</span>
              </div>
              <div className="p-4 rounded-xl bg-brand-surface border border-brand-border space-y-1">
                <span className="text-brand-muted font-semibold">Issued Offer Letters</span>
                <p className="text-2xl font-extrabold text-brand-ink tabular-nums">{overviewStats?.issuedOfferLetters ?? 0}</p>
                <span className="text-[11px] text-brand-subtle">Issued &amp; accepted offers</span>
              </div>
            </div>
          </div>
          <ModerationReportsPanel />
          </div>
        )}

        {/* CATEGORIES TAB */}
        {activeTab === 'CATEGORIES' && (
          <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink">
                Marketplace Categories ({categoriesList.length})
              </h2>
              <Button variant="primary" size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={() => setCatModalOpen(true)}>
                Add Category
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {categoriesList.map((cat) => (
                <div key={cat.id} className="p-4 bg-brand-surface rounded-xl border border-brand-border space-y-1.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-brand-ink">{cat.name}</h4>
                    <span className="text-[11px] font-semibold text-brand-primary">{cat.projectCount} jobs</span>
                  </div>
                  <p className="text-xs text-brand-muted line-clamp-2">{cat.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}
        </DashboardErrorBoundary>

        {/* Audit Trail */}
        <div className="bg-white rounded-xl border border-brand-border p-6 space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink">
            Security &amp; Compliance Audit Trail
          </h2>
          <div
            className="divide-y divide-brand-border text-xs max-h-72 overflow-y-auto"
            tabIndex={0}
            role="region"
            aria-label="Security and compliance audit trail"
          >
            {auditLogs.map((log) => (
              <div key={log.id} className="py-2 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-semibold text-brand-deep font-mono text-[11px]">{log.action}</p>
                  <p className="text-[11px] text-brand-muted truncate">{log.userEmail || log.userId || 'system'}</p>
                </div>
                <span className="text-[11px] text-brand-subtle shrink-0">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Category Modal */}
      <Modal isOpen={catModalOpen} onClose={() => setCatModalOpen(false)} title="Create Marketplace Category">
        <form onSubmit={handleCreateCategory} className="space-y-4">
          <Input label="Category Name" value={catName} onChange={(e) => setCatName(e.target.value)} required />
          <textarea rows={3} value={catDesc} onChange={(e) => setCatDesc(e.target.value)} className="w-full text-xs border border-brand-lilac rounded-lg p-2.5" placeholder="Description..." required />
          <input type="text" value={subcatsInput} onChange={(e) => setSubcatsInput(e.target.value)} placeholder="Subcategories (comma separated)" className="w-full text-xs border border-brand-lilac rounded-lg p-2.5" />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setCatModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm">Create Category</Button>
          </div>
        </form>
      </Modal>

      {/* Add Internal Staff Modal */}
      <Modal isOpen={staffModalOpen} onClose={() => setStaffModalOpen(false)} title="Add Internal Staff Member" maxWidth="lg">
        <form onSubmit={handleCreateStaff} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <input type="text" placeholder="Full Name *" value={newStaff.fullName} onChange={(e) => setNewStaff({ ...newStaff, fullName: e.target.value })} className="border border-brand-lilac rounded-lg p-2" required />
            <input type="email" placeholder="Work Email *" value={newStaff.email} onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })} className="border border-brand-lilac rounded-lg p-2" required />
            <input type="text" placeholder="Designation *" value={newStaff.designation} onChange={(e) => setNewStaff({ ...newStaff, designation: e.target.value })} className="border border-brand-lilac rounded-lg p-2" required />
            <select aria-label="Staff level" value={newStaff.level} onChange={(e) => setNewStaff({ ...newStaff, level: e.target.value })} className="border border-brand-lilac rounded-lg p-2 bg-white">
              <option value="founder">Founder</option>
              <option value="inhouse">In-House Staff</option>
              <option value="remote">Remote Staff</option>
              <option value="intern">Intern</option>
            </select>
            <input type="text" placeholder="Department" value={newStaff.department} onChange={(e) => setNewStaff({ ...newStaff, department: e.target.value })} className="border border-brand-lilac rounded-lg p-2" />
            <input type="date" value={newStaff.joiningDate} onChange={(e) => setNewStaff({ ...newStaff, joiningDate: e.target.value })} className="border border-brand-lilac rounded-lg p-2" />
            <input type="text" placeholder="Skills (comma separated)" value={newStaff.skills} onChange={(e) => setNewStaff({ ...newStaff, skills: e.target.value })} className="col-span-2 border border-brand-lilac rounded-lg p-2" />
            <input type="password" placeholder="Portal Initial Password *" value={newStaff.initialPassword} onChange={(e) => setNewStaff({ ...newStaff, initialPassword: e.target.value })} className="col-span-2 border border-brand-lilac rounded-lg p-2" required={newStaff.createLoginAccount} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setStaffModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm">Create Staff Record</Button>
          </div>
        </form>
      </Modal>

      {/* Permissions Modal */}
      <Modal isOpen={Boolean(permTarget)} onClose={() => setPermTarget(null)} title={`Permissions: ${permTarget?.email || ''}`}>
        <form onSubmit={handleSavePermissions} className="space-y-4 text-xs">
          <select aria-label="Account role" value={permRole} onChange={(e) => setPermRole(e.target.value)} className="w-full border border-brand-lilac rounded-lg p-2 bg-white">
            <option value="SELLER">Client (SELLER)</option>
            <option value="FREELANCER">Freelancer (FREELANCER)</option>
            <option value="STAFF">Internal Staff (STAFF)</option>
            <option value="ADMIN">Admin (ADMIN)</option>
          </select>
          {permRole === 'ADMIN' && (
            <div className="grid grid-cols-2 gap-2">
              {ALL_PERMISSIONS.map((perm) => (
                <label key={perm} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={permSelected.includes(perm)}
                    onChange={(e) =>
                      setPermSelected((prev) =>
                        e.target.checked ? [...prev, perm] : prev.filter((x) => x !== perm)
                      )
                    }
                  />
                  <span>{perm}</span>
                </label>
              ))}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setPermTarget(null)}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm">Save Role & Permissions</Button>
          </div>
        </form>
      </Modal>

      {/* Manual Override Modal */}
      <Modal isOpen={Boolean(overrideProjectId)} onClose={() => setOverrideProjectId(null)} title="Manual Developer Assignment Override">
        <form onSubmit={handleOverrideSubmit} className="space-y-3 text-xs">
          <select value={overrideChannel} onChange={(e) => setOverrideChannel(e.target.value as any)} className="w-full border border-brand-lilac rounded-lg p-2 bg-white">
            <option value="INTERNAL_STAFF">Internal Staff</option>
            <option value="FREELANCER">Freelancer</option>
          </select>
          <select value={overrideCandidateId} onChange={(e) => setOverrideCandidateId(e.target.value)} className="w-full border border-brand-lilac rounded-lg p-2 bg-white">
            {overrideChannel === 'INTERNAL_STAFF'
              ? staffList.map((s) => <option key={s.id} value={s.id}>{s.employeeId} — {s.fullName}</option>)
              : usersList.filter((u) => u.role === 'FREELANCER').map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName} ({u.email})</option>)}
          </select>
          <textarea
            rows={3}
            value={overrideReason}
            onChange={(e) => setOverrideReason(e.target.value)}
            placeholder="Mandatory audit reason for manual override..."
            className="w-full border border-brand-lilac rounded-lg p-2"
            required
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setOverrideProjectId(null)}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm">Assign Developer</Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
};
