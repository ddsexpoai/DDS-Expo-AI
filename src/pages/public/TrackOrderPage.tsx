import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Copy, PartyPopper, PhoneCall, RefreshCw } from 'lucide-react';
import { CATEGORY_LOOK, TrackedOrder, formatDateTime, marketApi } from '../../services/marketApi';
import { OrderHeadline, OrderTracker } from '../../components/market/OrderTracker';
import { ServiceIcon } from '../../components/market/ServiceIcon';
import { Skeleton } from '../../components/common/Skeleton';

/**
 * Order tracking for customers who ordered without an account.
 * The link (with its private key) is shown after ordering and remembered on the phone.
 */
export const TrackOrderPage: React.FC = () => {
  const { number = '' } = useParams();
  const [params] = useSearchParams();
  const key = params.get('key') || '';
  const location = useLocation();
  const justPlaced = Boolean((location.state as { justPlaced?: boolean } | null)?.justPlaced);
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const load = () => {
    setLoading(true);
    marketApi
      .track(number, key)
      .then((o) => {
        setOrder(o);
        setError(null);
      })
      .catch((e) => setError((e as Error).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    const t = window.setInterval(load, 60000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [number, key]);

  const link = typeof window !== 'undefined' ? window.location.href : '';

  if (loading && !order) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10 space-y-4">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-brand-ink">Order not found</h1>
        <p className="text-brand-muted">{error || 'Please check the link.'}</p>
        <Link to="/contact" className="font-bold text-brand-primary underline">
          Contact the DDS team
        </Link>
      </div>
    );
  }

  const look = CATEGORY_LOOK[order.category];

  return (
    <div className="bg-brand-surface min-h-[80vh]">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-5">
        {justPlaced && (
          <div className="rounded-2xl bg-emerald-700 text-white p-5 flex items-start gap-3" role="status">
            <PartyPopper className="w-8 h-8 shrink-0" />
            <div className="space-y-1">
              <p className="text-lg font-extrabold">Order placed! Number {order.orderNumber}</p>
              <p className="text-sm text-white/90">
                The DDS team will call you soon to go over the details and the price. Nothing to pay now. Keep this page — it shows every
                step of your order.
              </p>
            </div>
          </div>
        )}

        <header className="flex items-start gap-4">
          <span className="w-14 h-14 rounded-2xl text-white flex items-center justify-center shrink-0" style={{ backgroundColor: look?.color }}>
            <ServiceIcon name={look?.icon} className="w-7 h-7" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-brand-muted uppercase tracking-wider">
              {order.orderNumber} · {order.categoryTitle}
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold text-brand-ink">{order.title}</h1>
            <p className="text-sm text-brand-muted">
              {order.contact?.businessName ? `${order.contact.businessName} · ` : ''}Placed {formatDateTime(order.createdAt)}
            </p>
          </div>
        </header>

        <OrderHeadline order={order} audience="CUSTOMER" />

        <section aria-labelledby="track-heading" className="bg-white rounded-2xl border border-brand-border p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 id="track-heading" className="text-base font-extrabold text-brand-ink">
              Track your order
            </h2>
            <button type="button" onClick={load} className="min-h-11 inline-flex items-center gap-1 text-sm font-bold text-brand-primary">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
          <OrderTracker order={order} />
        </section>

        <section aria-labelledby="asked-heading" className="bg-white rounded-2xl border border-brand-border p-5 space-y-2">
          <h2 id="asked-heading" className="text-base font-extrabold text-brand-ink">
            What you asked for
          </h2>
          {order.packageTitle && (
            <p className="text-sm">
              <span className="font-bold">Package:</span> {order.packageTitle}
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
        </section>

        <section className="bg-white rounded-2xl border border-brand-border p-5 space-y-3">
          <p className="text-sm text-brand-ink flex gap-2">
            <PhoneCall className="w-5 h-5 text-brand-primary shrink-0" />
            Keep this link to check your order any time. It is also saved on this phone.
          </p>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard
                ?.writeText(link)
                .then(() => setCopied(true))
                .catch(() => undefined);
            }}
            className="min-h-11 inline-flex items-center gap-2 px-4 rounded-full border-2 border-brand-border text-sm font-bold text-brand-ink"
          >
            <Copy className="w-4 h-4" /> {copied ? 'Link copied' : 'Copy this link'}
          </button>
          <p className="text-xs text-brand-muted">
            Want to see all your orders in one place and chat with your freelancer?{' '}
            <Link to="/customer/register" className="font-bold text-brand-primary underline">
              Create a free account
            </Link>
            .
          </p>
        </section>
      </div>
    </div>
  );
};
