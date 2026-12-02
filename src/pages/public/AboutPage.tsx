import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Target, Zap, ArrowRight } from 'lucide-react';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { Button } from '../../components/common/Button';
import { ddsApi } from '../../services/ddsApi';

export const AboutPage: React.FC = () => {
  const [stats, setStats] = useState<{
    totalProjects: number;
    activeProjects: number;
    completedContracts: number;
    availableDevelopers: number;
    internalStaffCount: number;
    freelancersCount: number;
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
          Voice-first AI project intake matched with verified delivery teams.
        </h1>
        <p className="text-base sm:text-lg text-brand-muted leading-relaxed">
          DDS Expo AI eliminates scoping ambiguity and hiring friction. Clients speak or describe what they need, approve an AI-structured project specification, and connect directly with vetted internal specialists or independent developers.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-brand-lavender text-brand-primary flex items-center justify-center">
            <Target className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-brand-ink">Structured AI Briefs</h3>
          <p className="text-xs sm:text-sm text-brand-muted leading-relaxed">
            Multilingual voice transcription and clarifying questions turn raw ideas into clear milestones, deliverables, and technical requirements before matching begins.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-brand-lavender text-brand-primary flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-brand-ink">Dual-Channel Accountability</h3>
          <p className="text-xs sm:text-sm text-brand-muted leading-relaxed">
            Projects route through verified internal DDS Expo specialists or vetted independent freelancers, backed by milestone contracts and workspace audit logs.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-brand-lavender text-brand-primary flex items-center justify-center">
            <Zap className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-brand-ink">Transparent Execution</h3>
          <p className="text-xs sm:text-sm text-brand-muted leading-relaxed">
            Real capacity tracking, time logs, deliverable approvals, and deterministic skill scoring ensure the right engineer works on your project from day one.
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
              {stats ? stats.freelancersCount : '—'}
            </div>
            <div className="text-sm font-semibold text-white">Verified Freelancers</div>
            <div className="text-xs text-brand-border/80">Active marketplace specialists</div>
          </div>
          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-extrabold tabular-nums">
              {stats ? stats.internalStaffCount : '—'}
            </div>
            <div className="text-sm font-semibold text-white">Internal Staff Engineers</div>
            <div className="text-xs text-brand-border/80">Managed DDS delivery roster</div>
          </div>
          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-extrabold tabular-nums">
              {stats ? stats.activeProjects : '—'}
            </div>
            <div className="text-sm font-semibold text-white">Active Projects</div>
            <div className="text-xs text-brand-border/80">Currently in delivery or matching</div>
          </div>
          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-extrabold tabular-nums">
              {stats ? stats.completedContracts : '—'}
            </div>
            <div className="text-sm font-semibold text-white">Completed Contracts</div>
            <div className="text-xs text-brand-border/80">Verified database records</div>
          </div>
        </div>
      </div>

      <div className="text-center max-w-xl mx-auto space-y-4 pt-4">
        <h2 className="text-2xl font-bold text-brand-ink">Ready to start with DDS Expo AI?</h2>
        <p className="text-sm text-brand-muted">
          Explain your project by voice or text, approve your AI brief, and get matched with the right developer.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Button to="/start-project" variant="primary" size="md" rightIcon={<ArrowRight className="w-4 h-4" />}>
              Start Your Project
          </Button>
          <Button to="/freelancer/register" variant="outline" size="md">
              Join as Developer
          </Button>
        </div>
      </div>
    </div>
  );
};
