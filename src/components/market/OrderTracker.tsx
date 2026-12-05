import React, { useEffect, useState } from 'react';
import { Check, ClipboardCheck, UserCheck, Handshake, Hammer, PackageCheck, PartyPopper, XCircle, Clock, PhoneCall } from 'lucide-react';
import { OrderStatus, OrderEvent, TeamContactStatus, formatDay, formatDateTime, isRecurring } from '../../services/marketApi';

/** The fields the tracker needs — works for signed-in orders and for the guest tracking page. */
export interface TrackableOrder {
  status: OrderStatus;
  events: OrderEvent[];
  teamContact?: { status: TeamContactStatus; at?: string };
  promisedBy?: string;
  acceptBy?: string;
  deliveredAt?: string;
  acknowledgedAt?: string;
  autoCompleted?: boolean;
  freelancerName?: string;
  freelancer?: { name: string } | null;
  revisionsUsed: number;
  revisionsAllowed: number;
  needsAdminAttention?: boolean;
  cancelledReason?: string;
  frequency?: string;
  viewerRole?: string;
}

const AFTER_PLACED: OrderStatus[] = ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'REVISION_REQUESTED', 'DELIVERED', 'COMPLETED'];

const STEPS: Array<{ key: string; label: string; icon: React.ComponentType<{ className?: string }>; reached: OrderStatus[] }> = [
  { key: 'placed', label: 'Order placed', icon: ClipboardCheck, reached: ['PLACED', ...AFTER_PLACED] },
  { key: 'call', label: 'DDS team call', icon: PhoneCall, reached: AFTER_PLACED },
  { key: 'assigned', label: 'Freelancer found', icon: UserCheck, reached: ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'REVISION_REQUESTED', 'DELIVERED', 'COMPLETED'] },
  { key: 'accepted', label: 'Accepted', icon: Handshake, reached: ['ACCEPTED', 'IN_PROGRESS', 'REVISION_REQUESTED', 'DELIVERED', 'COMPLETED'] },
  { key: 'working', label: 'Work in progress', icon: Hammer, reached: ['IN_PROGRESS', 'REVISION_REQUESTED', 'DELIVERED', 'COMPLETED'] },
  { key: 'delivered', label: 'Delivered', icon: PackageCheck, reached: ['DELIVERED', 'COMPLETED'] },
  { key: 'received', label: 'Received by you', icon: PartyPopper, reached: ['COMPLETED'] },
];

const STEP_STATUS: Record<string, OrderStatus[]> = {
  placed: ['PLACED'],
  call: [],
  assigned: ['ASSIGNED'],
  accepted: ['ACCEPTED'],
  working: ['IN_PROGRESS', 'REVISION_REQUESTED'],
  delivered: ['DELIVERED'],
  received: ['COMPLETED'],
};

function confirmed(order: TrackableOrder): boolean {
  return !order.teamContact || order.teamContact.status === 'CONFIRMED';
}

/** Index of the current step (the call step is passed once the DDS team confirms the order). */
function currentStep(order: TrackableOrder): number {
  if (order.status === 'PLACED') return confirmed(order) ? 2 : 0;
  return STEPS.reduce((acc, s, i) => (s.reached.includes(order.status) ? i : acc), 0);
}

function stepTime(order: TrackableOrder, stepKey: string): string | undefined {
  if (stepKey === 'call') return order.teamContact?.status === 'CONFIRMED' ? order.teamContact.at : undefined;
  // Latest time this step's status was reached.
  const statuses = STEP_STATUS[stepKey];
  const ev = [...order.events].reverse().find((e) => e.type === 'STATUS' && e.status && statuses.includes(e.status));
  return ev?.at;
}

function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function timeLeft(iso: string | undefined, now: number): string {
  if (!iso) return '';
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return 'any moment';
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m` : `${m} min`;
}

/** The headline people look for first, like a delivery app: what is happening and when it arrives. */
export const OrderHeadline: React.FC<{ order: TrackableOrder; audience: 'CUSTOMER' | 'FREELANCER' | 'ADMIN' }> = ({ order, audience }) => {
  const now = useNow();
  const recurring = isRecurring(order.frequency);
  const freelancerName = order.freelancerName || order.freelancer?.name;
  let title = '';
  let sub = '';
  let tone = 'bg-brand-lavender border-brand-border text-brand-deep';

  switch (order.status) {
    case 'PLACED': {
      const call = order.teamContact?.status;
      if (call === 'WAITING') {
        title = audience === 'ADMIN' ? 'New order — call the customer' : 'Order received! The DDS team will call you';
        sub =
          audience === 'ADMIN'
            ? 'Talk about the details and the price, then mark the call as “Confirmed” to start the work.'
            : 'We will call you soon (usually within one working day) to go over the details and the price. Nothing to pay now.';
      } else if (call === 'CONTACTED') {
        title = audience === 'ADMIN' ? 'Spoke with the customer — waiting for confirmation' : 'Thank you for talking with us';
        sub = audience === 'ADMIN' ? 'Mark “Confirmed” when the customer agrees, to start the work.' : 'Work starts as soon as you confirm with the DDS team.';
      } else if (call === 'NOT_REACHABLE') {
        title = audience === 'ADMIN' ? 'Customer not reachable — try again' : 'We tried to call you';
        sub = audience === 'ADMIN' ? 'Try again or send a WhatsApp message.' : 'We will try again. Please keep your phone close.';
        tone = 'bg-amber-50 border-amber-200 text-amber-900';
      } else {
        title = order.needsAdminAttention ? 'DDS team is choosing your freelancer' : 'Finding the best verified freelancer';
        sub = order.needsAdminAttention ? 'We will call you if we need anything.' : 'This usually takes a few minutes.';
      }
      break;
    }
    case 'ASSIGNED':
      title =
        audience === 'FREELANCER'
          ? `New request — accept within ${timeLeft(order.acceptBy, now)}`
          : `${freelancerName || 'A freelancer'} has been matched`;
      sub =
        audience === 'FREELANCER'
          ? 'If you do not accept in time, the order goes to the next freelancer.'
          : `Waiting for them to accept (${timeLeft(order.acceptBy, now)} left).`;
      break;
    case 'ACCEPTED':
    case 'IN_PROGRESS':
      title = order.promisedBy ? `${recurring ? 'First delivery' : 'Arriving'} by ${formatDay(order.promisedBy)}` : 'Work has started';
      sub = order.status === 'ACCEPTED' ? `${freelancerName} accepted your order.` : `${freelancerName} is working on it.`;
      tone = 'bg-sky-50 border-sky-200 text-sky-900';
      break;
    case 'REVISION_REQUESTED':
      title = 'Changes are being made';
      sub = `Change ${order.revisionsUsed} of ${order.revisionsAllowed}. Expected by ${formatDay(order.promisedBy)}.`;
      tone = 'bg-amber-50 border-amber-200 text-amber-900';
      break;
    case 'DELIVERED':
      title = audience === 'CUSTOMER' ? 'Delivered! Please check and confirm' : 'Delivered — waiting for the customer';
      sub = `Delivered ${formatDateTime(order.deliveredAt)}. ${
        audience === 'CUSTOMER' ? 'Tap “I received it” if everything is OK.' : 'It completes automatically after 3 days.'
      }`;
      tone = 'bg-emerald-50 border-emerald-200 text-emerald-900';
      break;
    case 'COMPLETED':
      title = 'Completed';
      sub = order.autoCompleted
        ? `Marked as received automatically on ${formatDay(order.acknowledgedAt)}.`
        : `Received on ${formatDay(order.acknowledgedAt)}.`;
      tone = 'bg-emerald-50 border-emerald-200 text-emerald-900';
      break;
    case 'CANCELLED':
      title = 'Order cancelled';
      sub = order.cancelledReason || '';
      tone = 'bg-red-50 border-red-200 text-red-900';
      break;
  }

  return (
    <div className={`rounded-2xl border p-4 sm:p-5 ${tone}`} aria-live="polite">
      <p className="text-lg sm:text-xl font-extrabold leading-tight">{title}</p>
      {sub && <p className="text-sm mt-1 opacity-90">{sub}</p>}
    </div>
  );
};

/** Step-by-step tracker with the time each step happened. */
export const OrderTracker: React.FC<{ order: TrackableOrder; compact?: boolean }> = ({ order, compact }) => {
  const receivedLabel = order.viewerRole === 'CUSTOMER' || order.viewerRole === 'GUEST' ? 'Received by you' : 'Received by customer';
  if (order.status === 'CANCELLED') {
    return (
      <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
        <XCircle className="w-5 h-5" /> Cancelled {order.cancelledReason ? `— ${order.cancelledReason}` : ''}
      </div>
    );
  }
  const currentIndex = currentStep(order);

  if (compact) {
    return (
      <div className="w-full" aria-label={`Order progress: step ${currentIndex + 1} of ${STEPS.length}`}>
        <div className="flex items-center gap-1">
          {STEPS.map((s, i) => (
            <div
              key={s.key}
              className={`h-2 flex-1 rounded-full ${i < currentIndex ? 'bg-emerald-500' : i === currentIndex ? (order.status === 'COMPLETED' ? 'bg-emerald-500' : 'bg-brand-primary') : 'bg-brand-border'}`}
            />
          ))}
        </div>
        <p className="mt-1.5 text-xs font-bold text-brand-muted">
          {STEPS[currentIndex].key === 'received'
            ? receivedLabel
            : currentIndex === 0 && order.status === 'PLACED'
            ? 'Waiting for the DDS team call'
            : currentIndex === 2 && order.status === 'PLACED'
            ? 'Finding a verified freelancer'
            : STEPS[currentIndex].label}
        </p>
      </div>
    );
  }

  return (
    <ol className="relative space-y-0" aria-label="Order progress">
      {STEPS.map((s, i) => {
        const done = i < currentIndex || (i === currentIndex && order.status === 'COMPLETED');
        const current = i === currentIndex && order.status !== 'COMPLETED';
        const at = i <= currentIndex ? stepTime(order, s.key) : undefined;
        const Icon = s.icon;
        const upcomingHint =
          s.key === 'delivered' && !done && !current && order.promisedBy
            ? `Expected by ${formatDay(order.promisedBy)}`
            : undefined;
        return (
          <li key={s.key} className="flex gap-3 pb-5 last:pb-0 relative">
            {i < STEPS.length - 1 && (
              <span
                aria-hidden="true"
                className={`absolute left-[19px] top-10 bottom-0 w-0.5 ${i < currentIndex ? 'bg-emerald-500' : 'bg-brand-border'}`}
              />
            )}
            <span
              className={`relative z-10 w-10 h-10 rounded-full flex items-center justify-center shrink-0 border-2 ${
                done
                  ? 'bg-emerald-500 border-emerald-500 text-white'
                  : current
                  ? 'bg-brand-primary border-brand-primary text-white dds-pulse-ring'
                  : 'bg-white border-brand-border text-brand-subtle'
              }`}
            >
              {done ? <Check className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
            </span>
            <div className="pt-1.5 min-w-0">
              <p className={`text-sm font-bold ${done || current ? 'text-brand-ink' : 'text-brand-subtle'}`}>
                {s.key === 'working' && order.status === 'REVISION_REQUESTED'
                  ? 'Making the changes'
                  : s.key === 'assigned' && current && order.status === 'PLACED'
                  ? 'Finding a verified freelancer'
                  : s.key === 'call' && current && order.teamContact?.status === 'NOT_REACHABLE'
                  ? 'DDS team call — we could not reach you yet'
                  : s.key === 'call' && current && order.teamContact?.status === 'CONTACTED'
                  ? 'DDS team call — waiting for your confirmation'
                  : s.key === 'received'
                  ? receivedLabel
                  : s.label}
                {current && <span className="sr-only"> (current step)</span>}
              </p>
              {at && <p className="text-xs text-brand-muted">{formatDateTime(at)}</p>}
              {!at && upcomingHint && (
                <p className="text-xs text-brand-muted inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {upcomingHint}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
};
