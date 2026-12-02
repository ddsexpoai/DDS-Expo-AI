import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Mic,
  ShieldCheck,
  FileCheck2,
  Cpu,
  UserCheck,
  MessageSquare,
  Lock,
  CheckCircle2,
  FolderKanban,
  ArrowUpRight,
} from 'lucide-react';
import { categories as defaultCategories } from '../../data/categories';
import { SearchBar } from '../../components/marketplace/SearchBar';
import { CategoryCard } from '../../components/marketplace/CategoryCard';
import { Button } from '../../components/common/Button';
import { ddsApi } from '../../services/ddsApi';
import { marketplaceApi } from '../../services/marketplaceApi';
import { Category } from '../../types';

interface MarketplaceStats {
  totalProjects: number;
  activeProjects: number;
  completedContracts: number;
  availableDevelopers: number;
  internalStaffCount: number;
  freelancersCount: number;
  categoriesCount: number;
}

const VOICE_EXAMPLES = [
  {
    id: 'portal',
    label: 'B2B Client Portal',
    spoken:
      '"We need a web portal where customers track shipments, download GST invoices, and chat with support in English or Hindi."',
    title: 'Customer Shipment & Billing Portal',
    stack: ['React', 'Node.js', 'SQLite / Postgres', 'PDF Invoicing'],
    deliverables: ['Role-based Customer Login', 'Live Order Timeline', 'Automated Invoice Export'],
    channel: 'Internal Engineering + UI Specialist',
  },
  {
    id: 'ai',
    label: 'AI Support Assistant',
    spoken:
      '"Build a voice and chat AI assistant that answers policy questions from our company PDFs and hands off complex requests to staff."',
    title: 'Enterprise AI Knowledge & Intake Bot',
    stack: ['TypeScript', 'Gemini AI', 'Document Indexing', 'REST API'],
    deliverables: ['PDF Knowledge Ingestion', 'Voice Input Pipeline', 'Staff Handoff Console'],
    channel: 'AI Engineering Specialist',
  },
  {
    id: 'mobile',
    label: 'Booking Mobile App',
    spoken:
      '"We want an Android and iOS clinic appointment app with automated reminders and doctor schedule management."',
    title: 'Cross-Platform Clinic Booking App',
    stack: ['React Native', 'Express API', 'Push Notifications', 'Calendar Sync'],
    deliverables: ['Patient Booking Flow', 'Doctor Availability Grid', 'Automated Reminders'],
    channel: 'Vetted Mobile Developer',
  },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [howItWorksRole, setHowItWorksRole] = useState<'clients' | 'developers'>('clients');
  const [stats, setStats] = useState<MarketplaceStats | null>(null);
  const [categories, setCategories] = useState<Category[]>(defaultCategories);
  const [activeVoiceIdx, setActiveVoiceIdx] = useState(0);
  const [voiceActive, setVoiceActive] = useState(true);

  useEffect(() => {
    ddsApi
      .getPublicMarketplaceStats()
      .then((data) => setStats(data))
      .catch(() => {});
    marketplaceApi
      .getCategories()
      .then((cats) => {
        if (Array.isArray(cats) && cats.length > 0) {
          setCategories(cats);
        }
      })
      .catch(() => {});
  }, []);

  const currentVoice = VOICE_EXAMPLES[activeVoiceIdx];

  const statItems = [
    {
      value: stats ? String(stats.availableDevelopers) : '0',
      label: 'Available Developers',
      detail: stats
        ? `${stats.internalStaffCount} internal staff · ${stats.freelancersCount} vetted freelancers`
        : 'Live directory count from platform database',
    },
    {
      value: stats ? String(stats.totalProjects) : '0',
      label: 'Submitted Projects',
      detail: stats ? `${stats.activeProjects} active & open for matching` : 'Recorded customer briefs',
    },
    {
      value: stats ? String(stats.completedContracts) : '0',
      label: 'Completed Contracts',
      detail: 'Escrow-protected verified deliveries',
    },
    {
      value: stats ? String(stats.categoriesCount) : String(categories.length),
      label: 'Technical Domains',
      detail: 'Full-stack, AI, Mobile, Cloud & UI/UX',
    },
  ];

  const clientSteps = [
    {
      step: '01',
      title: 'Speak or Type Requirements',
      desc: 'Explain your idea naturally in English, Telugu, or Hindi, or attach mockups and documents.',
    },
    {
      step: '02',
      title: 'Review AI Project Brief',
      desc: 'DDS Expo AI structures objectives, features, technical stack, and open questions clearly.',
    },
    {
      step: '03',
      title: 'Clarify & Confirm',
      desc: 'Answer short targeted questions or edit any field directly before locking your brief.',
    },
    {
      step: '04',
      title: 'Intelligent Matching',
      desc: 'Automatically match with available DDS internal engineers or top-scored marketplace developers.',
    },
    {
      step: '05',
      title: 'Structured Delivery',
      desc: 'Track milestones, deliverables, logged time, and escrow approvals inside one workspace.',
    },
  ];

  const developerSteps = [
    {
      step: '01',
      title: 'Build Verified Profile',
      desc: 'Publish canonical skills, portfolio case studies, weekly capacity, and hourly rate.',
    },
    {
      step: '02',
      title: 'Receive AI-Matched Briefs',
      desc: 'Get matched directly to scoped projects aligned with your stack and availability.',
    },
    {
      step: '03',
      title: 'Accept Within Window',
      desc: 'Inspect the structured AI specification and accept assignments with full clarity.',
    },
    {
      step: '04',
      title: 'Execute Inside Workspace',
      desc: 'Manage tasks, submit files, review revisions, and log engineering hours cleanly.',
    },
    {
      step: '05',
      title: 'Grow Verified Reputation',
      desc: 'Earn escrow-backed payouts and DDS-verified portfolio credentials on delivery.',
    },
  ];

  const advantages = [
    {
      title: 'Voice-First Project Intake',
      desc: 'Clients explain requirements conversationally instead of struggling through complex technical forms.',
      icon: Mic,
    },
    {
      title: 'Transparent AI Project Briefs',
      desc: 'Every requirement, assumption, and open question is surfaced for explicit approval before matching.',
      icon: FileCheck2,
    },
    {
      title: 'Dual-Channel Intelligent Matching',
      desc: 'Routes work across internal DDS Expo engineering staff with capacity locks and vetted freelancers.',
      icon: Cpu,
    },
    {
      title: 'Verified Developer Credentials',
      desc: 'Strict separation between DDS-verified commercial deliveries and self-reported case studies.',
      icon: UserCheck,
    },
    {
      title: 'Structured Project Workspaces',
      desc: 'Single workspace for milestone tracking, task boards, file deliverables, and revision cycles.',
      icon: MessageSquare,
    },
    {
      title: 'Escrow & Governance Security',
      desc: 'Milestone-based payment protection, private signed file delivery, and complete audit logging.',
      icon: Lock,
    },
  ];

  return (
    <div className="bg-white text-brand-ink space-y-20 pb-20">
      {/* 1. CLEAN WHITE + LAVENDER VOICE-FIRST HERO */}
      <section className="relative pt-10 md:pt-16 pb-16 bg-gradient-to-b from-brand-surface via-white to-white border-b border-brand-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Column: Brand Value Proposition & CTAs */}
            <div className="lg:col-span-6 space-y-6 text-left">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-primary">
                DDS Expo AI · Voice-First Project Marketplace
              </p>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.35rem] font-extrabold text-brand-ink tracking-tight leading-[1.08] text-balance">
                Your Idea. <span className="text-brand-primary">Our AI.</span> The Right Developer.
              </h1>

              <p className="text-base sm:text-lg text-brand-muted leading-relaxed max-w-xl">
                Just tell us what you need. Our AI understands your requirements and connects you with the right development talent.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button to="/start-project" size="lg" variant="primary" leftIcon={<Mic className="w-4 h-4" />} rightIcon={<ArrowRight className="w-4 h-4" />}>
                    Start Your Project
                </Button>
                <Button to="/find-freelancers" size="lg" variant="outline">
                    Explore Developers
                </Button>
              </div>

              <div className="pt-2 max-w-xl">
                <SearchBar placeholder="Search skills, domains, or technical specialists..." />
              </div>
            </div>

            {/* Right Column: Interactive AI Voice Assistant Preview */}
            <div className="lg:col-span-6">
              <div className="bg-white rounded-2xl border border-brand-border p-6 sm:p-7 shadow-[0_12px_36px_-12px_rgba(76,29,149,0.14)] space-y-5">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-brand-lavender">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
                      AI Voice Intake Preview
                    </p>
                    <h2 className="text-sm font-bold text-brand-ink mt-0.5">
                      Speak Naturally → Structured Technical Brief
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate('/start-project')}
                    className="relative group flex items-center justify-center w-12 h-12 rounded-full dds-gradient-primary text-white shadow-md hover:scale-105 transition-transform cursor-pointer shrink-0"
                    title="Launch Voice Intake Studio"
                    aria-label="Start recording project idea"
                  >
                    <span className="absolute -inset-1 rounded-full bg-brand-secondary/25 animate-ping opacity-60 pointer-events-none" />
                    <Mic className="w-5 h-5 relative z-10" />
                  </button>
                </div>

                {/* Voice Scenario Switcher */}
                <div className="flex flex-wrap gap-2">
                  {VOICE_EXAMPLES.map((ex, idx) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => {
                        setActiveVoiceIdx(idx);
                        setVoiceActive(true);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        activeVoiceIdx === idx
                          ? 'bg-brand-primary text-white'
                          : 'bg-brand-surface text-brand-muted border border-brand-border hover:text-brand-deep'
                      }`}
                    >
                      {ex.label}
                    </button>
                  ))}
                </div>

                {/* Live Violet Waveform + Customer Spoken Input */}
                <div className="bg-brand-surface border border-brand-border rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-brand-deep uppercase tracking-wider">
                      Customer Voice Input
                    </span>
                    <button
                      type="button"
                      onClick={() => setVoiceActive((v) => !v)}
                      className="text-[11px] font-semibold text-brand-primary hover:underline cursor-pointer"
                    >
                      {voiceActive ? 'Pause Wave' : 'Animate Wave'}
                    </button>
                  </div>

                  <div className="flex items-center gap-1 h-8 px-2 rounded-lg bg-brand-deep" aria-hidden="true">
                    {Array.from({ length: 28 }).map((_, i) => (
                      <span
                        key={i}
                        className={`flex-1 rounded-full bg-brand-light ${
                          voiceActive ? 'animate-voice-bar' : 'opacity-50'
                        }`}
                        style={{
                          height: `${28 + ((i * 19) % 62)}%`,
                          animationDelay: `${(i % 7) * 0.14}s`,
                        }}
                      />
                    ))}
                  </div>

                  <p className="text-xs text-brand-ink leading-relaxed italic">
                    {currentVoice.spoken}
                  </p>
                </div>

                {/* Structured AI Output Preview */}
                <div className="bg-white border border-brand-border rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-brand-ink">{currentVoice.title}</span>
                    <span className="text-[11px] font-semibold text-brand-primary">
                      {currentVoice.channel}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-brand-subtle block mb-1">
                        Key Deliverables
                      </span>
                      <ul className="space-y-1 text-brand-muted">
                        {currentVoice.deliverables.map((d) => (
                          <li key={d} className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-brand-primary shrink-0" />
                            <span>{d}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-brand-subtle block mb-1">
                        Recommended Stack
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {currentVoice.stack.map((tech) => (
                          <span
                            key={tech}
                            className="text-[11px] font-medium text-brand-deep bg-brand-lavender px-2 py-0.5 rounded-md"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-brand-lavender flex items-center justify-between">
                    <span className="text-[11px] text-brand-muted">
                      Supports English, Telugu & Hindi voice input
                    </span>
                    <Link
                      to="/start-project"
                      className="text-xs font-bold text-brand-primary hover:text-brand-deep inline-flex items-center gap-1"
                    >
                      <span>Record Yours</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. LIVE DATABASE-BACKED METRICS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 p-6 sm:p-8 bg-brand-surface rounded-2xl border border-brand-border">
          {statItems.map((stat, i) => (
            <div key={i} className="text-center sm:text-left space-y-1">
              <div className="text-2xl sm:text-4xl font-extrabold text-brand-deep tracking-tight tabular-nums">
                {stat.value}
              </div>
              <div className="text-sm font-bold text-brand-ink">{stat.label}</div>
              <div className="text-xs text-brand-muted">{stat.detail}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. SERVICES & DOMAINS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-brand-ink tracking-tight">
              Services & Technical Domains
            </h2>
            <p className="text-sm text-brand-muted mt-1">
              Describe any project by voice or explore open scopes across engineering disciplines.
            </p>
          </div>
          <Button to="/categories" variant="outline" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
              View All Services
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {categories.map((cat) => (
            <CategoryCard key={cat.id} category={cat} />
          ))}
        </div>
      </section>

      {/* 4. HOW DDS EXPO AI WORKS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-brand-surface rounded-2xl border border-brand-border p-8 sm:p-12">
          <div className="text-center max-w-xl mx-auto mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold text-brand-ink tracking-tight mb-2">
              How DDS Expo AI works
            </h2>
            <p className="text-sm text-brand-muted mb-6">
              From spoken idea to approved specification, matched developer, and structured delivery.
            </p>
            <div className="inline-flex p-1 rounded-xl bg-white border border-brand-border">
              <button
                type="button"
                onClick={() => setHowItWorksRole('clients')}
                className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  howItWorksRole === 'clients'
                    ? 'bg-brand-primary text-white'
                    : 'text-brand-muted hover:text-brand-ink'
                }`}
              >
                For Clients
              </button>
              <button
                type="button"
                onClick={() => setHowItWorksRole('developers')}
                className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  howItWorksRole === 'developers'
                    ? 'bg-brand-primary text-white'
                    : 'text-brand-muted hover:text-brand-ink'
                }`}
              >
                For Developers & Staff
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
            {(howItWorksRole === 'clients' ? clientSteps : developerSteps).map((step) => (
              <div key={step.step} className="bg-white rounded-xl border border-brand-border p-4 space-y-2">
                <div className="text-2xl font-black text-brand-secondary tabular-nums">{step.step}</div>
                <h3 className="text-sm font-bold text-brand-ink">{step.title}</h3>
                <p className="text-xs text-brand-muted leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. ADVANTAGES & PROJECT WORKSPACE TRACKING */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-brand-ink tracking-tight">
            Built for clear scoping and predictable delivery
          </h2>
          <p className="text-sm text-brand-muted mt-2">
            Every project moves from AI-verified brief to tracked workspace execution with escrow accountability.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {advantages.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div key={idx} className="bg-white rounded-2xl border border-brand-border p-6 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-brand-lavender text-brand-primary flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-brand-ink">{item.title}</h3>
                <p className="text-xs text-brand-muted leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Workspace & Trust Overview Banner */}
        <div className="bg-white rounded-2xl border border-brand-border p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-brand-lavender text-brand-primary flex items-center justify-center shrink-0">
              <FolderKanban className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-brand-ink">
                Unified Project Execution & Milestone Tracking
              </h3>
              <p className="text-xs sm:text-sm text-brand-muted max-w-2xl leading-relaxed">
                Track tasks, time logs, file deliverables, revision requests, and escrow releases in real time — backed by DDS Expo verification and full audit records.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Button to="/find-work" variant="outline" size="sm">
                Browse Open Projects
            </Button>
            <Button to="/find-freelancers" variant="primary" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                Explore Developers
            </Button>
          </div>
        </div>
      </section>

      {/* 6. DUAL CTAs */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="dds-gradient-dark text-white rounded-2xl p-8 sm:p-10 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-brand-haze">
                Voice-First Intake
              </span>
              <h3 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Have a project idea? Explain it in 60 seconds.
              </h3>
              <p className="text-sm text-brand-border leading-relaxed">
                Speak naturally in English, Telugu, or Hindi. Approve your AI brief and get matched with available DDS internal specialists or vetted freelancers.
              </p>
            </div>
            <div>
              <Button to="/start-project" variant="outline" size="lg" className="bg-white text-brand-deep border-white hover:bg-brand-lavender" leftIcon={<Mic className="w-4 h-4" />} rightIcon={<ArrowRight className="w-4 h-4" />}>
                  Start Your Project
              </Button>
            </div>
          </div>

          <div className="bg-white border border-brand-border rounded-2xl p-8 sm:p-10 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-brand-primary">
                Talent Network
              </span>
              <h3 className="text-2xl sm:text-3xl font-bold text-brand-ink tracking-tight">
                Receive curated briefs aligned with your stack.
              </h3>
              <p className="text-sm text-brand-muted leading-relaxed">
                Build a verified profile, showcase proven commercial case studies, and deliver structured milestones with escrow protection.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button to="/freelancer/register" variant="primary" size="lg">
                  Join as Developer
              </Button>
              <Button to="/login" variant="outline" size="lg">
                  Staff / Member Sign In
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
