import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BadgeCheck, Clock, RefreshCw, Mic, ArrowRight, Star } from 'lucide-react';
import { marketApi, ServiceCategory, ServicePackage, isRecurring } from '../../services/marketApi';
import { ServiceIcon } from '../../components/market/ServiceIcon';
import { Skeleton } from '../../components/common/Skeleton';

export const PackageCard: React.FC<{ pkg: ServicePackage; category?: ServiceCategory }> = ({ pkg, category }) => (
  <article className="bg-white rounded-2xl border border-brand-border p-5 flex flex-col gap-4 shadow-2xs hover:shadow-md transition-shadow">
    <div className="flex items-start gap-3">
      <span
        className="w-12 h-12 rounded-xl flex items-center justify-center text-white shrink-0"
        style={{ backgroundColor: category?.color || '#7C3AED' }}
      >
        <ServiceIcon name={category?.icon} className="w-6 h-6" />
      </span>
      <div className="min-w-0">
        {pkg.isDDSProduct && (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            <Star className="w-3 h-3 fill-current" /> DDS package
          </span>
        )}
        <h3 className="text-base font-extrabold text-brand-ink leading-snug">{pkg.title}</h3>
        <p className="text-xs text-brand-muted">{category?.title}</p>
      </div>
    </div>
    {pkg.frequency && (
      <p>
        <span className="text-xs font-bold px-2 py-1 rounded-full bg-sky-50 text-sky-800">{pkg.frequency}</span>
      </p>
    )}
    {pkg.includes.length > 0 && (
      <ul className="space-y-1 text-sm text-brand-ink">
        {pkg.includes.slice(0, 4).map((inc) => (
          <li key={inc} className="flex items-start gap-2">
            <BadgeCheck className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
            <span>{inc}</span>
          </li>
        ))}
      </ul>
    )}
    <div className="flex flex-wrap gap-3 text-xs text-brand-muted">
      <span className="inline-flex items-center gap-1">
        <Clock className="w-3.5 h-3.5" /> {pkg.deliveryDays} day{pkg.deliveryDays > 1 ? 's' : ''} {isRecurring(pkg.frequency) ? 'to first delivery' : 'delivery'}
      </span>
      {pkg.revisions > 0 && (
        <span className="inline-flex items-center gap-1">
          <RefreshCw className="w-3.5 h-3.5" /> {pkg.revisions} free change{pkg.revisions > 1 ? 's' : ''}
        </span>
      )}
    </div>
    <Link
      to={`/order/${pkg.category.toLowerCase()}?package=${pkg.slug}`}
      className="mt-auto min-h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-brand-primary text-white font-bold text-sm hover:bg-brand-hover"
    >
      Order now <ArrowRight className="w-4 h-4" />
    </Link>
  </article>
);

export const CategoryTile: React.FC<{ category: ServiceCategory }> = ({ category }) => (
  <Link
    to={`/order/${category.key.toLowerCase()}`}
    className="group bg-white rounded-2xl border-2 border-brand-border p-4 sm:p-5 flex flex-col items-center text-center gap-3 hover:border-brand-primary focus-visible:border-brand-primary transition-colors"
  >
    <span
      className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center text-white group-hover:scale-105 transition-transform"
      style={{ backgroundColor: category.color }}
    >
      <ServiceIcon name={category.icon} className="w-8 h-8 sm:w-10 sm:h-10" />
    </span>
    <span className="text-sm sm:text-base font-extrabold text-brand-ink">{category.title}</span>
    <span className="hidden sm:block text-xs text-brand-muted">{category.description}</span>
  </Link>
);

export const ServicesPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [packages, setPackages] = useState<ServicePackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const filter = params.get('category') || 'ALL';

  useEffect(() => {
    marketApi
      .catalog()
      .then((d) => {
        setCategories(d.categories);
        setPackages(d.packages);
      })
      .catch(() => setError('Could not load services. Please refresh.'))
      .finally(() => setLoading(false));
  }, []);

  const catByKey = useMemo(() => Object.fromEntries(categories.map((c) => [c.key, c])), [categories]);
  const shown = packages.filter((p) => filter === 'ALL' || p.category === filter);

  return (
    <div className="bg-brand-surface min-h-screen">
      <section className="bg-gradient-to-br from-brand-night via-brand-deep to-brand-primary text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-4">
          <h1 className="text-3xl sm:text-4xl font-extrabold">What do you need today?</h1>
          <p className="text-base sm:text-lg text-white/85 max-w-2xl">
            Pick a service or a DDS package. A DDS-verified freelancer is matched to your order, and you can track it
            step by step until it is in your hands.
          </p>
          <Link
            to="/start"
            className="inline-flex items-center gap-2 min-h-11 px-5 rounded-full bg-white text-brand-deep font-bold text-sm"
          >
            <Mic className="w-4 h-4" /> Not sure? Just speak your need
          </Link>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-10">
        <section aria-labelledby="services-heading" className="space-y-4">
          <h2 id="services-heading" className="text-xl font-extrabold text-brand-ink">
            Choose a service
          </h2>
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {Array.from({ length: 7 }).map((_, i) => (
                <Skeleton key={i} className="h-36 rounded-2xl" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {categories.map((c) => (
                <CategoryTile key={c.key} category={c} />
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="packages-heading" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 id="packages-heading" className="text-xl font-extrabold text-brand-ink">
                DDS packages
              </h2>
              <p className="text-sm text-brand-muted">Ready-made packages from DDS. Our team explains the details and the price on a call.</p>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter packages">
              {[{ key: 'ALL', shortTitle: 'All' }, ...categories.filter((c) => packages.some((p) => p.category === c.key))].map((c) => (
                <button
                  key={c.key}
                  type="button"
                  aria-pressed={filter === c.key}
                  onClick={() => setParams(c.key === 'ALL' ? {} : { category: c.key })}
                  className={`min-h-11 px-4 rounded-full text-sm font-bold border shrink-0 ${
                    filter === c.key ? 'bg-brand-primary text-white border-brand-primary' : 'bg-white text-brand-ink border-brand-border'
                  }`}
                >
                  {c.shortTitle}
                </button>
              ))}
            </div>
          </div>
          {error && <p className="text-sm text-red-700">{error}</p>}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {loading
              ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-80 rounded-2xl" />)
              : shown.map((p) => <PackageCard key={p.id} pkg={p} category={catByKey[p.category]} />)}
          </div>
        </section>
      </div>
    </div>
  );
};
