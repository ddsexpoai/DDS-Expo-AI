import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Target, Zap, ArrowRight } from 'lucide-react';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { Button } from '../../components/common/Button';
import { ddsApi } from '../../services/ddsApi';

export const AboutPage: React.FC = () => {
  const [stats, setStats] = useState<{
    verifiedFreelancers?: number;
    freelancersCount: number;
    totalOrders?: number;
    completedOrders?: number;
    categoriesCount: number;
    platformName: string;
  } | null>(null);

  useEffect(() => {
    ddsApi
      .getPublicMarketplaceStats()
      .then(setStats)
      .catch(() => {
        setStats(null);
      });
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-16">
      <Breadcrumbs items={[{ label: 'About' }]} />

      <div className="max-w-3xl space-y-4">
        <span className="text-xs font-bold uppercase tracking-wider text-brand-primary">
          Our Purpose
        </span>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-brand-ink tracking-tight leading-tight">
          A simple marketplace where customers and verified freelancers work together.
        </h1>
        <p className="text-base sm:text-lg text-brand-muted leading-relaxed">
          DDS Expo connects local businesses with verified freelancers for flyers, reels, social media, ads, branding and websites. Customers simply speak what they need in their own language, and DDS takes care of the rest.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-brand-lavender text-brand-primary flex items-center justify-center">
            <Target className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-brand-ink">Voice-first ordering</h3>
          <p className="text-xs sm:text-sm text-brand-muted leading-relaxed">
            Customers who cannot read or type can order by speaking. DDS fills the order form from their voice and reads it back to them.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-brand-lavender text-brand-primary flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-brand-ink">Verified freelancers</h3>
          <p className="text-xs sm:text-sm text-brand-muted leading-relaxed">
            Every freelancer uploads their identity documents and is checked by the DDS team, often with a short interview, before receiving orders.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-brand-lavender text-brand-primary flex items-center justify-center">
            <Zap className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-brand-ink">Tracked like a delivery</h3>
          <p className="text-xs sm:text-sm text-brand-muted leading-relaxed">
            Orders move from placed to delivered with a promised date, live updates, protected chat, and customer confirmation at the end.
          </p>
        </div>
      </div>

      <div className="dds-gradient-dark text-white rounded-2xl p-8 sm:p-12">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-haze">Live Platform Metrics</p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center sm:text-left">
          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-extrabold tabular-nums">
              {stats ? stats.verifiedFreelancers ?? 0 : '—'}
            </div>
            <div className="text-sm font-semibold text-white">Verified Freelancers</div>
            <div className="text-xs text-brand-border/80">Checked by the DDS team</div>
          </div>
          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-extrabold tabular-nums">
              {stats ? stats.freelancersCount : '—'}
            </div>
            <div className="text-sm font-semibold text-white">Registered Freelancers</div>
            <div className="text-xs text-brand-border/80">Including those awaiting checks</div>
          </div>
          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-extrabold tabular-nums">
              {stats ? stats.totalOrders ?? 0 : '—'}
            </div>
            <div className="text-sm font-semibold text-white">Orders Placed</div>
            <div className="text-xs text-brand-border/80">Since launch</div>
          </div>
          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-extrabold tabular-nums">
              {stats ? stats.completedOrders ?? 0 : '—'}
            </div>
            <div className="text-sm font-semibold text-white">Orders Delivered</div>
            <div className="text-xs text-brand-border/80">Confirmed by customers</div>
          </div>
        </div>
      </div>

      <div className="text-center max-w-xl mx-auto space-y-4 pt-4">
        <h2 className="text-2xl font-bold text-brand-ink">Ready to order?</h2>
        <p className="text-sm text-brand-muted">
          Speak your need or choose a DDS package. A verified freelancer will be matched to your order.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Button to="/start" variant="primary" size="md" rightIcon={<ArrowRight className="w-4 h-4" />}>
              Speak your need
          </Button>
          <Button to="/freelancer/register" variant="outline" size="md">
              Join as a freelancer
          </Button>
        </div>
      </div>
    </div>
  );
};
