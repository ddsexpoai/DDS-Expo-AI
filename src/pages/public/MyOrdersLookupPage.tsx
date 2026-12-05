import React, { useMemo } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ChevronRight, PackageSearch } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime } from '../../services/marketApi';

/** "Track my orders": signed-in customers go to their orders; others see the orders placed on this phone. */
export const MyOrdersLookupPage: React.FC = () => {
  const { user } = useAuth();
  const saved = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('dds-guest-orders') || '[]') as Array<{ orderNumber: string; trackUrl: string; title: string; at: string }>;
    } catch {
      return [];
    }
  }, []);

  if (user?.role === 'SELLER') return <Navigate to="/orders" replace />;

  return (
    <div className="bg-brand-surface min-h-[70vh]">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-ink">Track my orders</h1>
        {saved.length > 0 ? (
          <section className="bg-white rounded-2xl border border-brand-border p-2" aria-label="Orders placed on this phone">
            <ul className="divide-y divide-brand-border">
              {saved.map((o) => (
                <li key={o.orderNumber}>
                  <Link to={o.trackUrl} className="flex items-center gap-3 p-3 min-h-14 hover:bg-brand-surface rounded-xl">
                    <PackageSearch className="w-6 h-6 text-brand-primary shrink-0" />
                    <span className="flex-1 min-w-0">
                      <span className="block font-bold text-brand-ink truncate">{o.title}</span>
                      <span className="block text-xs text-brand-muted">
                        {o.orderNumber} · {formatDateTime(o.at)}
                      </span>
                    </span>
                    <ChevronRight className="w-5 h-5 text-brand-subtle" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <p className="text-brand-muted">No orders were placed from this phone yet.</p>
        )}
        <div className="bg-white rounded-2xl border border-brand-border p-5 space-y-2">
          <p className="text-sm text-brand-ink">Have an account? Sign in to see all your orders.</p>
          <Link to="/login" className="inline-flex min-h-11 items-center px-5 rounded-xl bg-brand-primary text-white font-bold">
            Sign in
          </Link>
          <p className="text-sm text-brand-muted">
            Lost your tracking link? Call the DDS team from the{' '}
            <Link to="/contact" className="font-bold text-brand-primary underline">
              Contact page
            </Link>{' '}
            with your mobile number.
          </p>
        </div>
      </div>
    </div>
  );
};
