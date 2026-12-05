import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, ShieldAlert, Clock, ArrowRight, Star, PackageCheck, Timer, Briefcase, PauseCircle, PlayCircle } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { Kyc, Order, formatDateTime, marketApi } from '../../services/marketApi';
import { OrderCard } from '../../components/market/OrderCard';
import { Skeleton } from '../../components/common/Skeleton';

const TOKEN_KEY = 'ddsexpo_token';

export const VerificationBanner: React.FC<{ kyc: Kyc | null }> = ({ kyc }) => {
  if (!kyc) return null;
  const s = kyc.status;
  if (s === 'APPROVED') {
    return (
      <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-3">
        <BadgeCheck className="w-7 h-7 text-emerald-700 shrink-0" />
        <div>
          <p className="font-extrabold text-emerald-900">You are verified by DDS</p>
          <p className="text-sm text-emerald-900/80">Orders for your services come to you automatically.</p>
        </div>
      </div>
    );
  }
  const tone =
    s === 'REJECTED' ? 'bg-red-50 border-red-200 text-red-900' : s === 'NOT_SUBMITTED' || s === 'CHANGES_REQUESTED' ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-brand-lavender border-brand-border text-brand-deep';
  const title =
    s === 'NOT_SUBMITTED'
      ? 'Get verified to start receiving orders'
      : s === 'SUBMITTED'
      ? 'Your documents are with the DDS team'
      : s === 'INTERVIEW_SCHEDULED'
      ? 'Interview scheduled'
      : s === 'CHANGES_REQUESTED'
      ? 'Please update your documents'
      : 'Verification not approved';
  const body =
    kyc.messageToFreelancer ||
    (s === 'NOT_SUBMITTED'
      ? 'Upload your Aadhaar and a photo. The DDS team checks every freelancer before they get orders.'
      : s === 'SUBMITTED'
      ? 'We will check your details and may call you for a short interview.'
      : '');
  return (
    <div className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center gap-3 ${tone}`}>
      <ShieldAlert className="w-7 h-7 shrink-0" />
      <div className="flex-1">
        <p className="font-extrabold">{title}</p>
        {body && <p className="text-sm opacity-90">{body}</p>}
        {kyc.interview && s === 'INTERVIEW_SCHEDULED' && (
          <p className="text-sm font-bold mt-1">{formatDateTime(kyc.interview.at)}</p>
        )}
      </div>
      {(s === 'NOT_SUBMITTED' || s === 'CHANGES_REQUESTED') && (
        <Link to="/freelancer/verification" className="min-h-11 px-5 rounded-xl bg-brand-primary text-white font-bold inline-flex items-center justify-center gap-2">
          {s === 'NOT_SUBMITTED' ? 'Start verification' : 'Update documents'} <ArrowRight className="w-4 h-4" />
        </Link>
      )}
    </div>
  );
};

export const FreelancerHomePage: React.FC = () => {
  const { user, profile, refreshSession } = useAuth();
  const { socket } = useSocket();
  const [orders, setOrders] = useState<Order[]>([]);
  const [kyc, setKyc] = useState<Kyc | null>(null);
  const [loading, setLoading] = useState(true);
  const [paused, setPaused] = useState<boolean>((profile as { availability?: string } | null)?.availability === 'Busy');
  const [savingPause, setSavingPause] = useState(false);

  const load = () =>
    Promise.all([marketApi.myOrders().then(setOrders), marketApi.myKyc().then(setKyc)])
      .catch(() => undefined)
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
    const t = window.setInterval(load, 30000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    setPaused((profile as { availability?: string } | null)?.availability === 'Busy');
  }, [profile]);

  useEffect(() => {
    if (!socket) return;
    const h = () => load();
    socket.on('order:updated', h);
    return () => {
      socket.off('order:updated', h);
    };
  }, [socket]);

  const togglePause = async () => {
    setSavingPause(true);
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      const res = await fetch('/api/freelancers/me', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ availability: paused ? 'Available Now' : 'Busy' }),
      });
      if (res.ok) {
        setPaused(!paused);
        await refreshSession?.();
      }
    } finally {
      setSavingPause(false);
    }
  };

  const requests = orders.filter((o) => o.status === 'ASSIGNED');
  const active = orders.filter((o) => ['ACCEPTED', 'IN_PROGRESS', 'REVISION_REQUESTED', 'DELIVERED'].includes(o.status));
  const completed = orders.filter((o) => o.status === 'COMPLETED');
  const rated = completed.filter((o) => o.rating);
  const avg = rated.length ? (rated.reduce((s, o) => s + (o.rating?.stars || 0), 0) / rated.length).toFixed(1) : null;
  const timed = completed.filter((o) => typeof o.deliveredOnTime === 'boolean');
  const onTime = timed.length ? Math.round((timed.filter((o) => o.deliveredOnTime).length / timed.length) * 100) : null;

  return (
    <DashboardLayout role="freelancer">
      <div className="max-w-5xl mx-auto space-y-6 pb-10">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-ink">Hello, {user?.firstName || 'there'}</h1>
            <p className="text-sm text-brand-muted">Accept new requests quickly — the fastest freelancers get more orders.</p>
          </div>
          {kyc?.status === 'APPROVED' && (
            <button
              type="button"
              onClick={togglePause}
              disabled={savingPause}
              aria-pressed={!paused}
              className={`min-h-12 px-5 rounded-2xl font-bold inline-flex items-center gap-2 border-2 ${
                paused ? 'bg-white border-amber-300 text-amber-900' : 'bg-emerald-700 border-emerald-700 text-white'
              }`}
            >
              {paused ? <PauseCircle className="w-5 h-5" /> : <PlayCircle className="w-5 h-5" />}
              {paused ? 'Paused — tap to take orders' : 'Taking new orders'}
            </button>
          )}
        </header>

        <VerificationBanner kyc={kyc} />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'New requests', value: requests.length, icon: Timer },
            { label: 'Active orders', value: active.length, icon: Briefcase },
            { label: 'Completed', value: completed.length, icon: PackageCheck },
            { label: 'Rating', value: avg ? `${avg} ★` : 'No ratings yet', icon: Star, sub: onTime !== null ? `${onTime}% on time` : undefined },
          ].map((c) => (
            <div key={c.label} className="bg-white rounded-2xl border border-brand-border p-4">
              <c.icon className="w-5 h-5 text-brand-primary" />
              <p className="text-2xl font-extrabold text-brand-ink mt-2 tabular-nums">{c.value}</p>
              <p className="text-xs font-semibold text-brand-muted">{c.label}</p>
              {c.sub && <p className="text-xs text-emerald-700 font-semibold">{c.sub}</p>}
            </div>
          ))}
        </div>

        {loading ? (
          <Skeleton className="h-32 w-full rounded-2xl" />
        ) : (
          <>
            {requests.length > 0 && (
              <section aria-labelledby="new-req" className="space-y-3">
                <h2 id="new-req" className="text-lg font-extrabold text-brand-primary flex items-center gap-2">
                  <Clock className="w-5 h-5" /> New requests
                </h2>
                {requests.map((o) => (
                  <OrderCard key={o.id} order={o} href={`/freelancer/orders/${o.id}`} audience="FREELANCER" />
                ))}
              </section>
            )}
            <section aria-labelledby="active-ord" className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 id="active-ord" className="text-lg font-extrabold text-brand-ink">
                  Working on ({active.length})
                </h2>
                <Link to="/freelancer/orders" className="text-sm font-bold text-brand-primary inline-flex items-center gap-1 min-h-11">
                  All orders <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              {active.length === 0 ? (
                <p className="bg-white rounded-2xl border border-dashed border-brand-border p-6 text-sm text-brand-muted text-center">
                  {kyc?.status === 'APPROVED' ? 'No active orders right now. New requests will appear above.' : 'Once you are verified, orders will appear here.'}
                </p>
              ) : (
                active.map((o) => <OrderCard key={o.id} order={o} href={`/freelancer/orders/${o.id}`} audience="FREELANCER" />)
              )}
            </section>
          </>
        )}
      </div>
    </DashboardLayout>
  );
};
