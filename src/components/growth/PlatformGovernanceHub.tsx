import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Activity,
  BarChart3,
  FileText,
  Download,
  CheckCircle2,
  AlertTriangle,
  Clock,
  TrendingUp,
  RefreshCw,
  Plus,
} from 'lucide-react';
import {
  ecosystemApi,
  IncidentItem,
  HealthReportItem,
} from '../../services/ecosystemApi';

export const PlatformGovernanceHub: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'health' | 'incidents' | 'reports'>('health');

  const [healthReport, setHealthReport] = useState<HealthReportItem | null>(null);
  const [incidents, setIncidents] = useState<IncidentItem[]>([]);
  const [customReports, setCustomReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // New Custom Report Modal
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportName, setReportName] = useState('');
  const [reportType, setReportType] = useState('FINANCIAL');
  const [reportFormat, setReportFormat] = useState('CSV');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [hRes, iRes, rRes] = await Promise.all([
        ecosystemApi.getMarketplaceHealth(),
        ecosystemApi.getIncidents(),
        ecosystemApi.getCustomReports(),
      ]);

      if (hRes.success) setHealthReport(hRes.report);
      if (iRes.success) setIncidents(iRes.incidents || []);
      if (rRes.success) setCustomReports(rRes.reports || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportName) return;

    try {
      const res = await ecosystemApi.createCustomReport({
        name: reportName,
        type: reportType,
        format: reportFormat,
        filters: { dateRange: 'LAST_30_DAYS' },
      });

      if (res.success && res.report) {
        setCustomReports((prev) => [res.report, ...prev]);
        setShowReportModal(false);
        setReportName('');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleExportAudit = async () => {
    try {
      const res = await ecosystemApi.exportAuditArchive();
      if (res.success && res.archive) {
        const blob = new Blob([JSON.stringify(res.archive, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ddsexpoai_compliance_audit_${Date.now()}.json`;
        a.click();
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="dds-gradient-dark rounded-2xl p-6 lg:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 text-brand-mist rounded-full text-xs font-semibold uppercase tracking-wider mb-4 border border-white/25">
            <Activity className="w-3.5 h-3.5" />
            Marketplace OS & Governance Center
          </div>
          <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-white mb-2">
            Platform Health, Incidents & Enterprise Intelligence
          </h2>
          <p className="text-brand-mist/90 text-sm lg:text-base leading-relaxed">
            Monitor real-time platform liquidity, category supply-demand balance, system uptime status, and generate compliance audit trails.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-brand-border overflow-x-auto pb-2">
        <button
          onClick={() => setActiveTab('health')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
            activeTab === 'health'
              ? 'bg-brand-primary text-white shadow-sm'
              : 'text-brand-muted hover:text-brand-ink hover:bg-brand-surface'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          Marketplace Health & Liquidity
        </button>

        <button
          onClick={() => setActiveTab('incidents')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
            activeTab === 'incidents'
              ? 'bg-brand-primary text-white shadow-sm'
              : 'text-brand-muted hover:text-brand-ink hover:bg-brand-surface'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          Service Status & Incidents ({incidents.length})
        </button>

        <button
          onClick={() => setActiveTab('reports')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
            activeTab === 'reports'
              ? 'bg-brand-primary text-white shadow-sm'
              : 'text-brand-muted hover:text-brand-ink hover:bg-brand-surface'
          }`}
        >
          <FileText className="w-4 h-4" />
          Custom Enterprise Reports ({customReports.length})
        </button>
      </div>

      {/* TAB 1: MARKETPLACE HEALTH & LIQUIDITY */}
      {activeTab === 'health' && healthReport && (
        <div className="space-y-6">
          {/* Key Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-brand-border shadow-sm space-y-2">
              <span className="text-xs font-bold text-brand-subtle uppercase tracking-wider">Overall Health Score</span>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-black text-brand-ink">{healthReport.overallHealthScore}%</span>
                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-md">Optimal</span>
              </div>
              <p className="text-xs text-brand-muted">99.98% platform API availability</p>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-brand-border shadow-sm space-y-2">
              <span className="text-xs font-bold text-brand-subtle uppercase tracking-wider">Supply / Demand Ratio</span>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-black text-brand-primary">{healthReport.supplyDemandRatio}x</span>
                <span className="px-2 py-0.5 bg-brand-lavender text-brand-primary text-xs font-bold rounded-md">Healthy</span>
              </div>
              <p className="text-xs text-brand-muted">Balanced contractor availability</p>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-brand-border shadow-sm space-y-2">
              <span className="text-xs font-bold text-brand-subtle uppercase tracking-wider">Median Time to Hire</span>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-black text-emerald-700">{healthReport.medianTimeToHireHours} hrs</span>
                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-md">-18% vs avg</span>
              </div>
              <p className="text-xs text-brand-subtle">From project post to contract signature</p>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-brand-border shadow-sm space-y-2">
              <span className="text-xs font-bold text-brand-subtle uppercase tracking-wider">Dispute Rate</span>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-black text-brand-ink">{healthReport.disputeRatePercent}%</span>
                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-md">Ultra Low</span>
              </div>
              <p className="text-xs text-brand-subtle">Milestones protected by escrow</p>
            </div>
          </div>

          {/* Category Liquidity Signals */}
          <div className="bg-white rounded-2xl border border-brand-border p-6 shadow-sm">
            <h3 className="text-base font-bold text-brand-ink mb-1">Category Liquidity & Demand Surge Signals</h3>
            <p className="text-xs text-brand-subtle mb-4">
              Algorithmic supply checks to identify specialized talent shortages and surge pricing trends.
            </p>

            <div className="space-y-3">
              {healthReport.liquidityAlerts.map((alert, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl border border-brand-border bg-brand-surface/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-brand-ink text-sm">{alert.category}</span>
                      <span
                        className={`px-2 py-0.5 text-xs font-bold rounded-md ${
                          alert.status === 'SHORTAGE'
                            ? 'bg-amber-100 text-amber-800'
                            : alert.status === 'SURPLUS'
                            ? 'bg-brand-lavender text-brand-primary'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {alert.status}
                      </span>
                    </div>
                    <p className="text-xs text-brand-muted">{alert.message}</p>
                  </div>

                  <div className="flex items-center gap-4 text-xs shrink-0">
                    <span className="text-emerald-700 font-semibold">Demand: +{alert.demandChangePercent}%</span>
                    <span className="text-brand-primary font-semibold">Supply: +{alert.supplyChangePercent}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: INCIDENTS & UPTIME */}
      {activeTab === 'incidents' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-brand-border p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-brand-ink text-base flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                Global System Status Timeline
              </h3>
              <span className="text-xs text-emerald-700 font-bold bg-emerald-50 px-3 py-1 rounded-full">
                99.98% 30-Day Uptime
              </span>
            </div>

            <div className="space-y-4">
              {incidents.map((inc) => (
                <div key={inc.id} className="p-4 bg-brand-surface rounded-xl border border-brand-border space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-brand-ink text-sm">{inc.title}</span>
                        <span className="px-2 py-0.5 text-xs bg-emerald-100 text-emerald-800 font-semibold rounded">
                          {inc.status}
                        </span>
                      </div>
                      <p className="text-xs text-brand-subtle mt-0.5">{inc.service}</p>
                    </div>
                    <span className="text-xs text-brand-subtle font-mono">
                      {new Date(inc.startedAt).toLocaleDateString()}
                    </span>
                  </div>

                  <p className="text-xs text-brand-muted leading-relaxed">{inc.summary}</p>

                  {inc.timeline && inc.timeline.length > 0 && (
                    <div className="pt-2 border-t border-brand-border space-y-1">
                      {inc.timeline.map((t, idx) => (
                        <div key={idx} className="flex items-center gap-2 text-[11px] text-brand-subtle font-mono">
                          <Clock className="w-3 h-3 text-brand-subtle" />
                          <span>{t.message}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CUSTOM ENTERPRISE REPORTS */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-brand-ink text-base">Custom Enterprise Reports & Export Center</h3>
              <p className="text-xs text-brand-subtle">
                Generate consolidated financial ledger extracts, contractor 1099 compliance summaries, and team utilization reports.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleExportAudit}
                className="px-4 py-2 bg-brand-ink hover:bg-brand-deep text-white text-xs font-semibold rounded-xl flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export SOC2 / ISO Audit
              </button>
              <button
                onClick={() => setShowReportModal(true)}
                className="px-4 py-2 bg-brand-primary hover:bg-brand-deep text-white text-xs font-semibold rounded-xl flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New Report
              </button>
            </div>
          </div>

          {customReports.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-dashed border-brand-border">
              <FileText className="w-12 h-12 text-brand-subtle mx-auto mb-3" />
              <h4 className="font-bold text-brand-ink text-sm">No custom reports configured</h4>
              <p className="text-xs text-brand-muted max-w-sm mx-auto mb-4">
                Schedule recurring financial extracts or on-demand contractor compliance archives.
              </p>
              <button
                onClick={() => setShowReportModal(true)}
                className="px-4 py-2 bg-brand-primary hover:bg-brand-deep text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Configure First Report
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-brand-border overflow-hidden shadow-sm">
              <div className="divide-y divide-brand-border/60">
                {customReports.map((rep) => (
                  <div key={rep.id} className="p-4 flex items-center justify-between gap-4 hover:bg-brand-surface">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-brand-lavender text-brand-primary rounded-xl">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-bold text-brand-ink text-sm">{rep.name}</h4>
                        <div className="flex items-center gap-2 text-xs text-brand-muted">
                          <span className="font-semibold">{rep.type}</span>
                          <span>•</span>
                          <span className="font-mono uppercase">{rep.format}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        const isCsv = String(rep.format || '').toUpperCase() === 'CSV';
                        const content = isCsv
                          ? `id,name,type,format\n"${rep.id}","${rep.name}","${rep.type}","${rep.format}"\n`
                          : JSON.stringify(rep, null, 2);
                        const blob = new Blob([content], {
                          type: isCsv ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8',
                        });
                        const url = URL.createObjectURL(blob);
                        const link = document.createElement('a');
                        link.href = url;
                        link.download = `${String(rep.name || 'report').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${isCsv ? 'csv' : 'json'}`;
                        link.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="px-3.5 py-1.5 bg-brand-surface hover:bg-brand-lavender text-brand-ink border border-brand-border rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL: CREATE REPORT */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative border border-brand-border">
            <h3 className="text-base font-bold text-brand-ink mb-1">Create Custom Report</h3>
            <p className="text-xs text-brand-muted mb-4">
              Configure parameters for periodic or immediate dataset export.
            </p>

            <form onSubmit={handleCreateReport} className="space-y-4">
              <div>
                <label htmlFor="platformgovernancehub-report-title" className="block text-xs font-bold text-brand-ink uppercase tracking-wider mb-1">
                  Report Title
                </label>
                <input id="platformgovernancehub-report-title"
                  type="text"
                  required
                  value={reportName}
                  onChange={(e) => setReportName(e.target.value)}
                  placeholder="e.g., Q4 2026 Contractor Disbursements & Tax Invoices"
                  className="w-full px-3.5 py-2.5 bg-brand-surface border border-brand-border rounded-xl text-xs focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="platformgovernancehub-dataset-category" className="block text-xs font-bold text-brand-ink uppercase tracking-wider mb-1">
                  Dataset Category
                </label>
                <select id="platformgovernancehub-dataset-category"
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-brand-surface border border-brand-border rounded-xl text-xs focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary focus:outline-none"
                >
                  <option value="FINANCIAL">Financial Ledger & Escrow Disbursements</option>
                  <option value="PROJECT_PERFORMANCE">Project Delivery Velocities & Milestones</option>
                  <option value="TEAM_UTILIZATION">Organization & Agency Seat Utilization</option>
                  <option value="COMPLIANCE">Tax Compliance (1099 / W-8BEN Records)</option>
                </select>
              </div>

              <div>
                <label htmlFor="platformgovernancehub-format" className="block text-xs font-bold text-brand-ink uppercase tracking-wider mb-1">
                  Format
                </label>
                <select id="platformgovernancehub-format"
                  value={reportFormat}
                  onChange={(e) => setReportFormat(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-brand-surface border border-brand-border rounded-xl text-xs focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary focus:outline-none"
                >
                  <option value="CSV">CSV (Comma-Separated Spreadsheet)</option>
                  <option value="JSON">JSON (Machine-Readable Stream)</option>
                  <option value="PDF">PDF (Executive Summary)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-brand-border/60">
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="px-4 py-2 text-xs font-medium text-brand-muted hover:text-brand-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-brand-primary hover:bg-brand-deep text-white text-xs font-bold rounded-xl shadow-sm cursor-pointer"
                >
                  Generate Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
