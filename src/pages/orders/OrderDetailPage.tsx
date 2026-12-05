import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Flag,
  Link2,
  Loader2,
  MapPin,
  MessageSquare,
  Paperclip,
  PartyPopper,
  RefreshCw,
  Send,
  ShieldCheck,
  Star,
  ThumbsDown,
  ThumbsUp,
  XCircle,
  Hammer,
  Package,
} from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { CATEGORY_LOOK, FileRef, Order, formatDateTime, formatDay, marketApi } from '../../services/marketApi';
import { OrderHeadline, OrderTracker, timeLeft } from '../../components/market/OrderTracker';
import { ServiceIcon } from '../../components/market/ServiceIcon';
import { Skeleton } from '../../components/common/Skeleton';
import { Modal } from '../../components/common/Modal';

const FileList: React.FC<{ files: FileRef[] }> = ({ files }) => {
  if (!files.length) return null;
  return (
    <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {files.map((f) => (
        <li key={f.id}>
          <a
            href={f.url}
            target="_blank"
            rel="noreferrer"
            className="block rounded-xl border border-brand-border overflow-hidden bg-brand-surface hover:border-brand-primary"
          >
            {f.mimeType.startsWith('image/') ? (
              <img src={f.url} alt={f.name} className="w-full h-28 object-cover" loading="lazy" />
            ) : (
              <div className="h-28 flex flex-col items-center justify-center gap-1 text-brand-muted">
                <FileText className="w-7 h-7" />
              </div>
            )}
            <span className="block px-2 py-1.5 text-xs font-semibold text-brand-ink truncate">{f.name}</span>
          </a>
        </li>
      ))}
    </ul>
  );
};

const Stars: React.FC<{ value: number | null; size?: string }> = ({ value, size = 'w-4 h-4' }) => (
  <span className="inline-flex" role="img" aria-label={value === null ? 'No ratings yet' : `${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((i) => (
      <Star key={i} className={`${size} ${value !== null && i <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-brand-border'}`} />
    ))}
  </span>
);

export const OrderDetailPage: React.FC<{ role: 'seller' | 'freelancer' | 'admin' }> = ({ role }) => {
  const { id = '' } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const { socket } = useSocket();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    (location.state as { justPlaced?: boolean } | null)?.justPlaced ? 'placed' : null
  );
  const [busy, setBusy] = useState<string | null>(null);

  const [chatText, setChatText] = useState('');
  const [chatFiles, setChatFiles] = useState<FileRef[]>([]);
  const [modal, setModal] = useState<null | 'revision' | 'issue' | 'cancel' | 'decline' | 'deliver'>(null);
  const [modalText, setModalText] = useState('');
  const [deliverFiles, setDeliverFiles] = useState<FileRef[]>([]);
  const [deliverLinks, setDeliverLinks] = useState('');
  const [stars, setStars] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    try {
      const o = await marketApi.order(id);
      setOrder(o);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
    const t = window.setInterval(load, 20000);
    return () => window.clearInterval(t);
  }, [load]);

  useEffect(() => {
    if (!socket) return;
    const handler = (p: { orderId: string }) => {
      if (p.orderId === id) load();
    };
    socket.on('order:updated', handler);
    return () => {
      socket.off('order:updated', handler);
    };
  }, [socket, id, load]);

  const run = async (key: string, fn: () => Promise<{ data: Order | null; message?: string }>) => {
    setBusy(key);
    setError(null);
    try {
      const r = await fn();
      if (r.data) setOrder(r.data);
      else await load();
      if (r.message) setNotice(r.message);
      setModal(null);
      setModalText('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const upload = async (list: FileList | null, setter: React.Dispatch<React.SetStateAction<FileRef[]>>) => {
    if (!list) return;
    setBusy('upload');
    try {
      for (const f of Array.from(list).slice(0, 5)) {
        const ref = await marketApi.uploadOrderFile(f);
        setter((prev) => [...prev, ref]);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const sendChat = async () => {
    if (!order || (!chatText.trim() && !chatFiles.length)) return;
    await run('chat', () => marketApi.message(order.id, chatText.trim(), chatFiles.map((f) => f.id)));
    setChatText('');
    setChatFiles([]);
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  };

  const backHref = role === 'freelancer' ? '/freelancer/orders' : role === 'admin' ? '/admin/dashboard?tab=orders' : '/orders';
  const viewer = order?.viewerRole || (role === 'freelancer' ? 'FREELANCER' : role === 'admin' ? 'ADMIN' : 'CUSTOMER');
  const isCustomer = viewer === 'CUSTOMER';
  const isFreelancer = viewer === 'FREELANCER';
  const closed = order ? ['COMPLETED', 'CANCELLED'].includes(order.status) : true;

  return (
    <DashboardLayout role={role}>
      <div className="max-w-6xl mx-auto space-y-5 pb-10">
        <Link to={backHref} className="inline-flex items-center gap-1 text-sm font-bold text-brand-muted hover:text-brand-primary min-h-11">
          <ArrowLeft className="w-4 h-4" /> {role === 'admin' ? 'All orders' : 'My orders'}
        </Link>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-10 w-1/2" />
            <Skeleton className="h-28 w-full rounded-2xl" />
            <Skeleton className="h-80 w-full rounded-2xl" />
          </div>
        ) : !order ? (
          <div className="bg-white rounded-2xl border border-brand-border p-8 text-center space-y-2">
            <p className="text-lg font-extrabold text-brand-ink">Order not found</p>
            <p className="text-sm text-brand-muted">{error}</p>
          </div>
        ) : (
          <>
            {notice === 'placed' && (
              <div className="rounded-2xl bg-emerald-700 text-white p-5 flex items-start gap-3" role="status">
                <PartyPopper className="w-8 h-8 shrink-0" />
                <div>
                  <p className="text-lg font-extrabold">Order placed! Number {order.orderNumber}</p>
                  <p className="text-sm text-white/90">
                    The DDS team will call you soon to go over the details and the price. Nothing to pay now. You will see every step here.
                  </p>
                </div>
              </div>
            )}
            {notice && notice !== 'placed' && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 p-3 text-sm font-semibold" role="status">
                {notice}
              </div>
            )}
            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 text-red-800 p-3 text-sm" role="alert">
                {error}
              </div>
            )}

            <header className="flex flex-col sm:flex-row sm:items-start gap-3 justify-between">
              <div className="flex items-start gap-3 min-w-0">
                <span
                  className="w-12 h-12 rounded-xl text-white flex items-center justify-center shrink-0"
                  style={{ backgroundColor: CATEGORY_LOOK[order.category]?.color || '#7C3AED' }}
                >
                  <ServiceIcon name={CATEGORY_LOOK[order.category]?.icon} className="w-6 h-6" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-brand-muted uppercase tracking-wider">
                    {order.orderNumber} · {order.categoryTitle}
                  </p>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-brand-ink">{order.title}</h1>
                  <p className="text-sm text-brand-muted">Placed {formatDateTime(order.createdAt)}</p>
                </div>
              </div>
              {order.frequency && (
                <div className="text-left sm:text-right">
                  <p className="text-sm font-bold text-brand-ink">{order.frequency}</p>
                </div>
              )}
            </header>

            <OrderHeadline order={order} audience={viewer} />

            <div className="grid lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] gap-5 items-start">
              {/* LEFT: tracker + actions */}
              <div className="space-y-5 lg:sticky lg:top-4">
                <section aria-labelledby="track-heading" className="bg-white rounded-2xl border border-brand-border p-5 space-y-4">
                  <h2 id="track-heading" className="text-base font-extrabold text-brand-ink">
                    {isCustomer ? 'Track your order' : 'Order progress'}
                  </h2>
                  <OrderTracker order={order} />
                </section>

                <section aria-label="Actions" className="bg-white rounded-2xl border border-brand-border p-5 space-y-3">
                  {/* Customer actions */}
                  {isCustomer && order.status === 'DELIVERED' && (
                    <>
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => run('ack', () => marketApi.acknowledge(order.id))}
                        className="w-full min-h-14 rounded-2xl bg-emerald-700 text-white text-lg font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                      >
                        {busy === 'ack' ? <Loader2 className="w-5 h-5 animate-spin" /> : <ThumbsUp className="w-6 h-6" />} I received it
                      </button>
                      <button
                        type="button"
                        disabled={order.revisionsUsed >= order.revisionsAllowed}
                        onClick={() => setModal('revision')}
                        className="w-full min-h-12 rounded-2xl border-2 border-brand-border text-brand-ink font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        <RefreshCw className="w-5 h-5" /> Ask for changes ({order.revisionsAllowed - order.revisionsUsed} left)
                      </button>
                    </>
                  )}
                  {isCustomer && order.status === 'COMPLETED' && !order.rating && (
                    <div className="space-y-3">
                      <p className="text-base font-extrabold text-brand-ink">How was the work?</p>
                      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
                        {[1, 2, 3, 4, 5].map((i) => (
                          <button
                            key={i}
                            type="button"
                            role="radio"
                            aria-checked={stars === i}
                            aria-label={`${i} star${i > 1 ? 's' : ''}`}
                            onClick={() => setStars(i)}
                            className="min-w-11 min-h-11 flex items-center justify-center"
                          >
                            <Star className={`w-9 h-9 ${i <= stars ? 'fill-amber-400 text-amber-400' : 'text-brand-border'}`} />
                          </button>
                        ))}
                      </div>
                      <label htmlFor="review-text" className="sr-only">
                        Comment
                      </label>
                      <textarea
                        id="review-text"
                        rows={2}
                        value={reviewText}
                        onChange={(e) => setReviewText(e.target.value)}
                        placeholder="Say something about the freelancer (optional)"
                        className="w-full rounded-xl border border-brand-border p-3 text-sm focus:border-brand-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!stars || busy !== null}
                        onClick={() => run('review', () => marketApi.review(order.id, stars, reviewText))}
                        className="w-full min-h-12 rounded-2xl bg-brand-primary text-white font-extrabold disabled:opacity-50"
                      >
                        Submit rating
                      </button>
                    </div>
                  )}
                  {order.rating && (
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-brand-ink">Customer rating</p>
                      <Stars value={order.rating.stars} size="w-6 h-6" />
                      {order.rating.comment && <p className="text-sm text-brand-muted">“{order.rating.comment}”</p>}
                    </div>
                  )}

                  {/* Freelancer actions */}
                  {isFreelancer && order.status === 'ASSIGNED' && (
                    <>
                      <p className="text-sm text-brand-ink">
                        Accept within <strong>{timeLeft(order.acceptBy, Date.now())}</strong>. You will need to deliver in{' '}
                        <strong>{order.deliveryDays} day{order.deliveryDays > 1 ? 's' : ''}</strong>.
                      </p>
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => run('accept', () => marketApi.accept(order.id))}
                        className="w-full min-h-14 rounded-2xl bg-emerald-700 text-white text-lg font-extrabold inline-flex items-center justify-center gap-2"
                      >
                        {busy === 'accept' ? <Loader2 className="w-5 h-5 animate-spin" /> : <ThumbsUp className="w-6 h-6" />} Accept order
                      </button>
                      <button
                        type="button"
                        onClick={() => setModal('decline')}
                        className="w-full min-h-12 rounded-2xl border-2 border-brand-border text-brand-ink font-bold inline-flex items-center justify-center gap-2"
                      >
                        <ThumbsDown className="w-5 h-5" /> I can’t take this
                      </button>
                    </>
                  )}
                  {isFreelancer && ['ACCEPTED', 'REVISION_REQUESTED'].includes(order.status) && (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => run('start', () => marketApi.start(order.id))}
                      className="w-full min-h-12 rounded-2xl bg-brand-primary text-white font-extrabold inline-flex items-center justify-center gap-2"
                    >
                      <Hammer className="w-5 h-5" /> Start work
                    </button>
                  )}
                  {isFreelancer && ['ACCEPTED', 'IN_PROGRESS', 'REVISION_REQUESTED'].includes(order.status) && (
                    <button
                      type="button"
                      onClick={() => setModal('deliver')}
                      className="w-full min-h-14 rounded-2xl bg-emerald-700 text-white text-lg font-extrabold inline-flex items-center justify-center gap-2"
                    >
                      <Package className="w-6 h-6" /> Deliver work
                    </button>
                  )}

                  {/* Shared */}
                  {!closed && viewer !== 'ADMIN' && !order.issue?.open && (
                    <button
                      type="button"
                      onClick={() => setModal('issue')}
                      className="w-full min-h-11 rounded-xl text-sm font-bold text-amber-800 inline-flex items-center justify-center gap-2 hover:bg-amber-50"
                    >
                      <Flag className="w-4 h-4" /> Report a problem to DDS
                    </button>
                  )}
                  {order.issue?.open && (
                    <p className="text-sm bg-amber-50 border border-amber-200 rounded-xl p-3 text-amber-900">
                      <strong>Problem reported.</strong> The DDS team will call you. “{order.issue.text}”
                    </p>
                  )}
                  {isCustomer && ['PLACED', 'ASSIGNED', 'ACCEPTED'].includes(order.status) && (
                    <button
                      type="button"
                      onClick={() => setModal('cancel')}
                      className="w-full min-h-11 rounded-xl text-sm font-bold text-red-700 inline-flex items-center justify-center gap-2 hover:bg-red-50"
                    >
                      <XCircle className="w-4 h-4" /> Cancel order
                    </button>
                  )}
                  {viewer === 'ADMIN' && (
                    <Link
                      to={`/admin/dashboard?tab=orders&order=${order.id}`}
                      className="w-full min-h-11 rounded-xl border border-brand-border text-sm font-bold text-brand-ink inline-flex items-center justify-center"
                    >
                      Manage in admin portal
                    </Link>
                  )}
                  <p className="text-xs text-brand-muted flex gap-1.5 pt-1">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    Keep all talk and files on DDS. Phone numbers in chat are hidden to protect both of you.
                  </p>
                </section>
              </div>

              {/* RIGHT: details */}
              <div className="space-y-5 min-w-0">
                {/* Who is working on it */}
                {isCustomer || viewer === 'ADMIN' ? (
                  <section aria-labelledby="fl-heading" className="bg-white rounded-2xl border border-brand-border p-5">
                    <h2 id="fl-heading" className="text-base font-extrabold text-brand-ink mb-3">
                      Your freelancer
                    </h2>
                    {order.freelancer ? (
                      <div className="flex items-start gap-4">
                        <div className="w-14 h-14 rounded-full bg-brand-lavender text-brand-deep flex items-center justify-center text-xl font-extrabold shrink-0">
                          {order.freelancer.name.charAt(0)}
                        </div>
                        <div className="space-y-1.5 min-w-0">
                          <p className="text-lg font-extrabold text-brand-ink flex items-center gap-2 flex-wrap">
                            {order.freelancer.name}
                            {order.freelancer.isVerified && (
                              <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                <BadgeCheck className="w-3.5 h-3.5" /> Verified by DDS
                              </span>
                            )}
                          </p>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-brand-muted">
                            <span className="inline-flex items-center gap-1">
                              <Stars value={order.freelancer.averageRating} />
                              {order.freelancer.averageRating !== null
                                ? `${order.freelancer.averageRating} (${order.freelancer.reviewCount})`
                                : 'New on DDS'}
                            </span>
                            <span>{order.freelancer.completedOrders} orders done</span>
                            {order.freelancer.onTimeRate !== null && <span>{order.freelancer.onTimeRate}% on time</span>}
                            {order.freelancer.city && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5" /> {order.freelancer.city}
                              </span>
                            )}
                          </div>
                          {order.freelancer.languages.length > 0 && (
                            <p className="text-xs text-brand-muted">Speaks {order.freelancer.languages.join(', ')}</p>
                          )}
                          {viewer === 'ADMIN' && order.freelancerPhone && (
                            <a href={`tel:${order.freelancerPhone}`} className="text-sm font-bold text-brand-primary underline">
                              Call {order.freelancerPhone}
                            </a>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-brand-muted">
                        {order.status === 'CANCELLED'
                          ? 'No freelancer.'
                          : order.teamContact && order.teamContact.status !== 'CONFIRMED'
                          ? 'A verified freelancer is matched after the DDS team call.'
                          : 'Matching a verified freelancer for you…'}
                      </p>
                    )}
                  </section>
                ) : (
                  <section aria-labelledby="cust-heading" className="bg-white rounded-2xl border border-brand-border p-5">
                    <h2 id="cust-heading" className="text-base font-extrabold text-brand-ink mb-1">
                      Customer
                    </h2>
                    <p className="text-sm text-brand-ink">
                      {order.customerCard.name}
                      {order.customerCard.city ? ` · ${order.customerCard.city}` : ''}
                    </p>
                    <p className="text-xs text-brand-muted mt-1">
                      {order.promisedBy ? `Delivery due ${formatDay(order.promisedBy)} · ` : ''}{order.revisionsAllowed} free changes ({order.revisionsUsed} used)
                    </p>
                  </section>
                )}

                {/* What was asked */}
                <section aria-labelledby="need-heading" className="bg-white rounded-2xl border border-brand-border p-5 space-y-3">
                  <h2 id="need-heading" className="text-base font-extrabold text-brand-ink">
                    What was asked
                  </h2>
                  {order.packageTitle && (
                    <p className="text-sm">
                      <span className="font-bold">Package:</span> {order.packageTitle}
                    </p>
                  )}
                  {order.contact?.businessName && (
                    <p className="text-sm">
                      <span className="font-bold">Business:</span> {order.contact.businessName}
                      {order.contact.businessType ? ` (${order.contact.businessType})` : ''}
                      {order.contact.city ? ` · ${order.contact.city}` : ''}
                    </p>
                  )}
                  {order.answerLines.length > 0 && (
                    <ul className="space-y-1 text-sm">
                      {order.answerLines.map((l) => (
                        <li key={l} className="flex gap-2">
                          <CheckCircle2 className="w-4 h-4 text-brand-primary mt-0.5 shrink-0" /> {l}
                        </li>
                      ))}
                    </ul>
                  )}
                  {order.description && <p className="text-sm text-brand-ink whitespace-pre-wrap">{order.description}</p>}
                  {order.voiceTranscript && (
                    <details className="text-sm">
                      <summary className="cursor-pointer font-bold text-brand-primary min-h-11 flex items-center">
                        What the customer said ({order.language || 'voice'})
                      </summary>
                      <p className="mt-1 text-brand-muted whitespace-pre-wrap">{order.voiceTranscript}</p>
                    </details>
                  )}
                  {order.voiceNote && (
                    <div className="rounded-xl bg-brand-surface border border-brand-border p-3 space-y-1.5">
                      <p className="text-sm font-bold text-brand-ink">Customer’s voice note</p>
                      <audio controls preload="none" src={order.voiceNote.url} className="w-full" aria-label="Customer voice note" />
                    </div>
                  )}
                  <FileList files={order.attachments} />
                </section>

                {/* Deliveries */}
                {order.deliveries.length > 0 && (
                  <section aria-labelledby="dlv-heading" className="bg-white rounded-2xl border-2 border-emerald-200 p-5 space-y-4">
                    <h2 id="dlv-heading" className="text-base font-extrabold text-brand-ink flex items-center gap-2">
                      <Package className="w-5 h-5 text-emerald-700" /> Delivered work
                    </h2>
                    {[...order.deliveries].reverse().map((d) => (
                      <div key={d.id} className="space-y-2 border-b border-brand-lavender last:border-0 pb-4 last:pb-0">
                        <p className="text-xs font-bold text-brand-muted">
                          Delivery {d.version} · {formatDateTime(d.at)}
                        </p>
                        {d.message && <p className="text-sm whitespace-pre-wrap">{d.message}</p>}
                        {d.links.map((l) => (
                          <a key={l} href={l} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-sm font-bold text-brand-primary underline break-all">
                            <ExternalLink className="w-4 h-4 shrink-0" /> {l}
                          </a>
                        ))}
                        <FileList files={d.files} />
                      </div>
                    ))}
                  </section>
                )}

                {/* Chat */}
                <section aria-labelledby="chat-heading" className="bg-white rounded-2xl border border-brand-border p-5 space-y-3">
                  <h2 id="chat-heading" className="text-base font-extrabold text-brand-ink flex items-center gap-2">
                    <MessageSquare className="w-5 h-5" /> Messages
                  </h2>
                  <div className="space-y-2 max-h-96 overflow-y-auto" tabIndex={0} aria-label="Order messages">
                    {order.messages.length === 0 && <p className="text-sm text-brand-muted">No messages yet.</p>}
                    {order.messages.map((m) => {
                      const mine = m.senderId === user?.id;
                      return (
                        <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${
                              mine ? 'bg-brand-primary text-white' : m.senderRole === 'ADMIN' ? 'bg-amber-50 border border-amber-200' : 'bg-brand-surface'
                            }`}
                          >
                            <p className={`text-[11px] font-bold ${mine ? 'text-white/80' : 'text-brand-muted'}`}>
                              {mine ? 'You' : m.senderName} · {formatDateTime(m.at)}
                            </p>
                            {m.text && <p className="whitespace-pre-wrap">{m.text}</p>}
                            {m.files.map((f) => (
                              <a key={f.id} href={f.url} target="_blank" rel="noreferrer" className="block underline font-semibold truncate">
                                {f.name}
                              </a>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                    <div ref={chatEndRef} />
                  </div>
                  {order.status !== 'CANCELLED' && (
                    <div className="space-y-2">
                      {chatFiles.length > 0 && (
                        <p className="text-xs text-brand-muted">Attached: {chatFiles.map((f) => f.name).join(', ')}</p>
                      )}
                      <div className="flex items-end gap-2">
                        <label className="min-w-11 min-h-11 inline-flex items-center justify-center rounded-xl border border-brand-border cursor-pointer" aria-label="Attach a file">
                          <Paperclip className="w-5 h-5" />
                          <input type="file" className="sr-only" onChange={(e) => upload(e.target.files, setChatFiles)} />
                        </label>
                        <label htmlFor="chat-input" className="sr-only">
                          Message
                        </label>
                        <textarea
                          id="chat-input"
                          rows={1}
                          value={chatText}
                          onChange={(e) => setChatText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              sendChat();
                            }
                          }}
                          placeholder="Write a message…"
                          className="flex-1 min-h-11 rounded-xl border border-brand-border px-3 py-2.5 text-sm focus:border-brand-primary focus:outline-none resize-none"
                        />
                        <button
                          type="button"
                          onClick={sendChat}
                          disabled={busy === 'chat' || (!chatText.trim() && !chatFiles.length)}
                          aria-label="Send message"
                          className="min-w-11 min-h-11 inline-flex items-center justify-center rounded-xl bg-brand-primary text-white disabled:opacity-50"
                        >
                          {busy === 'chat' ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                        </button>
                      </div>
                    </div>
                  )}
                </section>

                {/* Activity log */}
                <section aria-labelledby="log-heading" className="bg-white rounded-2xl border border-brand-border p-5 space-y-3">
                  <h2 id="log-heading" className="text-base font-extrabold text-brand-ink flex items-center gap-2">
                    <Clock className="w-5 h-5" /> Full history
                  </h2>
                  <ol className="space-y-2">
                    {[...order.events].reverse().map((e) => (
                      <li key={e.id} className="text-sm border-l-2 border-brand-border pl-3">
                        <p className="font-bold text-brand-ink">{e.title}</p>
                        {e.detail && <p className="text-brand-muted whitespace-pre-wrap">{e.detail}</p>}
                        <p className="text-xs text-brand-subtle">
                          {formatDateTime(e.at)}
                          {e.byName ? ` · ${e.byName}` : e.byRole === 'SYSTEM' ? ' · DDS' : ''}
                        </p>
                      </li>
                    ))}
                  </ol>
                </section>
              </div>
            </div>

            {/* Modals */}
            <Modal
              isOpen={modal === 'revision' || modal === 'issue' || modal === 'cancel' || modal === 'decline'}
              onClose={() => setModal(null)}
              title={
                modal === 'revision'
                  ? 'What should change?'
                  : modal === 'issue'
                  ? 'Tell DDS what went wrong'
                  : modal === 'cancel'
                  ? 'Cancel this order?'
                  : 'Why can’t you take it?'
              }
            >
              <div className="space-y-3">
                <label htmlFor="modal-text" className="text-sm font-bold text-brand-ink">
                  {modal === 'cancel' || modal === 'decline' ? 'Reason (optional)' : 'Your message'}
                </label>
                <textarea
                  id="modal-text"
                  rows={4}
                  value={modalText}
                  onChange={(e) => setModalText(e.target.value)}
                  className="w-full rounded-xl border border-brand-border p-3 text-base focus:border-brand-primary focus:outline-none"
                />
                <button
                  type="button"
                  disabled={busy !== null || ((modal === 'revision' || modal === 'issue') && !modalText.trim())}
                  onClick={() => {
                    if (modal === 'revision') run('revision', () => marketApi.revision(order.id, modalText));
                    if (modal === 'issue') run('issue', () => marketApi.reportIssue(order.id, modalText));
                    if (modal === 'cancel') run('cancel', () => marketApi.cancel(order.id, modalText));
                    if (modal === 'decline') run('decline', () => marketApi.decline(order.id, modalText));
                  }}
                  className={`w-full min-h-12 rounded-2xl text-white font-extrabold disabled:opacity-50 ${
                    modal === 'cancel' ? 'bg-red-600' : 'bg-brand-primary'
                  }`}
                >
                  {modal === 'revision' ? 'Send changes' : modal === 'issue' ? 'Send to DDS' : modal === 'cancel' ? 'Yes, cancel order' : 'Decline order'}
                </button>
              </div>
            </Modal>

            <Modal isOpen={modal === 'deliver'} onClose={() => setModal(null)} title="Deliver your work" maxWidth="lg">
              <div className="space-y-4">
                <div className="space-y-2">
                  <span className="text-sm font-bold text-brand-ink block">Work files</span>
                  <label className="min-h-12 inline-flex items-center gap-2 px-4 rounded-2xl border-2 border-dashed border-brand-border text-sm font-bold cursor-pointer hover:border-brand-primary">
                    {busy === 'upload' ? <Loader2 className="w-5 h-5 animate-spin" /> : <Paperclip className="w-5 h-5" />} Add files
                    <input type="file" multiple className="sr-only" onChange={(e) => upload(e.target.files, setDeliverFiles)} />
                  </label>
                  {deliverFiles.length > 0 && <p className="text-xs text-brand-muted">{deliverFiles.map((f) => f.name).join(', ')}</p>}
                </div>
                <div className="space-y-2">
                  <label htmlFor="deliver-links" className="text-sm font-bold text-brand-ink flex items-center gap-1">
                    <Link2 className="w-4 h-4" /> Links (Google Drive, YouTube…) — one per line
                  </label>
                  <textarea
                    id="deliver-links"
                    rows={2}
                    value={deliverLinks}
                    onChange={(e) => setDeliverLinks(e.target.value)}
                    placeholder="https://"
                    className="w-full rounded-xl border border-brand-border p-3 text-sm focus:border-brand-primary focus:outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="deliver-msg" className="text-sm font-bold text-brand-ink">
                    Message to the customer
                  </label>
                  <textarea
                    id="deliver-msg"
                    rows={3}
                    value={modalText}
                    onChange={(e) => setModalText(e.target.value)}
                    className="w-full rounded-xl border border-brand-border p-3 text-sm focus:border-brand-primary focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  disabled={busy !== null || (!deliverFiles.length && !deliverLinks.trim())}
                  onClick={async () => {
                    await run('deliver', () =>
                      marketApi.deliver(order.id, {
                        message: modalText,
                        fileIds: deliverFiles.map((f) => f.id),
                        links: deliverLinks.split(/\s+/).filter(Boolean),
                      })
                    );
                    setDeliverFiles([]);
                    setDeliverLinks('');
                  }}
                  className="w-full min-h-12 rounded-2xl bg-emerald-700 text-white font-extrabold disabled:opacity-50"
                >
                  Send delivery
                </button>
              </div>
            </Modal>
          </>
        )}
      </div>
    </DashboardLayout>
  );
};
