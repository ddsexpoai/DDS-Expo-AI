import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PackageOpen } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { useSocket } from '../../context/SocketContext';
import { Order, marketApi } from '../../services/marketApi';
import { OrderCard } from '../../components/market/OrderCard';
import { Skeleton } from '../../components/common/Skeleton';

const FILTERS = [
  { key: 'active', label: 'Active', test: (o: Order) => !['COMPLETED', 'CANCELLED'].includes(o.status) },
  { key: 'done', label: 'Completed', test: (o: Order) => o.status === 'COMPLETED' },
  { key: 'cancelled', label: 'Cancelled', test: (o: Order) => o.status === 'CANCELLED' },
];

/** Order lists for customers and freelancers. */
export const MyOrdersPage: React.FC<{ role: 'seller' | 'freelancer' }> = ({ role }) => {
  const { socket } = useSocket();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('active');
  const audience = role === 'freelancer' ? 'FREELANCER' : 'CUSTOMER';
  const base = role === 'freelancer' ? '/freelancer/orders' : '/orders';

  const load = () =>
    marketApi
      .myOrders()
      .then(setOrders)
      .catch(() => undefined)
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
    const t = window.setInterval(load, 30000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (!socket) return;
    const h = () => load();
    socket.on('order:updated', h);
    return () => {
      socket.off('order:updated', h);
    };
  }, [socket]);

  const f = FILTERS.find((x) => x.key === filter)!;
  const shown = orders.filter(f.test);
  const requests = role === 'freelancer' ? orders.filter((o) => o.status === 'ASSIGNED') : [];

  return (
    <DashboardLayout role={role}>
      <div className="max-w-4xl mx-auto space-y-5 pb-10">
        <h1 className="text-2xl font-extrabold text-brand-ink">{role === 'freelancer' ? 'My orders' : 'Your orders'}</h1>

        {requests.length > 0 && (
          <section aria-labelledby="req-heading" className="space-y-3">
            <h2 id="req-heading" className="text-lg font-extrabold text-brand-primary">
              New requests — accept before time runs out
            </h2>
            {requests.map((o) => (
              <OrderCard key={o.id} order={o} href={`${base}/${o.id}`} audience={audience} />
            ))}
          </section>
        )}

        <div className="flex gap-2" role="group" aria-label="Filter orders">
          {FILTERS.map((x) => (
            <button
              key={x.key}
              type="button"
              aria-pressed={filter === x.key}
              onClick={() => setFilter(x.key)}
              className={`min-h-11 px-4 rounded-full text-sm font-bold border ${
                filter === x.key ? 'bg-brand-primary text-white border-brand-primary' : 'bg-white border-brand-border text-brand-ink'
              }`}
            >
              {x.label} ({orders.filter(x.test).length})
            </button>
          ))}
        </div>

        {loading ? (
          <Skeleton className="h-32 w-full rounded-2xl" />
        ) : shown.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-brand-border p-10 text-center space-y-2">
            <PackageOpen className="w-10 h-10 mx-auto text-brand-subtle" />
            <p className="font-bold text-brand-ink">Nothing here yet</p>
            {role === 'seller' ? (
              <Link to="/services" className="text-sm font-bold text-brand-primary underline">
                Order a service
              </Link>
            ) : (
              <p className="text-sm text-brand-muted">New orders appear here automatically once you are verified.</p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {shown
              .filter((o) => !(role === 'freelancer' && filter === 'active' && o.status === 'ASSIGNED'))
              .map((o) => (
                <OrderCard key={o.id} order={o} href={`${base}/${o.id}`} audience={audience} />
              ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};
