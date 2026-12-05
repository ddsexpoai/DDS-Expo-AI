import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Clock, AlertTriangle } from 'lucide-react';
import { CATEGORY_LOOK, Order, ORDER_STATUS_LABEL, TEAM_CONTACT_LABEL, formatDay } from '../../services/marketApi';
import { ServiceIcon } from './ServiceIcon';
import { OrderTracker, timeLeft } from './OrderTracker';

const STATUS_TONE: Record<string, string> = {
  PLACED: 'bg-brand-lavender text-brand-deep',
  ASSIGNED: 'bg-brand-lavender text-brand-deep',
  ACCEPTED: 'bg-sky-100 text-sky-900',
  IN_PROGRESS: 'bg-sky-100 text-sky-900',
  REVISION_REQUESTED: 'bg-amber-100 text-amber-900',
  DELIVERED: 'bg-emerald-100 text-emerald-900',
  COMPLETED: 'bg-emerald-100 text-emerald-900',
  CANCELLED: 'bg-red-100 text-red-800',
};

export const OrderStatusPill: React.FC<{ status: Order['status'] }> = ({ status }) => (
  <span className={`inline-flex items-center text-xs font-bold px-2.5 py-1 rounded-full ${STATUS_TONE[status]}`}>
    {ORDER_STATUS_LABEL[status]}
  </span>
);

export const OrderCard: React.FC<{ order: Order; href: string; audience: 'CUSTOMER' | 'FREELANCER' | 'ADMIN' }> = ({
  order,
  href,
  audience,
}) => {
  const look = CATEGORY_LOOK[order.category];
  const waitingForMe =
    (audience === 'CUSTOMER' && order.status === 'DELIVERED') ||
    (audience === 'FREELANCER' && ['ASSIGNED', 'REVISION_REQUESTED'].includes(order.status));
  return (
    <Link
      to={href}
      className={`block bg-white rounded-2xl border-2 p-4 sm:p-5 hover:border-brand-primary transition-colors ${
        waitingForMe ? 'border-brand-primary' : 'border-brand-border'
      }`}
    >
      <div className="flex items-start gap-3">
        <span className="w-12 h-12 rounded-xl text-white flex items-center justify-center shrink-0" style={{ backgroundColor: look?.color }}>
          <ServiceIcon name={look?.icon} className="w-6 h-6" />
        </span>
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <OrderStatusPill status={order.status} />
            <span className="text-xs text-brand-muted">{order.orderNumber}</span>
          </div>
          <p className="text-base font-extrabold text-brand-ink truncate">{order.title}</p>
          <p className="text-sm text-brand-muted">
            {audience === 'FREELANCER'
              ? `For ${order.contact?.businessName || order.customerCard.name}`
              : order.freelancerName
              ? `By ${order.freelancerName}`
              : order.teamContact && order.teamContact.status !== 'CONFIRMED'
              ? TEAM_CONTACT_LABEL[order.teamContact.status]
              : 'Finding a freelancer'}
          </p>
        </div>
        <ChevronRight className="w-5 h-5 text-brand-subtle shrink-0 mt-3" />
      </div>
      {order.status !== 'CANCELLED' && (
        <div className="mt-3">
          <OrderTracker order={order} compact />
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold">
        {['ACCEPTED', 'IN_PROGRESS', 'REVISION_REQUESTED'].includes(order.status) && order.promisedBy && (
          <span className="inline-flex items-center gap-1 text-sky-800">
            <Clock className="w-3.5 h-3.5" /> Due {formatDay(order.promisedBy)}
          </span>
        )}
        {audience === 'FREELANCER' && order.status === 'ASSIGNED' && (
          <span className="inline-flex items-center gap-1 text-brand-primary">
            <Clock className="w-3.5 h-3.5" /> Accept within {timeLeft(order.acceptBy, Date.now())}
          </span>
        )}
        {audience === 'CUSTOMER' && order.status === 'DELIVERED' && (
          <span className="text-emerald-800">Tap to check and confirm you received it</span>
        )}
        {order.issue?.open && (
          <span className="inline-flex items-center gap-1 text-amber-800">
            <AlertTriangle className="w-3.5 h-3.5" /> Problem reported
          </span>
        )}
      </div>
    </Link>
  );
};
