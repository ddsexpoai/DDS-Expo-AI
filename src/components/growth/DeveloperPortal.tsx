import React, { useState, useEffect } from 'react';
import {
  Code,
  Key,
  Webhook,
  Layers,
  Plus,
  Trash2,
  Copy,
  Check,
  Send,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  Clock,
  Sparkles,
  Terminal,
} from 'lucide-react';
import {
  ecosystemApi,
  ApiKeyItem,
  WebhookItem,
  WebhookLogItem,
  MarketplaceAppItem,
  ApiScope,
  WebhookEvent,
} from '../../services/ecosystemApi';

const AVAILABLE_SCOPES: { id: ApiScope; label: string; desc: string }[] = [
  { id: 'projects:read', label: 'projects:read', desc: 'Read marketplace projects and requirements' },
  { id: 'projects:write', label: 'projects:write', desc: 'Create and update project postings' },
  { id: 'proposals:read', label: 'proposals:read', desc: 'View submitted proposals and bids' },
  { id: 'proposals:write', label: 'proposals:write', desc: 'Submit and withdraw proposals' },
  { id: 'contracts:read', label: 'contracts:read', desc: 'View active contracts and milestone state' },
  { id: 'contracts:write', label: 'contracts:write', desc: 'Manage milestone submissions and releases' },
  { id: 'messages:read', label: 'messages:read', desc: 'Read conversation transcripts and notifications' },
  { id: 'messages:write', label: 'messages:write', desc: 'Send direct messages and workspace updates' },
  { id: 'analytics:read', label: 'analytics:read', desc: 'Access financial and performance metrics' },
  { id: 'webhooks:manage', label: 'webhooks:manage', desc: 'Manage webhook endpoints and subscriptions' },
];

const AVAILABLE_EVENTS: { id: WebhookEvent; label: string }[] = [
  { id: 'project.created', label: 'project.created' },
  { id: 'project.updated', label: 'project.updated' },
  { id: 'proposal.created', label: 'proposal.created' },
  { id: 'proposal.accepted', label: 'proposal.accepted' },
  { id: 'contract.created', label: 'contract.created' },
  { id: 'milestone.funded', label: 'milestone.funded' },
  { id: 'milestone.released', label: 'milestone.released' },
  { id: 'delivery.submitted', label: 'delivery.submitted' },
  { id: 'payment.completed', label: 'payment.completed' },
  { id: 'review.created', label: 'review.created' },
  { id: 'dispute.opened', label: 'dispute.opened' },
];

export const DeveloperPortal: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'keys' | 'webhooks' | 'apps' | 'docs'>('keys');

  // State
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookItem[]>([]);
  const [apps, setApps] = useState<MarketplaceAppItem[]>([]);
  const [installedApps, setInstalledApps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals & Forms
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState<ApiScope[]>(['projects:read', 'proposals:read']);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);

  const [showWebhookModal, setShowWebhookModal] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<WebhookEvent[]>([
    'project.created',
    'proposal.created',
    'contract.created',
  ]);

  const [inspectingWebhookId, setInspectingWebhookId] = useState<string | null>(null);
  const [webhookLogs, setWebhookLogs] = useState<WebhookLogItem[]>([]);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [kRes, wRes, aRes, instRes] = await Promise.all([
        ecosystemApi.getMyApiKeys(),
        ecosystemApi.getMyWebhooks(),
        ecosystemApi.getMarketplaceApps(),
        ecosystemApi.getInstalledApps(),
      ]);

      if (kRes.success) setKeys(kRes.keys || []);
      if (wRes.success) setWebhooks(wRes.webhooks || []);
      if (aRes.success) setApps(aRes.apps || []);
      if (instRes.success) setInstalledApps(instRes.installations || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName || selectedScopes.length === 0) return;

    try {
      const res = await ecosystemApi.createApiKey({
        name: newKeyName,
        scopes: selectedScopes,
      });

      if (res.success && res.apiKey) {
        setCreatedSecret(res.apiKey);
        setKeys((prev) => [res.keyDoc, ...prev]);
        setNewKeyName('');
        setSelectedScopes(['projects:read', 'proposals:read']);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleRevokeKey = async (id: string) => {
    if (!confirm('Are you sure you want to revoke this API key? This cannot be undone.')) return;
    try {
      const res = await ecosystemApi.revokeApiKey(id);
      if (res.success) {
        setKeys((prev) => prev.map((k) => (k.id === id ? { ...k, status: 'REVOKED' } : k)));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webhookUrl || selectedEvents.length === 0) return;

    try {
      const res = await ecosystemApi.createWebhook({
        targetUrl: webhookUrl,
        events: selectedEvents,
      });

      if (res.success && res.webhook) {
        setWebhooks((prev) => [res.webhook, ...prev]);
        setShowWebhookModal(false);
        setWebhookUrl('');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteWebhook = async (id: string) => {
    if (!confirm('Delete this webhook endpoint?')) return;
    try {
      const res = await ecosystemApi.deleteWebhook(id);
      if (res.success) {
        setWebhooks((prev) => prev.filter((w) => w.id !== id));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleInspectLogs = async (id: string) => {
    setInspectingWebhookId(id);
    try {
      const res = await ecosystemApi.getWebhookLogs(id);
      if (res.success) {
        setWebhookLogs(res.logs || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleTestPing = async (id: string) => {
    setTestingWebhook(true);
    try {
      const res = await ecosystemApi.testWebhook(id, 'project.created');
      if (res.success && res.deliveryLog) {
        setWebhookLogs((prev) => [res.deliveryLog, ...prev]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setTestingWebhook(false);
    }
  };

  const handleToggleApp = async (appId: string) => {
    const isInstalled = installedApps.some((i) => i.appId === appId && i.status === 'ACTIVE');
    try {
      if (isInstalled) {
        await ecosystemApi.uninstallApp(appId);
        setInstalledApps((prev) => prev.filter((i) => i.appId !== appId));
      } else {
        const res = await ecosystemApi.installApp(appId);
        if (res.success && res.message) {
          setInstalledApps((prev) => [...prev, { appId, status: 'ACTIVE', installedAt: new Date().toISOString() }]);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="dds-gradient-dark rounded-2xl p-6 lg:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 text-brand-mist rounded-full text-xs font-semibold uppercase tracking-wider mb-4 border border-white/25">
            <Code className="w-3.5 h-3.5" />
            Developer Platform v1
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-white mb-2">
            API Keys, Webhooks & Ecosystem Apps
          </h1>
          <p className="text-brand-mist/90 text-sm lg:text-base leading-relaxed">
            Build customized integrations, automate candidate sourcing, sync milestone deliverables with GitHub/Jira, and stream real-time marketplace webhooks to your enterprise stack.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-brand-border overflow-x-auto pb-2">
        <button
          onClick={() => setActiveTab('keys')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
            activeTab === 'keys'
              ? 'bg-brand-primary text-white shadow-sm'
              : 'text-brand-muted hover:text-brand-ink hover:bg-brand-surface'
          }`}
        >
          <Key className="w-4 h-4" />
          API Keys ({keys.filter((k) => k.status === 'ACTIVE').length})
        </button>

        <button
          onClick={() => setActiveTab('webhooks')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
            activeTab === 'webhooks'
              ? 'bg-brand-primary text-white shadow-sm'
              : 'text-brand-muted hover:text-brand-ink hover:bg-brand-surface'
          }`}
        >
          <Webhook className="w-4 h-4" />
          Webhooks & Endpoints ({webhooks.length})
        </button>

        <button
          onClick={() => setActiveTab('apps')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
            activeTab === 'apps'
              ? 'bg-brand-primary text-white shadow-sm'
              : 'text-brand-muted hover:text-brand-ink hover:bg-brand-surface'
          }`}
        >
          <Layers className="w-4 h-4" />
          Marketplace Integrations ({apps.length})
        </button>

        <button
          onClick={() => setActiveTab('docs')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
            activeTab === 'docs'
              ? 'bg-brand-primary text-white shadow-sm'
              : 'text-brand-muted hover:text-brand-ink hover:bg-brand-surface'
          }`}
        >
          <Terminal className="w-4 h-4" />
          API Explorer & Docs
        </button>
      </div>

      {/* TAB 1: API KEYS */}
      {activeTab === 'keys' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-brand-ink">Personal & Organization API Keys</h2>
              <p className="text-sm text-brand-muted">
                Use Bearer tokens to access DDS Expo AI REST API endpoints securely.
              </p>
            </div>
            <button
              onClick={() => {
                setShowKeyModal(true);
                setCreatedSecret(null);
              }}
              className="flex items-center gap-2 px-4 py-2 bg-brand-primary hover:bg-brand-deep text-white text-sm font-medium rounded-xl shadow-sm transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Generate New API Key
            </button>
          </div>

          {loading ? (
            <div className="p-12 text-center text-brand-muted bg-white rounded-2xl border border-brand-border">
              Loading API keys...
            </div>
          ) : keys.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-dashed border-brand-border">
              <Key className="w-12 h-12 text-brand-subtle mx-auto mb-3" />
              <h3 className="text-base font-semibold text-brand-ink">No active API keys yet</h3>
              <p className="text-sm text-brand-muted max-w-sm mx-auto mb-4">
                Generate your first API key to connect your automated scripts, CI/CD pipelines, or external apps.
              </p>
              <button
                onClick={() => setShowKeyModal(true)}
                className="px-4 py-2 bg-brand-primary text-white text-sm font-medium rounded-xl hover:bg-brand-deep cursor-pointer"
              >
                Create API Key
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-brand-border overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-brand-muted">
                  <thead className="bg-brand-surface text-xs uppercase font-semibold text-brand-muted border-b border-brand-border">
                    <tr>
                      <th className="px-6 py-3.5">Name</th>
                      <th className="px-6 py-3.5">Key Prefix</th>
                      <th className="px-6 py-3.5">Scopes</th>
                      <th className="px-6 py-3.5">Rate Limit</th>
                      <th className="px-6 py-3.5">Status</th>
                      <th className="px-6 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border/60">
                    {keys.map((k) => (
                      <tr key={k.id} className="hover:bg-brand-surface">
                        <td className="px-6 py-4 font-semibold text-brand-ink">{k.name}</td>
                        <td className="px-6 py-4 font-mono text-xs text-brand-ink bg-brand-surface rounded px-2 py-1 inline-block my-2">
                          {k.keyPrefix}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap gap-1 max-w-xs">
                            {k.scopes.map((s) => (
                              <span
                                key={s}
                                className="px-2 py-0.5 text-xs bg-brand-lavender text-brand-primary border border-brand-border rounded-md font-medium"
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-xs text-brand-subtle">{k.rateLimitPerMin} req / min</td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              k.status === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-red-50 text-red-700'
                            }`}
                          >
                            {k.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          {k.status === 'ACTIVE' && (
                            <button
                              onClick={() => handleRevokeKey(k.id)}
                              className="text-red-600 hover:text-red-800 text-xs font-medium hover:underline inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Revoke
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: WEBHOOKS */}
      {activeTab === 'webhooks' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-brand-ink">Webhook Subscriptions</h2>
              <p className="text-sm text-brand-subtle">
                Receive instant HTTPS POST payloads when marketplace lifecycle events occur.
              </p>
            </div>
            <button
              onClick={() => setShowWebhookModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-brand-primary hover:bg-brand-deep text-white text-sm font-medium rounded-xl shadow-sm transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Webhook Endpoint
            </button>
          </div>

          {webhooks.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-dashed border-brand-border">
              <Webhook className="w-12 h-12 text-brand-subtle mx-auto mb-3" />
              <h3 className="text-base font-semibold text-brand-ink">No webhooks configured</h3>
              <p className="text-sm text-brand-muted max-w-sm mx-auto mb-4">
                Configure an HTTPS endpoint to automatically receive milestone updates, proposal alerts, and payment confirmations.
              </p>
              <button
                onClick={() => setShowWebhookModal(true)}
                className="px-4 py-2 bg-brand-primary text-white text-sm font-medium rounded-xl hover:bg-brand-deep cursor-pointer"
              >
                Add Endpoint
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Webhooks list */}
              <div className="lg:col-span-2 space-y-4">
                {webhooks.map((w) => (
                  <div
                    key={w.id}
                    className={`bg-white rounded-2xl p-5 border transition-all ${
                      inspectingWebhookId === w.id
                        ? 'border-brand-primary ring-2 ring-brand-border shadow-md'
                        : 'border-brand-border hover:border-brand-light'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-brand-ink break-all">
                            {w.targetUrl}
                          </span>
                          <span className="px-2 py-0.5 text-xs bg-emerald-50 text-emerald-700 font-semibold rounded-full">
                            {w.status}
                          </span>
                        </div>
                        <p className="text-xs text-brand-subtle font-mono mt-1">Secret: {w.secret.slice(0, 10)}••••••••</p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleTestPing(w.id)}
                          disabled={testingWebhook}
                          className="px-3 py-1.5 bg-brand-surface hover:bg-brand-lavender text-brand-ink border border-brand-border text-xs font-medium rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {testingWebhook ? 'Sending...' : 'Test Ping'}
                        </button>
                        <button
                          onClick={() => handleInspectLogs(w.id)}
                          className="px-3 py-1.5 bg-brand-lavender hover:bg-brand-border text-brand-primary text-xs font-medium rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          Logs
                        </button>
                        <button
                          onClick={() => handleDeleteWebhook(w.id)}
                          className="p-1.5 text-brand-subtle hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-brand-border/60">
                      {w.events.map((e) => (
                        <span
                          key={e}
                          className="px-2.5 py-0.5 text-xs bg-brand-surface text-brand-deep border border-brand-border font-medium rounded-md font-mono"
                        >
                          {e}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Delivery Logs Panel */}
              <div className="bg-white rounded-2xl p-5 border border-brand-border shadow-sm flex flex-col h-full min-h-[350px]">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-brand-border/60">
                  <h3 className="font-bold text-brand-ink text-sm flex items-center gap-2">
                    <Clock className="w-4 h-4 text-brand-primary" />
                    Delivery Activity Logs
                  </h3>
                  <span className="text-xs text-brand-subtle">{webhookLogs.length} events logged</span>
                </div>

                {webhookLogs.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-brand-subtle text-xs">
                    <Terminal className="w-8 h-8 mb-2 opacity-50" />
                    Select a webhook and click "Test Ping" or "Logs" to inspect delivery headers and response payloads.
                  </div>
                ) : (
                  <div className="space-y-3 overflow-y-auto max-h-[480px] pr-1">
                    {webhookLogs.map((log) => (
                      <div key={log.id} className="p-3 bg-brand-surface rounded-xl border border-brand-border text-xs space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-semibold text-brand-ink">{log.event}</span>
                          <span
                            className={`px-2 py-0.5 font-bold rounded ${
                              log.statusCode === 200 ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                            }`}
                          >
                            HTTP {log.statusCode || 200} ({log.durationMs || 35}ms)
                          </span>
                        </div>
                        <p className="text-brand-subtle text-[11px]">{new Date(log.createdAt).toLocaleTimeString()}</p>
                        <pre className="bg-brand-ink text-emerald-400 p-2 rounded text-[11px] overflow-x-auto font-mono">
                          {JSON.stringify(log.payload, null, 2)}
                        </pre>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MARKETPLACE APPS */}
      {activeTab === 'apps' && (
        <div className="space-y-6">
          <div>
            <h2 className="text-lg font-bold text-brand-ink">Ecosystem Integrations & Marketplace Apps</h2>
            <p className="text-sm text-brand-muted">
              One-click connectors to streamline proposal management, continuous delivery verification, and financial accounting.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {apps.map((app) => {
              const isInstalled = installedApps.some((i) => i.appId === app.id && i.status === 'ACTIVE');
              return (
                <div
                  key={app.id}
                  className="bg-white rounded-2xl border border-brand-border p-6 flex flex-col justify-between hover:shadow-lg transition-all"
                >
                  <div>
                    <div className="flex items-start justify-between gap-4 mb-4">
                      <img
                        src={app.iconUrl}
                        alt={app.name}
                        className="w-12 h-12 rounded-xl object-cover border border-brand-border shadow-sm"
                      />
                      <span className="px-2.5 py-1 text-xs bg-brand-lavender text-brand-primary font-semibold rounded-full uppercase tracking-wider">
                        {app.category}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-brand-ink mb-1">{app.name}</h3>
                    <p className="text-xs text-brand-primary font-medium mb-3">{app.tagline}</p>
                    <p className="text-sm text-brand-muted line-clamp-3 mb-4">{app.description}</p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs text-brand-subtle pt-4 border-t border-brand-border/60 mb-4">
                      <span>★ {app.rating} rating</span>
                      <span>{app.installsCount.toLocaleString()} installs</span>
                    </div>

                    <button
                      onClick={() => handleToggleApp(app.id)}
                      className={`w-full py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                        isInstalled
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-red-50 hover:text-red-700 hover:border-red-200'
                          : 'bg-brand-primary hover:bg-brand-deep text-white shadow-sm'
                      }`}
                    >
                      {isInstalled ? 'Connected (Click to Disconnect)' : 'Install & Connect'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: API EXPLORER & DOCS */}
      {activeTab === 'docs' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-brand-border p-6 shadow-sm">
            <h2 className="text-lg font-bold text-brand-ink mb-2">DDS Expo AI Core REST API v1 Specification</h2>
            <p className="text-sm text-brand-muted mb-6">
              All requests must include the header: <code className="bg-brand-lavender px-2 py-0.5 rounded font-mono text-brand-primary">Authorization: Bearer wn_live_...</code>
            </p>

            <div className="space-y-4">
              <div className="border border-brand-border rounded-xl overflow-hidden">
                <div className="bg-brand-surface px-4 py-3 flex items-center gap-3 border-b border-brand-border">
                  <span className="px-2 py-0.5 bg-brand-primary text-white font-mono text-xs font-bold rounded">GET</span>
                  <span className="font-mono text-sm font-semibold text-brand-ink">/api/projects</span>
                  <span className="text-xs text-brand-muted ml-auto">Scope: projects:read</span>
                </div>
                <div className="p-4 bg-brand-midnight text-brand-mist font-mono text-xs overflow-x-auto">
                  <p className="text-brand-subtle"># Example cURL Request</p>
                  <p className="text-emerald-400">curl -X GET "https://ddsexpoai.ai/api/projects?category=Web%20Development&limit=10" \</p>
                  <p className="text-emerald-400">  -H "Authorization: Bearer wn_live_a1b2c3d4e5f6..."</p>
                </div>
              </div>

              <div className="border border-brand-border rounded-xl overflow-hidden">
                <div className="bg-brand-surface px-4 py-3 flex items-center gap-3 border-b border-brand-border">
                  <span className="px-2 py-0.5 bg-emerald-600 text-white font-mono text-xs font-bold rounded">POST</span>
                  <span className="font-mono text-sm font-semibold text-brand-ink">/api/projects</span>
                  <span className="text-xs text-brand-subtle ml-auto">Scope: projects:write</span>
                </div>
                <div className="p-4 bg-brand-midnight text-brand-mist font-mono text-xs overflow-x-auto">
                  <p className="text-brand-subtle"># Create Project Request Body</p>
                  <p className="text-emerald-400">curl -X POST "https://ddsexpoai.ai/api/projects" \</p>
                  <p className="text-emerald-400">  -H "Authorization: Bearer wn_live_a1b2c3d4e5f6..." \</p>
                  <p className="text-emerald-400">  -H "Content-Type: application/json" \</p>
                  <p className="text-emerald-400">  -d '&#123;"title": "React Mobile App", "budget": 3500, "category": "Mobile & Devices"&#125;'</p>
                </div>
              </div>

              <div className="border border-brand-border rounded-xl overflow-hidden">
                <div className="bg-brand-surface px-4 py-3 flex items-center gap-3 border-b border-brand-border">
                  <span className="px-2 py-0.5 bg-purple-600 text-white font-mono text-xs font-bold rounded">POST</span>
                  <span className="font-mono text-sm font-semibold text-brand-ink">/api/agents/tasks/run</span>
                  <span className="text-xs text-brand-subtle ml-auto">AI Orchestrator API</span>
                </div>
                <div className="p-4 bg-brand-midnight text-brand-mist font-mono text-xs overflow-x-auto">
                  <p className="text-brand-subtle"># Execute AI Agent Action</p>
                  <p className="text-emerald-400">curl -X POST "https://ddsexpoai.ai/api/agents/tasks/run" \</p>
                  <p className="text-emerald-400">  -H "Authorization: Bearer wn_live_a1b2c3d4e5f6..." \</p>
                  <p className="text-emerald-400">  -H "Content-Type: application/json" \</p>
                  <p className="text-emerald-400">  -d '&#123;"agentType": "PROJECT_AGENT", "actionName": "auto_scope", "inputPrompt": "Build an escrow fintech MVP"&#125;'</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE API KEY */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl relative">
            <h3 className="text-lg font-bold text-brand-ink mb-1">Create API Key</h3>
            <p className="text-sm text-brand-subtle mb-4">
              Select key permissions and give it an identifiable name.
            </p>

            {createdSecret ? (
              <div className="space-y-4">
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                  <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm mb-1">
                    <Check className="w-4 h-4" />
                    Key Generated Successfully
                  </div>
                  <p className="text-xs text-emerald-700">
                    Copy your API key now. For your security, it will never be displayed again.
                  </p>
                </div>

                <div className="p-3 bg-brand-night rounded-xl flex items-center justify-between gap-2">
                  <code className="font-mono text-xs text-emerald-400 break-all">{createdSecret}</code>
                  <button
                    onClick={() => copyToClipboard(createdSecret)}
                    className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0"
                  >
                    {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <button
                  onClick={() => {
                    setShowKeyModal(false);
                    setCreatedSecret(null);
                  }}
                  className="w-full py-2.5 bg-brand-night text-white rounded-xl text-sm font-semibold hover:bg-brand-deep"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleCreateKey} className="space-y-4">
                <div>
                  <label htmlFor="developerportal-key-identifier-name" className="block text-xs font-bold text-brand-muted uppercase tracking-wider mb-1">
                    Key Identifier Name
                  </label>
                  <input id="developerportal-key-identifier-name"
                    type="text"
                    required
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    placeholder="e.g., Production CI/CD Runner or Zapier Bot"
                    className="w-full px-3.5 py-2.5 bg-brand-surface border border-brand-border rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-brand-ink uppercase tracking-wider mb-2">
                    Access Scopes
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1">
                    {AVAILABLE_SCOPES.map((sc) => {
                      const checked = selectedScopes.includes(sc.id);
                      return (
                        <label
                          key={sc.id}
                          className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                            checked
                              ? 'border-brand-primary bg-brand-lavender text-brand-deep font-semibold'
                              : 'border-brand-border text-brand-muted hover:border-brand-light'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setSelectedScopes((prev) =>
                                checked ? prev.filter((s) => s !== sc.id) : [...prev, sc.id]
                              );
                            }}
                            className="mt-0.5 rounded accent-brand-primary"
                          />
                          <div>
                            <p className="font-mono">{sc.label}</p>
                            <p className="text-[11px] text-brand-muted font-normal">{sc.desc}</p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-brand-border/60">
                  <button
                    type="button"
                    onClick={() => setShowKeyModal(false)}
                    className="px-4 py-2 text-sm font-medium text-brand-muted hover:text-brand-ink"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-brand-primary hover:bg-brand-deep text-white text-sm font-semibold rounded-xl shadow-sm cursor-pointer"
                  >
                    Generate Key
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL: ADD WEBHOOK */}
      {showWebhookModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl relative border border-brand-border">
            <h3 className="text-lg font-bold text-brand-ink mb-1">Add Webhook Endpoint</h3>
            <p className="text-sm text-brand-muted mb-4">
              Enter your HTTPS callback URL to receive real-time JSON event notifications.
            </p>

            <form onSubmit={handleCreateWebhook} className="space-y-4">
              <div>
                <label htmlFor="developerportal-destination-url" className="block text-xs font-bold text-brand-ink uppercase tracking-wider mb-1">
                  Destination URL
                </label>
                <input id="developerportal-destination-url"
                  type="url"
                  required
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://yourserver.com/api/webhooks/ddsexpo"
                  className="w-full px-3.5 py-2.5 bg-brand-surface border border-brand-border rounded-xl text-sm font-mono focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-brand-ink uppercase tracking-wider mb-2">
                  Subscribed Events
                </label>
                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1">
                  {AVAILABLE_EVENTS.map((ev) => {
                    const checked = selectedEvents.includes(ev.id);
                    return (
                      <label
                        key={ev.id}
                        className={`flex items-center gap-2 p-2 rounded-xl border text-xs cursor-pointer font-mono ${
                          checked
                            ? 'border-brand-primary bg-brand-lavender text-brand-deep font-semibold'
                            : 'border-brand-border text-brand-muted hover:border-brand-light'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setSelectedEvents((prev) =>
                              checked ? prev.filter((e) => e !== ev.id) : [...prev, ev.id]
                            );
                          }}
                          className="rounded accent-brand-primary"
                        />
                        {ev.label}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-brand-border/60">
                <button
                  type="button"
                  onClick={() => setShowWebhookModal(false)}
                  className="px-4 py-2 text-sm font-medium text-brand-muted hover:text-brand-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-brand-primary hover:bg-brand-deep text-white text-sm font-semibold rounded-xl shadow-sm cursor-pointer"
                >
                  Save Webhook
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
