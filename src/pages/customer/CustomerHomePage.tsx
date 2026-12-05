import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mic, LayoutGrid, ArrowRight, PackageOpen } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { Order, ServiceCategory, ServicePackage, marketApi } from '../../services/marketApi';
import { OrderCard } from '../../components/market/OrderCard';
import { PackageCard } from '../public/ServicesPage';
import { Skeleton } from '../../components/common/Skeleton';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export const CustomerHomePage: React.FC = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [orders, setOrders] = useState<Order[]>([]);
  const [packages, setPackages] = useState<ServicePackage[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () =>
    marketApi
      .myOrders()
      .then(setOrders)
      .catch(() => undefined)
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
    marketApi
      .catalog()
      .then((d) => {
        setPackages(d.packages.filter((p) => p.isDDSProduct).slice(0, 3));
        setCategories(d.categories);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!socket) return;
    const h = () => load();
    socket.on('order:updated', h);
    return () => {
      socket.off('order:updated', h);
    };
  }, [socket]);

  const active = orders.filter((o) => !['COMPLETED', 'CANCELLED'].includes(o.status));
  const toConfirm = active.filter((o) => o.status === 'DELIVERED');
  const catByKey = Object.fromEntries(categories.map((c) => [c.key, c]));

  return (
    <DashboardLayout role="seller">
      <div className="max-w-5xl mx-auto space-y-8 pb-10">
        <header className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-ink">
            {greeting()}, {user?.firstName || 'there'}
          </h1>
          <p className="text-sm text-brand-muted">Order a service, then track it here until it is in your hands.</p>
        </header>

        <div className="grid sm:grid-cols-2 gap-4">
          <Link
            to="/start"
            className="rounded-3xl bg-gradient-to-br from-brand-primary to-brand-deep text-white p-6 flex items-center gap-4 hover:opacity-95"
          >
            <span className="w-16 h-16 rounded-full bg-white/15 flex items-center justify-center shrink-0">
              <Mic className="w-8 h-8" />
            </span>
            <span>
              <span className="block text-xl font-extrabold">Speak your need</span>
              <span className="block text-sm text-white/85">Telugu, Hindi, English and more</span>
            </span>
          </Link>
          <Link
            to="/services"
            className="rounded-3xl bg-white border-2 border-brand-border p-6 flex items-center gap-4 hover:border-brand-primary"
          >
            <span className="w-16 h-16 rounded-full bg-brand-lavender text-brand-deep flex items-center justify-center shrink-0">
              <LayoutGrid className="w-8 h-8" />
            </span>
            <span>
              <span className="block text-xl font-extrabold text-brand-ink">Choose a service</span>
              <span className="block text-sm text-brand-muted">Flyers, reels, ads, branding, websites</span>
            </span>
          </Link>
        </div>

        {toConfirm.length > 0 && (
          <section aria-labelledby="confirm-heading" className="space-y-3">
            <h2 id="confirm-heading" className="text-lg font-extrabold text-emerald-800">
              Delivered — please check and confirm
            </h2>
            <div className="space-y-3">
              {toConfirm.map((o) => (
                <OrderCard key={o.id} order={o} href={`/orders/${o.id}`} audience="CUSTOMER" />
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="active-heading" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="active-heading" className="text-lg font-extrabold text-brand-ink">
              Your active orders ({active.length})
            </h2>
            <Link to="/orders" className="text-sm font-bold text-brand-primary inline-flex items-center gap-1 min-h-11">
              All orders <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          {loading ? (
            <Skeleton className="h-32 w-full rounded-2xl" />
          ) : active.filter((o) => o.status !== 'DELIVERED').length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-brand-border p-8 text-center space-y-2">
              <PackageOpen className="w-10 h-10 mx-auto text-brand-subtle" />
              <p className="font-bold text-brand-ink">No active orders</p>
              <p className="text-sm text-brand-muted">When you order, you will see it here with live tracking.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {active
                .filter((o) => o.status !== 'DELIVERED')
                .map((o) => (
                  <OrderCard key={o.id} order={o} href={`/orders/${o.id}`} audience="CUSTOMER" />
                ))}
            </div>
          )}
        </section>

        {packages.length > 0 && (
          <section aria-labelledby="dds-heading" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 id="dds-heading" className="text-lg font-extrabold text-brand-ink">
                Popular DDS packages
              </h2>
              <Link to="/services" className="text-sm font-bold text-brand-primary inline-flex items-center gap-1 min-h-11">
                See all <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {packages.map((p) => (
                <PackageCard key={p.id} pkg={p} category={catByKey[p.category]} />
              ))}
            </div>
          </section>
        )}
      </div>
    </DashboardLayout>
  );
};
