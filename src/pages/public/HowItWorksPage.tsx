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
      title: 'Tell us what you need',
      desc: 'Tap the mic and speak in Telugu, Hindi, English or your language — or tap the pictures. Choose a DDS package or ask for something custom.',
      icon: FileText,
    },
    {
      step: '02',
      title: 'The DDS team calls you',
      desc: 'Add your business and contact details and place the order — no payment on the website. Our team calls you to agree the details and the price. Then a verified freelancer is matched.',
      icon: Award,
    },
    {
      step: '03',
      title: 'Track your order live',
      desc: 'See every step — accepted, work started, delivered — with the expected delivery day. Chat and share files safely inside DDS.',
      icon: Users,
    },
    {
      step: '04',
      title: 'Receive and confirm',
      desc: 'Check the delivered work. Ask for free changes, or tap “I received it”. Then rate your freelancer so others can trust them.',
      icon: CheckCircle,
    },
    {
      step: '05',
      title: 'DDS team is with you',
      desc: 'Report a problem any time and the DDS team will call you. Everything about price and payment is agreed directly with the DDS team.',
      icon: CreditCard,
    },
  ];

  const freelancerSteps = [
    {
      step: '01',
      title: 'Create your freelancer account',
      desc: 'Sign up and choose the services you offer: flyers, social media, branding, reels and video, ads, or websites.',
      icon: Briefcase,
    },
    {
      step: '02',
      title: 'Get verified by DDS',
      desc: 'Upload your masked Aadhaar and a selfie. The DDS team checks them and may call you for a short interview.',
      icon: ShieldCheck,
    },
    {
      step: '03',
      title: 'Orders come to you automatically',
      desc: 'No bidding. When a customer orders your kind of work, DDS sends you a request. Accept it within the time shown.',
      icon: FileText,
    },
    {
      step: '04',
      title: 'Deliver on time',
      desc: 'Chat with the customer inside DDS, upload your work, and make any free changes they ask for.',
      icon: Users,
    },
    {
      step: '05',
      title: 'Grow with real ratings',
      desc: 'Customers rate you only after they receive the work. Good ratings and on-time delivery bring you more orders.',
      icon: CheckCircle,
    },
  ];

  const currentSteps = roleTab === 'sellers' ? sellerSteps : freelancerSteps;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      <Breadcrumbs items={[{ label: 'How It Works' }]} />

      <div className="text-center max-w-2xl mx-auto space-y-3">
        <h1 className="text-3xl sm:text-5xl font-extrabold text-brand-ink tracking-tight">
          How DDS Expo works
        </h1>
        <p className="text-sm sm:text-base text-brand-muted leading-relaxed">
          Order by voice, get a DDS-verified freelancer, and track your order until the work is in your hands.
        </p>

        <div className="pt-4 flex justify-center">
          <Tabs
            tabs={[
              { id: 'sellers', label: 'For Customers' },
              { id: 'freelancers', label: 'For Freelancers' },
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
            <h3 className="text-lg font-bold text-white">Trust on both sides</h3>
            <p className="text-xs sm:text-sm text-brand-border mt-1 leading-relaxed">
              Verified freelancers, protected chat, live tracking, and a DDS team that steps in when something goes wrong.
            </p>
          </div>
        </div>
        <Button to={roleTab === 'sellers' ? '/start' : '/freelancer/register'} variant="outline" size="md" className="bg-white text-brand-deep border-white hover:bg-brand-lavender shrink-0" rightIcon={<ArrowRight className="w-4 h-4" />}>
            {roleTab === 'sellers' ? 'Speak your need' : 'Join as a freelancer'}
        </Button>
      </div>
    </div>
  );
};
