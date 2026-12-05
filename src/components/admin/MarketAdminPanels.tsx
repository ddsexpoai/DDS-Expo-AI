import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Phone,
  MessageCircle,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  CalendarClock,
  StickyNote,
  UserCheck,
  AlertTriangle,
  ExternalLink,
  Plus,
  Pencil,
  BadgeCheck,
  Loader2,
  CircleCheck,
  CircleAlert,
  CircleX,
  CircleMinus,
} from 'lucide-react';
import {
  CATEGORY_LOOK,
  Kyc,
  KYC_STATUS_LABEL,
  Order,
  ServicePackage,
  ServiceCategoryKey,
  formatDateTime,
  formatDay,
  TEAM_CONTACT_LABEL,
  TeamContactStatus,
  marketApi,
} from '../../services/marketApi';
import { OrderTracker } from '../market/OrderTracker';
import { OrderStatusPill } from '../market/OrderCard';
import { ServiceIcon } from '../market/ServiceIcon';
import { Modal } from '../common/Modal';

const CATEGORY_TITLES: Record<ServiceCategoryKey, string> = {
  FLYERS_DESIGN: 'Flyers & Posters',
  SOCIAL_MEDIA: 'Social Media Marketing',
  BRANDING: 'Branding & Logo',
  REELS_VIDEO: 'Reels & Video',
  ADS_LEADS: 'Ads & Lead Generation',
  WEBSITES_APPS: 'Websites & Apps',
  OTHER: 'Other',
};

const card = 'bg-white rounded-xl border border-brand-border p-5 shadow-2xs';
const btn = 'min-h-10 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50';
const field = 'w-full min-h-10 rounded-lg border border-brand-border px-3 text-sm focus:border-brand-primary focus:outline-none';

function waLink(phone?: string | null) {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  const withCc = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${withCc}`;
}

const ContactButtons: React.FC<{ phone?: string | null; name: string }> = ({ phone, name }) =>
  phone ? (
    <div className="flex flex-wrap gap-2">
      <a href={`tel:${phone}`} className={`${btn} bg-emerald-700 text-white`} aria-label={`Call ${name}`}>
        <Phone className="w-3.5 h-3.5" /> Call {phone}
      </a>
      <a href={waLink(phone)!} target="_blank" rel="noreferrer" className={`${btn} bg-white border border-emerald-300 text-emerald-800`} aria-label={`WhatsApp ${name}`}>
        <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
      </a>
    </div>
  ) : (
    <span className="text-xs text-brand-muted">No phone number</span>
  );

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

const ORDER_FILTERS = [
  { key: 'attention', label: 'Needs attention (new orders to call)' },
  { key: 'active', label: 'Active', status: 'PLACED,ASSIGNED,ACCEPTED,IN_PROGRESS,REVISION_REQUESTED,DELIVERED' },
  { key: 'delivered', label: 'Delivered', status: 'DELIVERED' },
  { key: 'completed', label: 'Completed', status: 'COMPLETED' },
  { key: 'cancelled', label: 'Cancelled', status: 'CANCELLED' },
  { key: 'all', label: 'All' },
];

export const AdminOrdersPanel: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState('active');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(params.get('order'));
  const [candidates, setCandidates] = useState<Awaited<ReturnType<typeof marketApi.admin.candidates>>>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [callNote, setCallNote] = useState('');
  const [note, setNote] = useState('');
  const [resolution, setResolution] = useState('');
  const [cancelReason, setCancelReason] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const f = ORDER_FILTERS.find((x) => x.key === filter)!;
      setOrders(await marketApi.admin.orders({ status: f.status, attention: filter === 'attention' }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const selected = orders.find((o) => o.id === selectedId) || null;

  useEffect(() => {
    if (!selectedId) return;
    marketApi.admin.candidates(selectedId).then(setCandidates).catch(() => setCandidates([]));
    if (!orders.some((o) => o.id === selectedId)) {
      marketApi.order(selectedId).then((o) => setOrders((prev) => [o, ...prev])).catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const act = async (fn: () => Promise<{ data: Order; message?: string }>) => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const r = await fn();
      setOrders((prev) => prev.map((o) => (o.id === r.data.id ? r.data : o)));
      setMsg(r.message || 'Done.');
      setNote('');
      setCallNote('');
      setResolution('');
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const select = (id: string | null) => {
    setSelectedId(id);
    const next = new URLSearchParams(params);
    if (id) next.set('order', id);
    else next.delete('order');
    setParams(next, { replace: true });
  };

  return (
    <div className="grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-4 items-start">
      <div className={`${card} space-y-3`}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink">Orders</h2>
          <button type="button" onClick={load} className={`${btn} border border-brand-border`}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
        <div className="flex gap-1.5 flex-wrap" role="group" aria-label="Filter orders">
          {ORDER_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`${btn} ${filter === f.key ? 'bg-brand-primary text-white' : 'bg-brand-surface text-brand-ink'}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        {orders.length === 0 && !loading && <p className="text-sm text-brand-muted py-6 text-center">No orders here.</p>}
        <ul className="divide-y divide-brand-border">
          {orders.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => select(o.id)}
                aria-current={selectedId === o.id}
                className={`w-full text-left py-3 px-2 rounded-lg flex items-start gap-3 ${selectedId === o.id ? 'bg-brand-lavender' : 'hover:bg-brand-surface'}`}
              >
                <span className="w-9 h-9 rounded-lg text-white flex items-center justify-center shrink-0" style={{ backgroundColor: CATEGORY_LOOK[o.category]?.color }}>
                  <ServiceIcon name={CATEGORY_LOOK[o.category]?.icon} className="w-4 h-4" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-2 flex-wrap">
                    <OrderStatusPill status={o.status} />
                    <span className="text-[11px] text-brand-muted">{o.orderNumber}</span>
                    {(o.needsAdminAttention || o.issue?.open) && (
                      <span className="text-[11px] font-bold text-amber-800 inline-flex items-center gap-0.5">
                        <AlertTriangle className="w-3 h-3" /> Attention
                      </span>
                    )}
                  </span>
                  <span className="block text-sm font-bold text-brand-ink truncate">{o.title}</span>
                  <span className="block text-xs text-brand-muted">
                    {o.contact?.businessName ? `${o.contact.businessName} (${o.customerName})` : o.customerName} →{' '}
                    {o.freelancerName || (o.teamContact?.status !== 'CONFIRMED' ? TEAM_CONTACT_LABEL[o.teamContact?.status || 'WAITING'].toLowerCase() : 'not assigned')} ·{' '}
                    {formatDateTime(o.createdAt)}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className={`${card} space-y-4 xl:sticky xl:top-4`}>
        {!selected ? (
          <p className="text-sm text-brand-muted py-10 text-center">Choose an order to see details and act on it.</p>
        ) : (
          <>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] text-brand-muted">{selected.orderNumber} · {selected.categoryTitle}</p>
                <h3 className="text-lg font-extrabold text-brand-ink">{selected.title}</h3>
                <p className="text-xs text-brand-muted">
                  {selected.packageTitle ? `${selected.packageTitle} · ` : ''}
                  {selected.frequency ? `${selected.frequency} · ` : ''}
                  {selected.promisedBy ? `Due ${formatDay(selected.promisedBy)}` : 'Starts after the call'}
                </p>
              </div>
              <Link to={`/admin/orders/${selected.id}`} className={`${btn} border border-brand-border`}>
                <ExternalLink className="w-3.5 h-3.5" /> Full page
              </Link>
            </div>
            {msg && <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 rounded-lg p-2">{msg}</p>}
            {err && <p className="text-xs text-red-800 bg-red-50 rounded-lg p-2" role="alert">{err}</p>}

            {selected.issue?.open && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 space-y-2">
                <p className="text-sm font-bold text-amber-900">Problem reported: “{selected.issue.text}”</p>
                <label htmlFor="resolution" className="sr-only">Resolution</label>
                <textarea id="resolution" rows={2} className={field} value={resolution} onChange={(e) => setResolution(e.target.value)} placeholder="How it was resolved (both sides are told)" />
                <button type="button" disabled={busy || !resolution.trim()} onClick={() => act(() => marketApi.admin.resolve(selected.id, resolution))} className={`${btn} bg-amber-600 text-white`}>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Mark resolved
                </button>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-lg bg-brand-surface p-3 space-y-1.5">
                <p className="text-[11px] font-bold uppercase text-brand-muted">
                  Customer{selected.customerId === 'guest' ? ' (no account)' : ''}
                </p>
                <p className="text-sm font-bold">{selected.customerName}</p>
                {selected.contact && (
                  <dl className="text-xs text-brand-ink space-y-0.5">
                    {selected.contact.businessName && (
                      <div>
                        <dt className="inline text-brand-muted">Business: </dt>
                        <dd className="inline font-semibold">
                          {selected.contact.businessName}
                          {selected.contact.businessType ? ` (${selected.contact.businessType})` : ''}
                        </dd>
                      </div>
                    )}
                    {selected.contact.city && (
                      <div>
                        <dt className="inline text-brand-muted">City: </dt>
                        <dd className="inline">{selected.contact.city}</dd>
                      </div>
                    )}
                    {selected.contact.phone && (
                      <div>
                        <dt className="inline text-brand-muted">Mobile: </dt>
                        <dd className="inline font-mono">{selected.contact.phone}</dd>
                      </div>
                    )}
                    {selected.contact.whatsapp && (
                      <div>
                        <dt className="inline text-brand-muted">WhatsApp: </dt>
                        <dd className="inline font-mono">{selected.contact.whatsapp}</dd>
                      </div>
                    )}
                    {selected.contact.email && (
                      <div>
                        <dt className="inline text-brand-muted">Email: </dt>
                        <dd className="inline">{selected.contact.email}</dd>
                      </div>
                    )}
                    {selected.contact.bestTime && (
                      <div>
                        <dt className="inline text-brand-muted">Best time: </dt>
                        <dd className="inline">{selected.contact.bestTime}</dd>
                      </div>
                    )}
                  </dl>
                )}
                <ContactButtons phone={selected.contact?.whatsapp || selected.customerPhone} name={selected.customerName} />
              </div>
              <div className="rounded-lg bg-brand-surface p-3 space-y-1.5">
                <p className="text-[11px] font-bold uppercase text-brand-muted">Freelancer</p>
                <p className="text-sm font-bold">{selected.freelancerName || 'Not assigned'}</p>
                {selected.freelancerId && <ContactButtons phone={selected.freelancerPhone} name={selected.freelancerName || 'freelancer'} />}
              </div>
            </div>

            {!['COMPLETED', 'CANCELLED'].includes(selected.status) && (
              <div className={`rounded-lg border p-3 space-y-2 ${selected.teamContact?.status === 'CONFIRMED' ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
                <p className="text-xs font-bold uppercase text-brand-ink">
                  DDS team call — {TEAM_CONTACT_LABEL[selected.teamContact?.status || 'CONFIRMED']}
                  {selected.teamContact?.at ? ` · ${formatDateTime(selected.teamContact.at)}` : ''}
                </p>
                {selected.teamContact?.note && <p className="text-xs text-brand-muted">Last note: {selected.teamContact.note}</p>}
                {selected.teamContact?.status !== 'CONFIRMED' && (
                  <>
                    <label htmlFor="call-note" className="sr-only">Note from the call (only the DDS team sees it)</label>
                    <textarea
                      id="call-note"
                      rows={2}
                      className={field}
                      value={callNote}
                      onChange={(e) => setCallNote(e.target.value)}
                      placeholder="Note from the call — agreed details, price, timeline (only the DDS team sees it)"
                    />
                    <div className="flex flex-wrap gap-2">
                      {(['CONTACTED', 'NOT_REACHABLE', 'CONFIRMED'] as TeamContactStatus[]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={busy}
                          onClick={() => act(() => marketApi.admin.teamContact(selected.id, st, callNote))}
                          className={`${btn} ${st === 'CONFIRMED' ? 'bg-emerald-700 text-white' : 'border border-brand-border bg-white'}`}
                        >
                          {st === 'CONFIRMED' ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" /> Confirmed — start the work
                            </>
                          ) : st === 'CONTACTED' ? (
                            'Spoke with them'
                          ) : (
                            'Not reachable'
                          )}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            <OrderTracker order={selected} compact />

            {selected.answerLines.length > 0 && (
              <ul className="text-xs text-brand-ink space-y-0.5">
                {selected.answerLines.map((l) => (
                  <li key={l}>• {l}</li>
                ))}
              </ul>
            )}
            {selected.description && <p className="text-xs text-brand-muted whitespace-pre-wrap">{selected.description}</p>}

            {!['COMPLETED', 'CANCELLED', 'DELIVERED'].includes(selected.status) && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase text-brand-muted">Assign a verified freelancer</p>
                {candidates.length === 0 ? (
                  <p className="text-xs text-brand-muted">No verified freelancer offers this service yet. Approve one in Verification.</p>
                ) : (
                  <ul className="space-y-1">
                    {candidates.slice(0, 6).map((c) => (
                      <li key={c.userId} className="flex items-center justify-between gap-2 text-xs bg-brand-surface rounded-lg px-2 py-1.5">
                        <span>
                          <strong>{c.name}</strong> · {c.activeOrders} active · {c.completedOrders} done ·{' '}
                          {c.averageRating !== null ? `${c.averageRating}★` : 'no ratings'} · score {c.score}
                        </span>
                        <button
                          type="button"
                          disabled={busy || c.userId === selected.freelancerId}
                          onClick={() => act(() => marketApi.admin.assign(selected.id, c.userId))}
                          className={`${btn} bg-brand-primary text-white`}
                        >
                          <UserCheck className="w-3.5 h-3.5" /> {c.userId === selected.freelancerId ? 'Assigned' : 'Assign'}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div>
              <div className="space-y-1.5">
                <label htmlFor="adm-note" className="text-xs font-bold uppercase text-brand-muted">Post an update to the customer</label>
                <textarea id="adm-note" rows={3} className={field} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Shown on the order timeline" />
                <button type="button" disabled={busy || !note.trim()} onClick={() => act(() => marketApi.admin.note(selected.id, note))} className={`${btn} bg-brand-ink text-white`}>
                  Post update
                </button>
              </div>
            </div>

            {!['COMPLETED', 'CANCELLED'].includes(selected.status) && (
              <div className="flex flex-wrap items-center gap-2 border-t border-brand-border pt-3">
                <label htmlFor="adm-cancel" className="sr-only">Reason for cancelling</label>
                <input
                  id="adm-cancel"
                  className={`${field} flex-1 min-w-[12rem]`}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Reason for cancelling (customer will see it)"
                />
                <button
                  type="button"
                  disabled={busy || !cancelReason.trim()}
                  onClick={() => act(() => marketApi.admin.cancel(selected.id, cancelReason)).then(() => setCancelReason(''))}
                  className={`${btn} text-red-700 border border-red-200 hover:bg-red-50`}
                >
                  <XCircle className="w-3.5 h-3.5" /> Cancel order
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Verification queue
// ---------------------------------------------------------------------------

const KYC_FILTERS = [
  { key: 'SUBMITTED', label: 'Waiting' },
  { key: 'INTERVIEW_SCHEDULED', label: 'Interview' },
  { key: 'CHANGES_REQUESTED', label: 'Changes asked' },
  { key: 'APPROVED', label: 'Verified' },
  { key: 'REJECTED', label: 'Not approved' },
  { key: '', label: 'All' },
];

const KYC_TONE: Record<string, string> = {
  NOT_SUBMITTED: 'bg-brand-surface text-brand-muted',
  SUBMITTED: 'bg-brand-lavender text-brand-deep',
  INTERVIEW_SCHEDULED: 'bg-sky-100 text-sky-900',
  CHANGES_REQUESTED: 'bg-amber-100 text-amber-900',
  APPROVED: 'bg-emerald-100 text-emerald-900',
  REJECTED: 'bg-red-100 text-red-800',
};

export const KycPill: React.FC<{ status: Kyc['status'] }> = ({ status }) => (
  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${KYC_TONE[status]}`}>{KYC_STATUS_LABEL[status]}</span>
);

const DocThumb: React.FC<{ label: string; file: Kyc['files']['aadhaarFront'] }> = ({ label, file }) => (
  <figure className="space-y-1">
    {file ? (
      <a href={file.url} target="_blank" rel="noreferrer" className="block">
        {file.mimeType.startsWith('image/') ? (
          <img src={file.url} alt={label} className="w-full h-32 object-cover rounded-lg border border-brand-border" />
        ) : (
          <span className="w-full h-32 rounded-lg border border-brand-border flex items-center justify-center text-xs">{file.name}</span>
        )}
      </a>
    ) : (
      <span className="w-full h-32 rounded-lg border border-dashed border-brand-border flex items-center justify-center text-xs text-brand-muted">Not uploaded</span>
    )}
    <figcaption className="text-[11px] font-bold text-brand-muted">{label}</figcaption>
  </figure>
);

export const AdminVerificationPanel: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState('SUBMITTED');
  const [list, setList] = useState<Kyc[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(params.get('user'));
  const [detail, setDetail] = useState<Kyc | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [noteText, setNoteText] = useState('');
  const [interviewAt, setInterviewAt] = useState('');
  const [interviewMode, setInterviewMode] = useState('PHONE');
  const [interviewNote, setInterviewNote] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      setList(await marketApi.admin.kycList(filter));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    marketApi.admin.kyc(selectedId).then(setDetail).catch((e) => setErr((e as Error).message));
  }, [selectedId]);

  const select = (id: string) => {
    setSelectedId(id);
    setMsg(null);
    setErr(null);
    const next = new URLSearchParams(params);
    next.set('user', id);
    setParams(next, { replace: true });
  };

  const act = async (fn: () => Promise<{ data: Kyc; message?: string }>) => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const r = await fn();
      setDetail(r.data);
      setList((prev) => prev.map((k) => (k.userId === r.data.userId ? r.data : k)));
      setMsg(r.message || 'Saved.');
      setMessage('');
      setNoteText('');
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)] gap-4 items-start">
      <div className={`${card} space-y-3`}>
        <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink">Freelancer verification</h2>
        <div className="flex gap-1.5 flex-wrap" role="group" aria-label="Filter verification">
          {KYC_FILTERS.map((f) => (
            <button
              key={f.key || 'all'}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`${btn} ${filter === f.key ? 'bg-brand-primary text-white' : 'bg-brand-surface text-brand-ink'}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-brand-primary" />
        ) : list.length === 0 ? (
          <p className="text-sm text-brand-muted py-6 text-center">Nobody here.</p>
        ) : (
          <ul className="divide-y divide-brand-border">
            {list.map((k) => (
              <li key={k.userId}>
                <button
                  type="button"
                  onClick={() => select(k.userId)}
                  aria-current={selectedId === k.userId}
                  className={`w-full text-left py-3 px-2 rounded-lg ${selectedId === k.userId ? 'bg-brand-lavender' : 'hover:bg-brand-surface'}`}
                >
                  <span className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-brand-ink">{k.fullName}</span>
                    <KycPill status={k.status} />
                  </span>
                  <span className="block text-xs text-brand-muted">
                    {k.city || '—'} · {k.serviceCategories.map((c) => CATEGORY_TITLES[c]).join(', ') || 'No services yet'}
                  </span>
                  {k.submittedAt && <span className="block text-[11px] text-brand-subtle">Submitted {formatDateTime(k.submittedAt)}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={`${card} space-y-4`}>
        {!detail ? (
          <p className="text-sm text-brand-muted py-10 text-center">Choose a freelancer to check their documents.</p>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h3 className="text-lg font-extrabold text-brand-ink flex items-center gap-2">
                  {detail.fullName} <KycPill status={detail.status} />
                </h3>
                <p className="text-xs text-brand-muted">
                  {detail.email} · {detail.city}
                  {detail.state ? `, ${detail.state}` : ''} · {detail.experienceYears} yrs · Joined {formatDay(detail.joinedAt || undefined)}
                </p>
                <p className="text-xs text-brand-muted">Aadhaar ends with {detail.aadhaarLast4 || '—'} · Speaks {detail.languages.join(', ') || '—'}</p>
              </div>
              <ContactButtons phone={detail.phone || detail.accountPhone} name={detail.fullName} />
            </div>
            {msg && <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 rounded-lg p-2">{msg}</p>}
            {err && <p className="text-xs text-red-800 bg-red-50 rounded-lg p-2" role="alert">{err}</p>}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <DocThumb label="Aadhaar front" file={detail.files.aadhaarFront} />
              <DocThumb label="Aadhaar back" file={detail.files.aadhaarBack} />
              <DocThumb label="Selfie" file={detail.files.selfie} />
              <DocThumb label="PAN (optional)" file={detail.files.pan} />
            </div>

            <div className="text-sm space-y-1">
              <p>
                <strong>Services:</strong> {detail.serviceCategories.map((c) => CATEGORY_TITLES[c]).join(', ') || '—'}
              </p>
              {detail.about && <p className="text-brand-muted whitespace-pre-wrap">{detail.about}</p>}
              {detail.portfolioLinks.map((l) => (
                <a key={l} href={l} target="_blank" rel="noreferrer" className="block text-brand-primary underline text-xs break-all">
                  {l}
                </a>
              ))}
              {detail.files.samples.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {detail.files.samples.map((f) => (
                    <a key={f.id} href={f.url} target="_blank" rel="noreferrer">
                      <img src={f.url} alt={f.name} className="w-16 h-16 object-cover rounded-lg border border-brand-border" />
                    </a>
                  ))}
                </div>
              )}
              {detail.stats && (
                <p className="text-xs text-brand-muted">
                  Orders: {detail.stats.completedOrders} completed, {detail.stats.activeOrders} active ·{' '}
                  {detail.stats.averageRating !== null ? `${detail.stats.averageRating}★ (${detail.stats.reviewCount})` : 'no ratings'}
                </p>
              )}
            </div>

            {detail.status !== 'NOT_SUBMITTED' && (
              <div className="grid lg:grid-cols-2 gap-4 border-t border-brand-border pt-4">
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase text-brand-muted flex items-center gap-1">
                    <CalendarClock className="w-3.5 h-3.5" /> Interview
                  </p>
                  {detail.interview && (
                    <p className="text-xs text-sky-900 bg-sky-50 rounded-lg p-2">
                      Scheduled {formatDateTime(detail.interview.at)} ({detail.interview.mode.toLowerCase().replace('_', ' ')})
                    </p>
                  )}
                  <label htmlFor="int-at" className="sr-only">Interview date and time</label>
                  <input id="int-at" type="datetime-local" className={field} value={interviewAt} onChange={(e) => setInterviewAt(e.target.value)} />
                  <label htmlFor="int-mode" className="sr-only">Interview type</label>
                  <select id="int-mode" className={field} value={interviewMode} onChange={(e) => setInterviewMode(e.target.value)}>
                    <option value="PHONE">Phone call</option>
                    <option value="VIDEO">Video call</option>
                    <option value="IN_PERSON">In person</option>
                  </select>
                  <input aria-label="Interview note" className={field} value={interviewNote} onChange={(e) => setInterviewNote(e.target.value)} placeholder="Note for the freelancer (optional)" />
                  <button
                    type="button"
                    disabled={busy || !interviewAt || !['SUBMITTED', 'INTERVIEW_SCHEDULED'].includes(detail.status)}
                    onClick={() => act(() => marketApi.admin.interview(detail.userId, new Date(interviewAt).toISOString(), interviewMode, interviewNote))}
                    className={`${btn} bg-sky-700 text-white`}
                  >
                    Schedule interview
                  </button>
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase text-brand-muted flex items-center gap-1">
                    <StickyNote className="w-3.5 h-3.5" /> Internal notes (freelancer can’t see)
                  </p>
                  <label htmlFor="kyc-note" className="sr-only">Note</label>
                  <textarea id="kyc-note" rows={2} className={field} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="e.g. Called, good portfolio, speaks Telugu well" />
                  <div className="flex gap-2">
                    <button type="button" disabled={busy || !noteText.trim()} onClick={() => act(() => marketApi.admin.kycNote(detail.userId, noteText, 'CALL'))} className={`${btn} border border-brand-border`}>
                      <Phone className="w-3.5 h-3.5" /> Log call
                    </button>
                    <button type="button" disabled={busy || !noteText.trim()} onClick={() => act(() => marketApi.admin.kycNote(detail.userId, noteText, 'NOTE'))} className={`${btn} border border-brand-border`}>
                      Add note
                    </button>
                  </div>
                  <ul className="space-y-1 max-h-36 overflow-y-auto" tabIndex={0} aria-label="Internal notes">
                    {[...(detail.adminNotes || [])].reverse().map((n) => (
                      <li key={n.id} className="text-xs bg-brand-surface rounded-lg p-2">
                        {n.text}
                        <span className="block text-[10px] text-brand-subtle">
                          {n.byName} · {formatDateTime(n.at)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {detail.status !== 'NOT_SUBMITTED' && (
              <div className="space-y-2 border-t border-brand-border pt-4">
                <label htmlFor="kyc-msg" className="text-xs font-bold uppercase text-brand-muted">
                  Decision — message to the freelancer
                </label>
                <textarea
                  id="kyc-msg"
                  rows={2}
                  className={field}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Required for changes or rejection, e.g. 'Aadhaar back photo is blurred, please upload again.'"
                />
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy || detail.status === 'APPROVED'} onClick={() => act(() => marketApi.admin.decide(detail.userId, 'APPROVED', message))} className={`${btn} bg-emerald-700 text-white`}>
                    <BadgeCheck className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button type="button" disabled={busy || !message.trim()} onClick={() => act(() => marketApi.admin.decide(detail.userId, 'CHANGES_REQUESTED', message))} className={`${btn} bg-amber-500 text-white`}>
                    Ask for changes
                  </button>
                  <button type="button" disabled={busy || !message.trim()} onClick={() => act(() => marketApi.admin.decide(detail.userId, 'REJECTED', message))} className={`${btn} bg-red-600 text-white`}>
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              </div>
            )}

            {detail.history.length > 0 && (
              <details className="text-xs">
                <summary className="cursor-pointer font-bold text-brand-muted min-h-10 flex items-center">History</summary>
                <ol className="space-y-1 mt-1">
                  {[...detail.history].reverse().map((h, i) => (
                    <li key={i}>
                      <strong>{h.action}</strong> — {h.byName}, {formatDateTime(h.at)}
                      {h.note ? `: ${h.note}` : ''}
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Customers & freelancers
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Add account (admin, customer or freelancer) — shows a temporary password once
// ---------------------------------------------------------------------------
type NewRole = 'ADMIN' | 'CUSTOMER' | 'FREELANCER';
const ROLE_TEXT: Record<NewRole, string> = { ADMIN: 'Admin', CUSTOMER: 'Customer', FREELANCER: 'Freelancer' };

export const AddAccountButton: React.FC<{ defaultRole: NewRole; onCreated?: () => void }> = ({ defaultRole, onCreated }) => {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ role: defaultRole, firstName: '', lastName: '', email: '', phone: '', businessName: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ email: string; temporaryPassword: string; signInAt: string; role: NewRole } | null>(null);
  const [copied, setCopied] = useState(false);

  const close = () => {
    setOpen(false);
    setDone(null);
    setErr(null);
    setCopied(false);
    setForm({ role: defaultRole, firstName: '', lastName: '', email: '', phone: '', businessName: '' });
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const r = await marketApi.admin.createAccount(form);
      setDone({ email: r.data.user.email, temporaryPassword: r.data.temporaryPassword, signInAt: r.data.signInAt, role: form.role });
      onCreated?.();
    } catch (e2) {
      setErr((e2 as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${btn} bg-brand-primary text-white`}>
        <Plus className="w-3.5 h-3.5" /> Add {ROLE_TEXT[defaultRole].toLowerCase()}
      </button>
      <Modal isOpen={open} onClose={close} title={done ? 'Account created' : 'Add an account'} maxWidth="md">
        {done ? (
          <div className="space-y-3 text-sm">
            <p className="text-brand-ink">
              <strong>{done.email}</strong> can now sign in at <strong>{window.location.origin}{done.signInAt}</strong>.
            </p>
            <div className="rounded-lg border border-brand-border bg-brand-surface p-3">
              <p className="text-xs text-brand-muted">Temporary password (shown only now)</p>
              <p className="font-mono text-lg font-bold text-brand-ink select-all" data-testid="temp-password">{done.temporaryPassword}</p>
            </div>
            <p className="text-xs text-brand-muted">
              Tell it to them on a call or in a private message. They must choose their own password when they first sign in.
              {done.role === 'FREELANCER' && ' They still need to finish verification (Aadhaar etc.) before they get orders.'}
            </p>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                className={`${btn} border border-brand-border`}
                onClick={() => {
                  navigator.clipboard?.writeText(`${window.location.origin}${done.signInAt}\nEmail: ${done.email}\nTemporary password: ${done.temporaryPassword}`).then(() => setCopied(true)).catch(() => undefined);
                }}
              >
                {copied ? 'Copied' : 'Copy sign-in details'}
              </button>
              <button type="button" onClick={close} className={`${btn} bg-brand-primary text-white`}>Done</button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <label className="block text-xs font-bold text-brand-ink">
              Account type
              <select value={form.role} onChange={set('role')} className={`${field} mt-1`}>
                <option value="CUSTOMER">Customer</option>
                <option value="FREELANCER">Freelancer</option>
                <option value="ADMIN">Admin (full access)</option>
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-bold text-brand-ink">
                First name
                <input required value={form.firstName} onChange={set('firstName')} className={`${field} mt-1`} autoComplete="off" />
              </label>
              <label className="block text-xs font-bold text-brand-ink">
                Last name
                <input value={form.lastName} onChange={set('lastName')} className={`${field} mt-1`} autoComplete="off" />
              </label>
            </div>
            <label className="block text-xs font-bold text-brand-ink">
              Email
              <input required type="email" value={form.email} onChange={set('email')} className={`${field} mt-1`} autoComplete="off" />
            </label>
            <label className="block text-xs font-bold text-brand-ink">
              Mobile number
              <input type="tel" inputMode="tel" value={form.phone} onChange={set('phone')} className={`${field} mt-1`} placeholder="10-digit mobile" autoComplete="off" />
            </label>
            {form.role === 'CUSTOMER' && (
              <label className="block text-xs font-bold text-brand-ink">
                Business name
                <input value={form.businessName} onChange={set('businessName')} className={`${field} mt-1`} autoComplete="off" />
              </label>
            )}
            {form.role === 'ADMIN' && (
              <p className="text-xs text-amber-800 bg-amber-50 rounded-lg p-2">An admin can see and change everything, including other admins.</p>
            )}
            {err && <p className="text-xs text-red-800 bg-red-50 rounded-lg p-2" role="alert">{err}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={close} className={`${btn} border border-brand-border`}>Cancel</button>
              <button type="submit" disabled={busy} className={`${btn} bg-brand-primary text-white`}>
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Create account
              </button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
};

export const AdminPeoplePanel: React.FC<{ kind: 'customers' | 'freelancers' }> = ({ kind }) => {
  const [rows, setRows] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const t = window.setTimeout(() => {
      marketApi.admin
        .people(kind, q)
        .then(setRows)
        .catch((e) => setErr((e as Error).message))
        .finally(() => setLoading(false));
    }, 250);
    return () => window.clearTimeout(t);
  }, [kind, q, reload]);

  return (
    <div className={`${card} space-y-4`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink">
          {kind === 'customers' ? 'Customers' : 'Freelancers'} ({rows.length})
        </h2>
        <div className="flex flex-wrap items-center gap-2">
        <AddAccountButton defaultRole={kind === 'customers' ? 'CUSTOMER' : 'FREELANCER'} onCreated={() => setReload((n) => n + 1)} />
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-brand-subtle absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            aria-label={`Search ${kind}`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Name, email or phone"
            className="pl-8 pr-3 min-h-10 text-sm border border-brand-border rounded-lg focus:border-brand-primary focus:outline-none"
          />
        </div>
        </div>
      </div>
      {err && <p className="text-xs text-red-800" role="alert">{err}</p>}
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`${kind} table`}>
        <table className="w-full text-left text-xs">
          <thead className="bg-brand-surface text-brand-muted uppercase tracking-wider text-[10px] border-y border-brand-border">
            <tr>
              <th className="py-2.5 px-3">Name</th>
              <th className="py-2.5 px-3">Contact</th>
              <th className="py-2.5 px-3">City</th>
              {kind === 'customers' ? (
                <>
                  <th className="py-2.5 px-3">Orders</th>
                  <th className="py-2.5 px-3">Last order</th>
                </>
              ) : (
                <>
                  <th className="py-2.5 px-3">Verification</th>
                  <th className="py-2.5 px-3">Work</th>
                  <th className="py-2.5 px-3">Status</th>
                </>
              )}
              <th className="py-2.5 px-3">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={7} className="py-6 text-center text-brand-muted">
                  No {kind} yet.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-brand-surface align-top">
                <td className="py-2.5 px-3">
                  <p className="font-bold text-brand-ink">{r.name}</p>
                  {r.businessName && <p className="text-[11px] text-brand-muted">{r.businessName}</p>}
                  {r.isSuspended && <p className="text-[11px] font-bold text-red-700">Suspended</p>}
                </td>
                <td className="py-2.5 px-3">
                  {r.phone ? (
                    <a href={`tel:${r.phone}`} className="font-bold text-brand-primary underline inline-flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {r.phone}
                    </a>
                  ) : (
                    <span className="text-brand-muted">No phone</span>
                  )}
                  <p className="text-[11px] text-brand-muted">{r.email}</p>
                </td>
                <td className="py-2.5 px-3">{r.city || '—'}</td>
                {kind === 'customers' ? (
                  <>
                    <td className="py-2.5 px-3">
                      {r.totalOrders} total · {r.activeOrders} active · {r.completedOrders} done
                    </td>
                    <td className="py-2.5 px-3">{r.lastOrderAt ? formatDay(r.lastOrderAt) : '—'}</td>
                  </>
                ) : (
                  <>
                    <td className="py-2.5 px-3">
                      <Link to={`/admin/dashboard?tab=verification&user=${r.id}`} className="inline-flex">
                        <KycPill status={r.kycStatus} />
                      </Link>
                      <p className="text-[11px] text-brand-muted mt-1">
                        {(r.serviceCategories as ServiceCategoryKey[]).map((c) => CATEGORY_TITLES[c]).join(', ')}
                      </p>
                    </td>
                    <td className="py-2.5 px-3">
                      {r.activeOrders} active · {r.completedOrders} done
                      <p className="text-[11px] text-brand-muted">
                        {r.averageRating !== null ? `${r.averageRating}★ (${r.reviewCount})` : 'No ratings'}
                        {r.onTimeRate !== null ? ` · ${r.onTimeRate}% on time` : ''}
                      </p>
                    </td>
                    <td className="py-2.5 px-3">{r.availability === 'Busy' ? 'Paused' : 'Taking orders'}</td>
                  </>
                )}
                <td className="py-2.5 px-3">{formatDay(r.joinedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Services & packages
// ---------------------------------------------------------------------------

const EMPTY_PKG: Partial<ServicePackage> = {
  title: '',
  category: 'FLYERS_DESIGN',
  billingBasis: 'One-time',
  includes: [],
  deliveryDays: 3,
  revisions: 2,
  isDDSProduct: true,
  isActive: true,
  sortOrder: 50,
};

export const AdminServicesPanel: React.FC = () => {
  const [pkgs, setPkgs] = useState<ServicePackage[]>([]);
  const [editing, setEditing] = useState<Partial<ServicePackage> | null>(null);
  const [includes, setIncludes] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = () => marketApi.admin.packages().then(setPkgs).catch((e) => setErr((e as Error).message));
  useEffect(() => {
    load();
  }, []);

  const open = (p: Partial<ServicePackage>) => {
    setEditing({ ...p });
    setIncludes((p.includes || []).join('\n'));
    setErr(null);
  };

  const save = async () => {
    if (!editing) return;
    setBusy(true);
    setErr(null);
    try {
      await marketApi.admin.savePackage({ ...editing, includes: includes.split('\n').map((s) => s.trim()).filter(Boolean) });
      setEditing(null);
      await load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const sorted = useMemo(() => [...pkgs].sort((a, b) => a.sortOrder - b.sortOrder), [pkgs]);

  return (
    <div className={`${card} space-y-4`}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink">Services & DDS packages</h2>
          <p className="text-xs text-brand-muted">What is included, delivery days and free changes. No prices are shown on the website — the team discusses them on the call.</p>
        </div>
        <button type="button" onClick={() => open(EMPTY_PKG)} className={`${btn} bg-brand-primary text-white`}>
          <Plus className="w-3.5 h-3.5" /> New package
        </button>
      </div>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Packages table">
        <table className="w-full text-left text-xs">
          <thead className="bg-brand-surface text-brand-muted uppercase tracking-wider text-[10px] border-y border-brand-border">
            <tr>
              <th className="py-2.5 px-3">Package</th>
              <th className="py-2.5 px-3">How often</th>
              <th className="py-2.5 px-3">Delivery</th>
              <th className="py-2.5 px-3">Changes</th>
              <th className="py-2.5 px-3">Shown</th>
              <th className="py-2.5 px-3 text-right">Edit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {sorted.map((p) => (
              <tr key={p.id} className="hover:bg-brand-surface">
                <td className="py-2.5 px-3">
                  <p className="font-bold text-brand-ink">{p.title}</p>
                  <p className="text-[11px] text-brand-muted">{CATEGORY_TITLES[p.category]}</p>
                </td>
                <td className="py-2.5 px-3">{p.billingBasis}</td>
                <td className="py-2.5 px-3">{p.deliveryDays} days</td>
                <td className="py-2.5 px-3">{p.revisions}</td>
                <td className="py-2.5 px-3">{p.isActive ? 'Yes' : 'Hidden'}</td>
                <td className="py-2.5 px-3 text-right">
                  <button type="button" onClick={() => open(p)} className={`${btn} border border-brand-border`} aria-label={`Edit ${p.title}`}>
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal isOpen={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? 'Edit package' : 'New package'} maxWidth="lg">
        {editing && (
          <div className="space-y-3">
            {err && <p className="text-xs text-red-800 bg-red-50 rounded-lg p-2" role="alert">{err}</p>}
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="pk-title" className="text-xs font-bold">Title</label>
                <input id="pk-title" className={field} value={editing.title || ''} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label htmlFor="pk-cat" className="text-xs font-bold">Service</label>
                <select id="pk-cat" className={field} value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value as ServiceCategoryKey })}>
                  {Object.entries(CATEGORY_TITLES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="pk-billing" className="text-xs font-bold">How often</label>
                <select id="pk-billing" className={field} value={editing.billingBasis || 'One-time'} onChange={(e) => setEditing({ ...editing, billingBasis: e.target.value })}>
                  {Array.from(new Set(['One-time', 'Per month', 'Yearly', 'Per week', editing.billingBasis || 'One-time'])).map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="pk-days" className="text-xs font-bold">Delivery days (first delivery)</label>
                <input id="pk-days" type="number" min={1} className={field} value={editing.deliveryDays ?? 3} onChange={(e) => setEditing({ ...editing, deliveryDays: Number(e.target.value) })} />
              </div>
              <div className="space-y-1">
                <label htmlFor="pk-rev" className="text-xs font-bold">Free changes</label>
                <input id="pk-rev" type="number" min={0} className={field} value={editing.revisions ?? 2} onChange={(e) => setEditing({ ...editing, revisions: Number(e.target.value) })} />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="pk-inc" className="text-xs font-bold">What is included (one per line)</label>
                <textarea id="pk-inc" rows={3} className={field} value={includes} onChange={(e) => setIncludes(e.target.value)} />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={Boolean(editing.isActive)} onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })} /> Show to customers
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={Boolean(editing.isDDSProduct)} onChange={(e) => setEditing({ ...editing, isDDSProduct: e.target.checked })} /> DDS package (promoted)
              </label>
            </div>
            <button type="button" disabled={busy} onClick={save} className="w-full min-h-11 rounded-lg bg-brand-primary text-white font-bold">
              {busy ? 'Saving…' : 'Save package'}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
};

// ---------------------------------------------------------------------------
// System check
// ---------------------------------------------------------------------------

const CHECK_LOOK = {
  ok: { icon: CircleCheck, cls: 'text-emerald-700', label: 'Working' },
  warn: { icon: CircleAlert, cls: 'text-amber-700', label: 'Needs attention' },
  fail: { icon: CircleX, cls: 'text-red-700', label: 'Not working' },
  off: { icon: CircleMinus, cls: 'text-brand-muted', label: 'Not switched on' },
} as const;

export const AdminSystemCheckPanel: React.FC = () => {
  const [data, setData] = useState<Awaited<ReturnType<typeof marketApi.admin.systemCheck>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const run = async (ai: boolean) => {
    setBusy(true);
    setErr(null);
    try {
      setData(await marketApi.admin.systemCheck(ai));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    run(false);
  }, []);

  return (
    <div className={`${card} space-y-4`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-brand-ink">System check</h2>
          <p className="text-xs text-brand-muted">
            Tests the database, Supabase (logins and files) and Gemini (voice). The same check runs in a terminal with “npm run check”.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={() => run(false)} className={`${btn} border border-brand-border`}>
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} /> Quick check
          </button>
          <button type="button" disabled={busy} onClick={() => run(true)} className={`${btn} bg-brand-primary text-white`}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CircleCheck className="w-3.5 h-3.5" />} Full check (includes Gemini voice test)
          </button>
        </div>
      </div>
      {err && <p className="text-xs text-red-800 bg-red-50 rounded-lg p-2" role="alert">{err}</p>}
      {data && (
        <ul className="divide-y divide-brand-border">
          {data.items.map((it) => {
            const look = CHECK_LOOK[it.status];
            const Icon = look.icon;
            return (
              <li key={it.key} className="py-3 flex gap-3">
                <Icon className={`w-6 h-6 shrink-0 ${look.cls}`} aria-hidden="true" />
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-bold text-brand-ink">
                    {it.label} <span className={`text-xs font-bold ${look.cls}`}>— {look.label}</span>
                    {it.ms !== undefined && <span className="text-xs font-normal text-brand-subtle"> · {it.ms} ms</span>}
                  </p>
                  <p className="text-sm text-brand-muted break-words">{it.detail}</p>
                  {it.fix && it.status !== 'ok' && <p className="text-xs text-brand-ink"><strong>How to fix:</strong> {it.fix}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {data && <p className="text-[11px] text-brand-subtle">Checked {formatDateTime(data.checkedAt)}</p>}
      {data && <SupabaseTablesHelp items={data.items} onDone={() => run(false)} />}
    </div>
  );
};

/** Buttons for the Supabase tables: copy now, or get the SQL to create them. */
const SupabaseTablesHelp: React.FC<{ items: Array<{ key: string; status: string; detail: string }>; onDone: () => void }> = ({ items, onDone }) => {
  const tables = items.find((i) => i.key === 'supabase_tables');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [sql, setSql] = useState<string | null>(null);
  if (!tables || tables.status === 'off') return null;
  const missing = /not been created/i.test(tables.detail);
  return (
    <div className="rounded-lg border border-brand-border bg-brand-surface p-3 space-y-2">
      <p className="text-xs font-bold text-brand-ink">Supabase tables</p>
      <p className="text-xs text-brand-muted">
        Every account, order, verification and file record is copied to Supabase within seconds. To look at it: Supabase → Table Editor
        (tables: accounts, orders, order_updates, freelancer_verifications, files, …). Passwords are in Authentication → Users and files in Storage → {'"dds-private"'}.
      </p>
      <div className="flex flex-wrap gap-2">
        {!missing && (
          <button
            type="button"
            disabled={busy}
            className={`${btn} border border-brand-border bg-white`}
            onClick={async () => {
              setBusy(true);
              setMsg(null);
              try {
                const r = await marketApi.admin.supabaseSync();
                setMsg(`Copied: ${r.data.written} rows written, ${r.data.removed} removed.`);
                onDone();
              } catch (e) {
                setMsg((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} /> Copy to Supabase now
          </button>
        )}
        {missing && (
          <button
            type="button"
            className={`${btn} border border-brand-border bg-white`}
            onClick={async () => {
              try {
                const text = await marketApi.admin.schemaSql();
                setSql(text);
                await navigator.clipboard?.writeText(text).catch(() => undefined);
                setMsg('SQL copied. In Supabase open SQL Editor → New query, paste, press Run. The website notices the tables within a minute.');
              } catch (e) {
                setMsg((e as Error).message);
              }
            }}
          >
            Copy the SQL that creates the tables
          </button>
        )}
      </div>
      {msg && <p className="text-xs text-brand-ink" role="status">{msg}</p>}
      {sql && (
        <textarea readOnly aria-label="SQL for Supabase tables" value={sql} className="w-full h-40 font-mono text-[11px] rounded-lg border border-brand-border p-2 bg-white" />
      )}
    </div>
  );
};
