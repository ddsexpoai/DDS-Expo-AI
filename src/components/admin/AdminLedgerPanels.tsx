import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, Flag, RefreshCw, RotateCcw, Scale, Wallet } from 'lucide-react';

/**
 * Read-only admin panels backed by the dedicated admin endpoints:
 *   /api/admin/finance/overview, /payouts, /refunds, /transactions
 *   /api/admin/disputes
 *   /api/admin/reports
 * Payments stay DISABLED in this build, so these panels only show records that genuinely exist.
 */

async function adminGet<T>(path: string): Promise<T> {
  const token = localStorage.getItem('ddsexpo_token');
  const res = await fetch(path, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: 'include',
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) {
    throw new Error(json.message || `Request failed (${res.status})`);
  }
  return json.data as T;
}

const formatMoney = (amount: unknown, currency = 'INR') => {
  const n = Number(amount ?? 0);
  return `${currency === 'INR' ? '₹' : currency + ' '}${n.toLocaleString(currency === 'INR' ? 'en-IN' : 'en-US')}`;
};

const formatDate = (value: unknown) => {
  if (!value) return '—';
  const d = new Date(String(value));
  return Number.isNaN(d.getTime())
    ? String(value)
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const humanize = (value: unknown) =>
  String(value ?? '—')
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase());

const StatusChip: React.FC<{ value: unknown }> = ({ value }) => (
  <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-brand-lavender text-brand-deep border border-brand-border">
    {humanize(value)}
  </span>
);

const PanelError: React.FC<{ message: string; onRetry: () => void }> = ({ message, onRetry }) => (
  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-3">
    <span className="flex items-center gap-2">
      <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
      {message}
    </span>
    <button
      type="button"
      onClick={onRetry}
      className="inline-flex items-center gap-1 font-semibold text-red-800 hover:underline min-h-8"
    >
      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> Retry
    </button>
  </div>
);

const EmptyRow: React.FC<{ text: string }> = ({ text }) => (
  <p className="text-xs text-brand-muted py-6 text-center">{text}</p>
);

// ---------------------------------------------------------------------------
// Finance
// ---------------------------------------------------------------------------

interface FinanceMetrics {
  totalGMV: number;
  platformRevenue: number;
  totalEscrowHeld: number;
  totalPaymentsCount: number;
  successfulPaymentsCount: number;
  failedPaymentsCount: number;
  pendingPayoutsCount: number;
  pendingPayoutsAmount: number;
  completedPayoutsAmount: number;
  refundsCount: number;
  currency: string;
}

export const FinanceLedgerPanel: React.FC = () => {
  const [metrics, setMetrics] = useState<FinanceMetrics | null>(null);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [refunds, setRefunds] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [overview, payoutData, refundData, txData] = await Promise.all([
        adminGet<{ metrics: FinanceMetrics }>('/api/admin/finance/overview'),
        adminGet<{ payouts: any[] }>('/api/admin/finance/payouts'),
        adminGet<{ refunds: any[] }>('/api/admin/finance/refunds'),
        adminGet<{ transactions: any[] }>('/api/admin/finance/transactions'),
      ]);
      setMetrics(overview.metrics);
      setPayouts(payoutData.payouts || []);
      setRefunds(refundData.refunds || []);
      setTransactions(txData.transactions || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load finance records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const currency = metrics?.currency || 'INR';
  const metricCards = metrics
    ? [
        { label: 'Gross Value (GMV)', value: formatMoney(metrics.totalGMV, currency) },
        { label: 'Platform Revenue', value: formatMoney(metrics.platformRevenue, currency) },
        { label: 'Held in Escrow', value: formatMoney(metrics.totalEscrowHeld, currency) },
        {
          label: 'Payments',
          value: `${metrics.successfulPaymentsCount} ok · ${metrics.failedPaymentsCount} failed`,
        },
        {
          label: 'Pending Payouts',
          value: `${metrics.pendingPayoutsCount} · ${formatMoney(metrics.pendingPayoutsAmount, currency)}`,
        },
        { label: 'Refund Requests', value: String(metrics.refundsCount) },
      ]
    : [];

  return (
    <div className="space-y-6">
      {error && <PanelError message={error} onRetry={load} />}

      <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink flex items-center gap-2">
          <Wallet className="w-4 h-4 text-brand-primary" aria-hidden="true" />
          <span>Finance Overview (read-only)</span>
        </h2>
        {loading && !metrics ? (
          <EmptyRow text="Loading finance records…" />
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {metricCards.map((card) => (
              <div key={card.label} className="p-4 rounded-xl bg-brand-surface border border-brand-border space-y-1">
                <span className="text-xs text-brand-muted font-medium">{card.label}</span>
                <p className="text-lg font-extrabold text-brand-ink tabular-nums">{card.value}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-brand-border p-6 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-brand-ink flex items-center gap-2">
            <ArrowUpRight className="w-4 h-4 text-brand-primary" aria-hidden="true" />
            Payout Requests ({payouts.length})
          </h3>
          {payouts.length === 0 ? (
            <EmptyRow text="No payout requests recorded. Payouts are disabled while payments are off." />
          ) : (
            <div className="divide-y divide-brand-border text-xs">
              {payouts.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-brand-ink truncate">{p.userName || 'Developer'}</p>
                    <p className="text-[11px] text-brand-muted truncate">
                      {p.userEmail || '—'} · {formatDate(p.createdAt)}
                    </p>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <p className="font-bold text-brand-ink tabular-nums">{formatMoney(p.amount, p.currency)}</p>
                    <StatusChip value={p.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-brand-border p-6 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-brand-ink flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-brand-primary" aria-hidden="true" />
            Refund Requests ({refunds.length})
          </h3>
          {refunds.length === 0 ? (
            <EmptyRow text="No refund requests recorded." />
          ) : (
            <div className="divide-y divide-brand-border text-xs">
              {refunds.map((r) => (
                <div key={r.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-brand-ink truncate">{r.milestoneTitle || 'Milestone'}</p>
                    <p className="text-[11px] text-brand-muted truncate">
                      {r.userName || 'Client'} · {formatDate(r.createdAt)}
                    </p>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <p className="font-bold text-brand-ink tabular-nums">{formatMoney(r.amount, r.currency)}</p>
                    <StatusChip value={r.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-brand-border p-6 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-brand-ink flex items-center gap-2">
          <ArrowDownLeft className="w-4 h-4 text-brand-primary" aria-hidden="true" />
          Transaction Ledger ({transactions.length})
        </h3>
        {transactions.length === 0 ? (
          <EmptyRow text="No transactions recorded." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-brand-surface text-brand-muted uppercase text-[10px] border-y border-brand-border">
                <tr>
                  <th scope="col" className="py-2 px-3">Date</th>
                  <th scope="col" className="py-2 px-3">Description</th>
                  <th scope="col" className="py-2 px-3">Type</th>
                  <th scope="col" className="py-2 px-3 text-right">Amount</th>
                  <th scope="col" className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2 px-3 whitespace-nowrap">{formatDate(t.createdAt)}</td>
                    <td className="py-2 px-3">{t.description || t.reference}</td>
                    <td className="py-2 px-3">{humanize(t.type)}</td>
                    <td className="py-2 px-3 text-right tabular-nums">
                      {t.direction === 'DEBIT' ? '−' : '+'}
                      {formatMoney(t.amount, t.currency)}
                    </td>
                    <td className="py-2 px-3">
                      <StatusChip value={t.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Disputes
// ---------------------------------------------------------------------------

export const DisputesPanel: React.FC = () => {
  const [disputes, setDisputes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminGet<{ disputes: any[] }>('/api/admin/disputes');
      setDisputes(data.disputes || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load disputes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4">
      <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink flex items-center gap-2">
        <Scale className="w-4 h-4 text-brand-primary" aria-hidden="true" />
        <span>Contract Disputes ({disputes.length})</span>
      </h2>
      {error && <PanelError message={error} onRetry={load} />}
      {loading ? (
        <EmptyRow text="Loading disputes…" />
      ) : disputes.length === 0 ? (
        <EmptyRow text="No active or historical contract disputes." />
      ) : (
        <div className="divide-y divide-brand-border text-xs">
          {disputes.map((d) => (
            <div key={d.id} className="py-3 space-y-1">
              <div className="flex items-center justify-between gap-3">
                <span className="font-bold text-brand-ink">{humanize(d.reason)}</span>
                <span className="flex items-center gap-2 shrink-0">
                  <StatusChip value={d.priority} />
                  <StatusChip value={d.status} />
                </span>
              </div>
              <p className="text-brand-muted">{d.description}</p>
              <p className="text-[11px] text-brand-subtle">
                Disputed amount {formatMoney(d.disputedAmount ?? d.amount, d.currency)} · opened {formatDate(d.createdAt)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// User-submitted moderation reports
// ---------------------------------------------------------------------------

export const ModerationReportsPanel: React.FC = () => {
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminGet<{ reports: any[] }>('/api/admin/reports');
      setReports(data.reports || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="bg-white rounded-xl border border-brand-border p-6 space-y-4">
      <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink flex items-center gap-2">
        <Flag className="w-4 h-4 text-brand-primary" aria-hidden="true" />
        <span>User Reports &amp; Moderation ({reports.length})</span>
      </h2>
      {error && <PanelError message={error} onRetry={load} />}
      {loading ? (
        <EmptyRow text="Loading reports…" />
      ) : reports.length === 0 ? (
        <EmptyRow text="No user, project or message reports have been submitted." />
      ) : (
        <div className="divide-y divide-brand-border text-xs">
          {reports.map((r) => (
            <div key={r.id} className="py-3 space-y-1">
              <div className="flex items-center justify-between gap-3">
                <span className="font-bold text-brand-ink">
                  {humanize(r.type)} · {r.reason}
                </span>
                <StatusChip value={r.status} />
              </div>
              <p className="text-brand-muted">{r.description}</p>
              <p className="text-[11px] text-brand-subtle">Submitted {formatDate(r.createdAt)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
