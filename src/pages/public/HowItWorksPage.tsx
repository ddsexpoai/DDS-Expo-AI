import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Users,
  CheckCircle,
  CreditCard,
  Briefcase,
  ShieldCheck,
  Award,
  ArrowRight,
} from 'lucide-react';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { Tabs } from '../../components/common/Tabs';
import { Button } from '../../components/common/Button';

export const HowItWorksPage: React.FC = () => {
  const [roleTab, setRoleTab] = useState<'sellers' | 'freelancers'>('sellers');

  const sellerSteps = [
    {
      step: '01',
      title: 'Speak or enter your project requirements',
      desc: 'Explain your technical objectives, deliverables, timeline, and budget by voice or text. Our AI intake ensures developers receive clear, actionable context.',
      icon: FileText,
    },
    {
      step: '02',
      title: 'Approve your AI-structured brief',
      desc: 'Review objectives, features, stack recommendations, and open questions transparently before matching begins.',
      icon: Users,
    },
    {
      step: '03',
      title: 'Match with verified specialists',
      desc: 'Get matched with available internal DDS engineers or vetted independent developers ranked by skill and capacity.',
      icon: Award,
    },
    {
      step: '04',
      title: 'Fund milestones with Escrow security',
      desc: 'Deposit milestone funds into protected escrow. Payments are only released after you review and approve each deliverable.',
      icon: CreditCard,
    },
    {
      step: '05',
      title: 'Track execution & build lasting partnerships',
      desc: 'Sign off on completed deliverables, verify logged hours, and collaborate seamlessly in your Project Execution Workspace.',
      icon: CheckCircle,
    },
  ];

  const freelancerSteps = [
    {
      step: '01',
      title: 'Create a verified developer profile',
      desc: 'Showcase your core skills, experience level, past case studies, and certifications. Set your hourly rate and weekly availability.',
      icon: Briefcase,
    },
    {
      step: '02',
      title: 'Browse AI-structured project briefs',
      desc: 'Explore open briefs filtered by technology, budget, and scope—or receive direct AI-matched dispatches.',
      icon: FileText,
    },
    {
      step: '03',
      title: 'Submit tailored milestone proposals',
      desc: 'Outline your technical approach and proposed milestone plan with clarity rather than generic cover letters.',
      icon: Users,
    },
    {
      step: '04',
      title: 'Work with guaranteed escrow protection',
      desc: 'Every approved milestone is backed by funded escrow before you commit code or design deliverables.',
      icon: CreditCard,
    },
    {
      step: '05',
      title: 'Deliver excellence and grow reputation',
      desc: 'Complete milestones on schedule, receive automated payouts, earn DDS-verified badges, and win recurring partnerships.',
      icon: CheckCircle,
    },
  ];

  const currentSteps = roleTab === 'sellers' ? sellerSteps : freelancerSteps;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      <Breadcrumbs items={[{ label: 'How It Works' }]} />

      <div className="text-center max-w-2xl mx-auto space-y-3">
        <h1 className="text-3xl sm:text-5xl font-extrabold text-brand-ink tracking-tight">
          How DDS Expo AI Works
        </h1>
        <p className="text-sm sm:text-base text-brand-muted leading-relaxed">
          Transparent, AI-guided project scoping and escrow-protected collaboration for modern engineering teams.
        </p>

        <div className="pt-4 flex justify-center">
          <Tabs
            tabs={[
              { id: 'sellers', label: 'For Clients & Organizations' },
              { id: 'freelancers', label: 'For Developers & Freelancers' },
            ]}
            activeTab={roleTab}
            onChange={(t) => setRoleTab(t as 'sellers' | 'freelancers')}
          />
        </div>
      </div>

      <div className="space-y-5 max-w-4xl mx-auto">
        {currentSteps.map((s) => (
          <div
            key={s.step}
            className="bg-white rounded-2xl border border-brand-border p-6 sm:p-8 flex flex-col sm:flex-row items-start gap-6 hover:border-brand-secondary transition-colors shadow-2xs"
          >
            <div className="w-12 h-12 rounded-xl bg-brand-lavender text-brand-primary border border-brand-border flex items-center justify-center shrink-0 font-bold text-lg tabular-nums">
              {s.step}
            </div>
            <div className="space-y-2 flex-1">
              <h3 className="text-base sm:text-lg font-bold text-brand-ink">{s.title}</h3>
              <p className="text-xs sm:text-sm text-brand-muted leading-relaxed">{s.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="max-w-4xl mx-auto dds-gradient-dark text-white rounded-2xl p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-white/15 text-brand-haze flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">DDS Expo AI Delivery & Escrow Guarantee</h3>
            <p className="text-xs sm:text-sm text-brand-border mt-1 leading-relaxed">
              Every contract is backed by dispute mediation, milestone holds, and verified invoicing to ensure fair outcomes for all parties.
            </p>
          </div>
        </div>
        <Button to={roleTab === 'sellers' ? '/start-project' : '/freelancer/register'} variant="outline" size="md" className="bg-white text-brand-deep border-white hover:bg-brand-lavender shrink-0" rightIcon={<ArrowRight className="w-4 h-4" />}>
            {roleTab === 'sellers' ? 'Start Your Project' : 'Join as Developer'}
        </Button>
      </div>
    </div>
  );
};
