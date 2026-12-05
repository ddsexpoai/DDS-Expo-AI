import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Mic,
  ArrowRight,
  BadgeCheck,
  MapPinned,
  MessageSquareLock,
  PackageCheck,
  Star,
  PhoneCall,
  UserCheck,
  Hand,
  Wallet,
  ShieldCheck,
} from 'lucide-react';
import { marketApi, ServiceCategory, ServicePackage } from '../../services/marketApi';
import { CategoryTile, PackageCard } from './ServicesPage';
import { Skeleton } from '../../components/common/Skeleton';

const STEPS = [
  { icon: Mic, title: 'Tell us', text: 'Speak in Telugu, Hindi, English or your language — or tap the pictures.' },
  { icon: UserCheck, title: 'Matched in minutes', text: 'A DDS-verified freelancer who does this work is assigned automatically.' },
  { icon: MapPinned, title: 'Track every step', text: 'See when it is accepted, being made and delivered — like tracking a parcel.' },
  { icon: PackageCheck, title: 'Receive & confirm', text: 'Check the work, ask for free changes, and tap “I received it”.' },
];

const TRUST = [
  { icon: BadgeCheck, title: 'Verified freelancers', text: 'Every freelancer’s identity is checked by the DDS team before they get orders.' },
  { icon: MapPinned, title: 'Live order tracking', text: 'Know the expected delivery day and get a notification at every step.' },
  { icon: MessageSquareLock, title: 'Protected chat', text: 'Talk and share files inside DDS. Phone numbers stay private.' },
  { icon: Star, title: 'Real ratings only', text: 'Ratings come only from customers who received their order.' },
  { icon: Hand, title: 'You confirm delivery', text: 'An order is complete only when you confirm, or 3 days after delivery.' },
  { icon: PhoneCall, title: 'DDS team on call', text: 'Report a problem any time and the DDS team will call you.' },
];

export const HomePage: React.FC = () => {
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [packages, setPackages] = useState<ServicePackage[]>([]);
  const [stats, setStats] = useState<{ verifiedFreelancers: number; completedOrders: number } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    marketApi
      .catalog()
      .then((d) => {
        setCategories(d.categories);
        setPackages(d.packages);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
    marketApi.publicStats().then(setStats).catch(() => undefined);
  }, []);

  const catByKey = useMemo(() => Object.fromEntries(categories.map((c) => [c.key, c])), [categories]);
  const featured = packages.filter((p) => p.isDDSProduct).slice(0, 6);

  return (
    <div className="bg-white">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-night via-brand-deep to-brand-primary text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 grid lg:grid-cols-[1.2fr_1fr] gap-10 items-center">
          <div className="space-y-6">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest bg-white/10 rounded-full px-3 py-1.5">
              <ShieldCheck className="w-4 h-4" /> DDS-verified freelancers
            </p>
            <h1 className="text-4xl sm:text-5xl font-extrabold leading-tight">
              Flyers, reels, ads and websites — <span className="text-brand-lilac">just say what you need.</span>
            </h1>
            <p className="text-lg text-white/85 max-w-xl">
              Speak in your own language. DDS Expo finds a verified freelancer, and you track your order until the work is in your hands.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                to="/start"
                className="min-h-14 px-7 rounded-2xl bg-white text-brand-deep text-lg font-extrabold inline-flex items-center justify-center gap-3 shadow-lg hover:bg-brand-lavender"
              >
                <Mic className="w-6 h-6" /> Speak your need
              </Link>
              <Link
                to="/services"
                className="min-h-14 px-7 rounded-2xl border-2 border-white/40 text-white text-lg font-bold inline-flex items-center justify-center gap-2 hover:bg-white/10"
              >
                See services <ArrowRight className="w-5 h-5" />
              </Link>
            </div>
            {stats && (stats.verifiedFreelancers > 0 || stats.completedOrders > 0) && (
              <p className="text-sm text-white/80">
                {stats.verifiedFreelancers > 0 && <>{stats.verifiedFreelancers} verified freelancers</>}
                {stats.verifiedFreelancers > 0 && stats.completedOrders > 0 && ' · '}
                {stats.completedOrders > 0 && <>{stats.completedOrders} orders delivered</>}
              </p>
            )}
          </div>

          <Link
            to="/start"
            className="group mx-auto w-full max-w-sm aspect-square rounded-[2.5rem] bg-white/10 border border-white/20 flex flex-col items-center justify-center gap-5 p-8 text-center hover:bg-white/15"
            aria-label="Tap to speak your need"
          >
            <span className="w-36 h-36 rounded-full bg-white text-brand-primary flex items-center justify-center shadow-2xl group-hover:scale-105 transition-transform dds-pulse-ring">
              <Mic className="w-16 h-16" />
            </span>
            <span className="text-2xl font-extrabold">Tap and speak</span>
            <span className="text-sm text-white/80">తెలుగు · हिन्दी · English · தமிழ் · ಕನ್ನಡ · മലയാളം</span>
          </Link>
        </div>
      </section>

      {/* Services */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-6" aria-labelledby="home-services">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 id="home-services" className="text-2xl sm:text-3xl font-extrabold text-brand-ink">
              What can we make for you?
            </h2>
            <p className="text-brand-muted">Tap a picture to start.</p>
          </div>
          <Link to="/services" className="hidden sm:inline-flex text-sm font-bold text-brand-primary items-center gap-1 min-h-11">
            All services <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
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

      {/* How it works */}
      <section className="bg-brand-surface" aria-labelledby="home-how">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-8">
          <h2 id="home-how" className="text-2xl sm:text-3xl font-extrabold text-brand-ink text-center">
            As easy as ordering online
          </h2>
          <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="bg-white rounded-2xl border border-brand-border p-5 space-y-3">
                <span className="flex items-center gap-3">
                  <span className="w-12 h-12 rounded-full bg-brand-primary text-white flex items-center justify-center">
                    <s.icon className="w-6 h-6" />
                  </span>
                  <span className="text-3xl font-extrabold text-brand-lilac">{i + 1}</span>
                </span>
                <p className="text-lg font-extrabold text-brand-ink">{s.title}</p>
                <p className="text-sm text-brand-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* DDS packages */}
      {featured.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-6" aria-labelledby="home-packages">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 id="home-packages" className="text-2xl sm:text-3xl font-extrabold text-brand-ink">
                DDS packages
              </h2>
              <p className="text-brand-muted">Ready-made DDS packages. Order in a minute — our team calls you with the details.</p>
            </div>
            <Link to="/services" className="text-sm font-bold text-brand-primary inline-flex items-center gap-1 min-h-11">
              See all <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {featured.map((p) => (
              <PackageCard key={p.id} pkg={p} category={catByKey[p.category]} />
            ))}
          </div>
        </section>
      )}

      {/* Trust */}
      <section className="bg-brand-night text-white" aria-labelledby="home-trust">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-8">
          <div className="text-center space-y-2">
            <h2 id="home-trust" className="text-2xl sm:text-3xl font-extrabold">
              Built for trust between customers and freelancers
            </h2>
            <p className="text-white/75">Both sides are protected from the first tap to the final delivery.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {TRUST.map((t) => (
              <div key={t.title} className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-2">
                <t.icon className="w-7 h-7 text-brand-lilac" />
                <p className="text-lg font-extrabold">{t.title}</p>
                <p className="text-sm text-white/75">{t.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Freelancers */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14" aria-labelledby="home-freelancers">
        <div className="rounded-3xl bg-brand-lavender border border-brand-border p-8 sm:p-10 grid md:grid-cols-[1fr_auto] gap-6 items-center">
          <div className="space-y-2">
            <h2 id="home-freelancers" className="text-2xl sm:text-3xl font-extrabold text-brand-ink">
              Are you a designer, editor or marketer?
            </h2>
            <p className="text-brand-muted max-w-2xl">
              Join DDS Expo as a freelancer. Get verified once, and orders for your skills come to you automatically — no bidding.
            </p>
            <p className="text-sm text-brand-ink flex items-center gap-2">
              <Wallet className="w-4 h-4 text-brand-primary" /> Work from anywhere in India
            </p>
          </div>
          <Link
            to="/freelancer/register"
            className="min-h-14 px-7 rounded-2xl bg-brand-primary text-white font-extrabold inline-flex items-center justify-center gap-2 hover:bg-brand-hover"
          >
            Join as a freelancer <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>
    </div>
  );
};
