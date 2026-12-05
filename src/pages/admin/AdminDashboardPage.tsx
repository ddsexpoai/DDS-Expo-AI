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
import { DisputesPanel, ModerationReportsPanel } from '../../components/admin/AdminLedgerPanels';
import { useAuth } from '../../context/AuthContext';
import { marketplaceApi } from '../../services/marketplaceApi';
import { ddsApi, BrandSettings } from '../../services/ddsApi';
import { Project, Category, ProjectStatus } from '../../types';
import { AdminPermission } from '../../types/auth';
import { PlatformGovernanceHub } from '../../components/growth/PlatformGovernanceHub';
import { AdminOrdersPanel, AdminVerificationPanel, AdminPeoplePanel, AdminServicesPanel, AdminSystemCheckPanel, AddAccountButton } from '../../components/admin/MarketAdminPanels';
import { marketApi } from '../../services/marketApi';
import { formatStatus } from '../../utils/format';

interface AdminUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: 'FREELANCER' | 'SELLER' | 'ADMIN';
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
  'AI_MANAGE',
  'AUTOMATION',
  'BRAND_SETTINGS',
  'AUDIT_LOGS',
];

export const AdminDashboardPage: React.FC = () => {
  const { user, refreshSession } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = (searchParams.get('tab') || '').toUpperCase();
  const validTabs = [
    'ORDERS',
    'VERIFICATION',
    'CUSTOMERS',
    'FREELANCERS',
    'SERVICES',
    'USERS',
    'DISPUTES',
    'REPORTS',
    'BRAND',
    'GOVERNANCE',
    'SYSTEM',
  ];
  const [activeTab, setActiveTab] = useState<string>(validTabs.includes(tabParam) ? tabParam : 'ORDERS');

  useEffect(() => {
    if (tabParam && validTabs.includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const selectTab = (id: string) => {
    setActiveTab(id);
    setSearchParams({ tab: id.toLowerCase() }, { replace: true });
  };

  const [usersList, setUsersList] = useState<AdminUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [overviewStats, setOverviewStats] = useState<any | null>(null);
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
  const [marketStats, setMarketStats] = useState<{
    waitingKyc: number;
    verifiedFreelancers: number;
    activeOrders: number;
    attentionOrders: number;
  } | null>(null);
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

      const [usersRes, overviewRes, brandRes, waitingKyc, verified, activeOrders] = await Promise.all([
        fetch('/api/admin/users', { headers, credentials: 'include' }),
        fetch('/api/admin/overview', { headers, credentials: 'include' }),
        ddsApi.getBrandSettings().catch(() => null),
        marketApi.admin.kycList('SUBMITTED,INTERVIEW_SCHEDULED').catch(() => []),
        marketApi.admin.kycList('APPROVED').catch(() => []),
        marketApi.admin
          .orders({ status: 'PLACED,ASSIGNED,ACCEPTED,IN_PROGRESS,REVISION_REQUESTED,DELIVERED' })
          .catch(() => []),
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
          if (Array.isArray(oJson.data.disputes)) setDisputesList(oJson.data.disputes);
          if (Array.isArray(oJson.data.supportTickets)) setSupportTicketsList(oJson.data.supportTickets);
        }
      }
      if (brandRes) setBrand(brandRes);
      setMarketStats({
        waitingKyc: waitingKyc.length,
        verifiedFreelancers: verified.length,
        activeOrders: activeOrders.length,
        attentionOrders: activeOrders.filter((o) => o.needsAdminAttention || o.issue?.open).length,
      });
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
                DDS Expo Admin Portal
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-brand-border mt-1">
              Orders, freelancer verification, customers, freelancers, DDS packages and platform settings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Customers', value: usersList.filter((u) => u.role === 'SELLER').length, sub: 'Registered customer accounts', tab: 'CUSTOMERS' },
            {
              label: 'Freelancers',
              value: usersList.filter((u) => u.role === 'FREELANCER').length,
              sub: marketStats ? `${marketStats.verifiedFreelancers} verified by DDS` : 'Registered freelancer accounts',
              tab: 'FREELANCERS',
            },
            { label: 'Waiting for verification', value: marketStats?.waitingKyc ?? '—', sub: 'Documents to check', tab: 'VERIFICATION' },
            {
              label: 'Active orders',
              value: marketStats?.activeOrders ?? '—',
              sub: marketStats ? `${marketStats.attentionOrders} need attention` : 'Orders in progress',
              tab: 'ORDERS',
            },
          ].map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => selectTab(c.tab)}
              className="text-left bg-white p-5 rounded-xl border border-brand-border space-y-1 shadow-2xs hover:border-brand-primary"
            >
              <span className="text-xs text-brand-muted font-medium">{c.label}</span>
              <div className="text-3xl font-extrabold text-brand-ink tabular-nums">{c.value}</div>
              <p className="text-[11px] text-brand-subtle">{c.sub}</p>
            </button>
          ))}
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-brand-border pb-2 overflow-x-auto">
          {[
            { id: 'ORDERS', label: `Orders${marketStats ? ` (${marketStats.activeOrders} active)` : ''}` },
            { id: 'VERIFICATION', label: `Verification${marketStats ? ` (${marketStats.waitingKyc} waiting)` : ''}` },
            { id: 'CUSTOMERS', label: 'Customers' },
            { id: 'FREELANCERS', label: 'Freelancers' },
            { id: 'SERVICES', label: 'Services & packages' },
            { id: 'USERS', label: `All accounts (${usersList.length})` },
            { id: 'DISPUTES', label: `Disputes (${disputesList.length})` },
            { id: 'REPORTS', label: 'Reports' },
            { id: 'BRAND', label: 'Brand Settings' },
            { id: 'GOVERNANCE', label: 'Platform Health' },
            { id: 'SYSTEM', label: 'System check' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => selectTab(tab.id)}
              aria-pressed={activeTab === tab.id}
              className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer shrink-0 ${
                activeTab === tab.id ? 'bg-brand-primary text-white' : 'text-brand-muted hover:bg-brand-lavender hover:text-brand-deep'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <DashboardErrorBoundary sectionName={activeTab || 'Admin Console'}>
        {activeTab === 'ORDERS' && <AdminOrdersPanel />}
        {activeTab === 'VERIFICATION' && <AdminVerificationPanel />}
        {activeTab === 'CUSTOMERS' && <AdminPeoplePanel kind="customers" />}
        {activeTab === 'FREELANCERS' && <AdminPeoplePanel kind="freelancers" />}
        {activeTab === 'SERVICES' && <AdminServicesPanel />}
        {activeTab === 'GOVERNANCE' && <PlatformGovernanceHub />}
        {activeTab === 'SYSTEM' && <AdminSystemCheckPanel />}

        {/* USERS TAB */}
        {activeTab === 'USERS' && (
          <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink">
                  User Accounts &amp; RBAC ({filteredUsers.length})
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <AddAccountButton defaultRole="ADMIN" onCreated={() => fetchAdminData()} />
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
                  <option value="SELLER">Customers</option>
                  <option value="FREELANCER">Freelancers</option>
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
              <p className="sm:col-span-2 text-[11px] text-brand-muted border-t border-brand-border pt-3">
                The legal name, address, support email/phone, grievance officer and courts city appear in the Privacy Policy and Terms &amp; Conditions.
              </p>
              <div>
                <label htmlFor="brand-support-phone" className="block font-semibold text-brand-ink mb-1">Support phone (shown on legal pages)</label>
                <input id="brand-support-phone" type="tel" placeholder="e.g. +91 90000 00000" value={brand.supportPhone || ''} onChange={(e) => setBrand({ ...brand, supportPhone: e.target.value })} className="w-full border border-brand-border rounded-lg p-2.5 focus:border-brand-primary focus:outline-none" />
              </div>
              <div>
                <label htmlFor="brand-grievance-name" className="block font-semibold text-brand-ink mb-1">Grievance Officer name</label>
                <input id="brand-grievance-name" type="text" placeholder="Person who handles complaints" value={brand.grievanceOfficerName || ''} onChange={(e) => setBrand({ ...brand, grievanceOfficerName: e.target.value })} className="w-full border border-brand-border rounded-lg p-2.5 focus:border-brand-primary focus:outline-none" />
              </div>
              <div>
                <label htmlFor="brand-grievance-email" className="block font-semibold text-brand-ink mb-1">Grievance Officer email</label>
                <input id="brand-grievance-email" type="email" placeholder="complaints@yourcompany.com" value={brand.grievanceOfficerEmail || ''} onChange={(e) => setBrand({ ...brand, grievanceOfficerEmail: e.target.value })} className="w-full border border-brand-border rounded-lg p-2.5 focus:border-brand-primary focus:outline-none" />
              </div>
              <div>
                <label htmlFor="brand-jurisdiction" className="block font-semibold text-brand-ink mb-1">Courts city (jurisdiction)</label>
                <input id="brand-jurisdiction" type="text" placeholder="e.g. Hyderabad" value={brand.jurisdictionCity || ''} onChange={(e) => setBrand({ ...brand, jurisdictionCity: e.target.value })} className="w-full border border-brand-border rounded-lg p-2.5 focus:border-brand-primary focus:outline-none" />
              </div>
              <div className="sm:col-span-2 pt-2">
                <Button type="submit" variant="primary" size="md">
                  Save Brand &amp; Governance Settings
                </Button>
              </div>
            </form>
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
              <span>DDS Expo Operations Report</span>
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

        </DashboardErrorBoundary>

        {/* Audit Trail */}
        {activeTab === 'USERS' && (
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
        )}
      </div>

      {/* Permissions Modal */}
      <Modal isOpen={Boolean(permTarget)} onClose={() => setPermTarget(null)} title={`Permissions: ${permTarget?.email || ''}`}>
        <form onSubmit={handleSavePermissions} className="space-y-4 text-xs">
          <select aria-label="Account role" value={permRole} onChange={(e) => setPermRole(e.target.value)} className="w-full border border-brand-lilac rounded-lg p-2 bg-white">
            <option value="SELLER">Customer</option>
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


    </DashboardLayout>
  );
};
