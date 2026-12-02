import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Search,
  FileText,
  Briefcase,
  CheckCircle,
  MessageSquare,
  DollarSign,
  FolderKanban,
  Settings,
  PlusCircle,
  Users,
  CreditCard,
  Layers,
  FileCheck,
  Shield,
  Menu,
  X,
  ArrowLeft,
  ChevronRight,
  LogOut,
  Building2,
  Crown,
  Gift,
  Bot,
  Code,
  Award,
  Activity,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from '../components/common/Avatar';
import { BrandLogo } from '../components/common/BrandLogo';
import { PasswordChangeGate } from '../components/auth/PasswordChangeGate';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

export interface DashboardLayoutProps {
  role: 'freelancer' | 'seller' | 'staff' | 'admin';
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ role, children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const freelancerNav: NavItem[] = [
    { label: 'Dashboard', href: '/freelancer/dashboard', icon: LayoutDashboard },
    { label: 'Find Projects', href: '/find-work', icon: Search },
    { label: 'My Proposals', href: '/freelancer/dashboard?tab=proposals', icon: FileText },
    { label: 'Contracts & Workspace', href: '/freelancer/dashboard?tab=contracts', icon: Briefcase },
    { label: 'AI Agent Assistant', href: '/freelancer/dashboard?tab=ai-agents', icon: Bot },
    { label: 'Skill Tests & Badges', href: '/freelancer/dashboard?tab=skills', icon: Award },
    { label: 'Developer & API', href: '/freelancer/dashboard?tab=developer', icon: Code },
    { label: 'Teams & Agencies', href: '/freelancer/dashboard?tab=teams', icon: Building2 },
    { label: 'Plans & Membership', href: '/freelancer/dashboard?tab=membership', icon: Crown },
    { label: 'Refer & Earn', href: '/freelancer/dashboard?tab=rewards', icon: Gift },
    { label: 'Messages', href: '/freelancer/dashboard?tab=messages', icon: MessageSquare },
    { label: 'Wallet & Earnings', href: '/freelancer/dashboard?tab=earnings', icon: DollarSign },
    { label: 'Trust & Reputation', href: '/freelancer/dashboard?tab=trust', icon: Shield },
    { label: 'Settings', href: '/freelancer/settings', icon: Settings },
  ];

  const sellerNav: NavItem[] = [
    { label: 'Dashboard', href: '/seller/dashboard', icon: LayoutDashboard },
    { label: 'Start with Voice AI', href: '/start-project', icon: Bot },
    { label: 'My Projects', href: '/seller/dashboard?tab=projects', icon: Briefcase },
    { label: 'Find Developers', href: '/find-freelancers', icon: Users },
    { label: 'Review Proposals', href: '/seller/dashboard?tab=proposals', icon: FileText },
    { label: 'Contracts & Escrow', href: '/seller/dashboard?tab=contracts', icon: CreditCard },
    { label: 'Organization & Teams', href: '/seller/dashboard?tab=teams', icon: Building2 },
    { label: 'Plans & Subscriptions', href: '/seller/dashboard?tab=membership', icon: Crown },
    { label: 'Messages', href: '/seller/dashboard?tab=messages', icon: MessageSquare },
    { label: 'Business Verification', href: '/seller/dashboard?tab=verification', icon: Shield },
    { label: 'Settings', href: '/seller/settings', icon: Settings },
  ];

  const staffNav: NavItem[] = [
    { label: 'Staff Portal', href: '/staff/dashboard', icon: LayoutDashboard },
    { label: 'Browse Marketplace', href: '/find-work', icon: Search },
    { label: 'Start Client Intake', href: '/start-project', icon: PlusCircle },
  ];

  const adminNav: NavItem[] = [
    { label: 'Overview & Users', href: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Internal Staff Directory', href: '/admin/dashboard?tab=staff', icon: Users },
    { label: 'Matching & Skills', href: '/admin/dashboard?tab=matching', icon: Award },
    { label: 'ID Card Center', href: '/admin/hr/id-cards', icon: CreditCard },
    { label: 'Offer Letters', href: '/admin/hr/offer-letters', icon: FileCheck },
    { label: 'Portfolio Queue', href: '/admin/dashboard?tab=portfolio', icon: CheckCircle },
    { label: 'Projects & Moderation', href: '/admin/dashboard?tab=projects', icon: FolderKanban },
    { label: 'Brand & AI Settings', href: '/admin/dashboard?tab=brand', icon: Settings },
    { label: 'AI Orchestrator', href: '/admin/dashboard?tab=ai-agents', icon: Bot },
    { label: 'Developer Ecosystem', href: '/admin/dashboard?tab=developer', icon: Code },
    { label: 'Platform Health', href: '/admin/dashboard?tab=governance', icon: Activity },
    { label: 'Categories', href: '/admin/dashboard?tab=categories', icon: Layers },
  ];

  const currentNav =
    role === 'admin'
      ? adminNav
      : role === 'seller'
      ? sellerNav
      : role === 'staff'
      ? staffNav
      : freelancerNav;

  const displayName = user ? `${user.firstName} ${user.lastName}` : 'DDS Expo AI User';
  const currentSectionLabel = (() => {
    const here = location.pathname + location.search;
    const match = currentNav.find((item) => item.href === here);
    if (match) return match.label;
    const pathMatch = currentNav.find((item) => item.href === location.pathname);
    return pathMatch ? pathMatch.label : 'Overview';
  })();
  const roleBadge = user?.role || role.toUpperCase();

  return (
    <div className="min-h-screen bg-brand-surface text-brand-ink flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-brand-ink/50 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-brand-deep text-brand-border flex flex-col transition-transform duration-200 ease-in-out lg:translate-x-0 border-r border-brand-primary/40 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-white/15 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-light rounded">
            <BrandLogo variant="white" height={30} />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-brand-border hover:text-white p-1.5 rounded-lg"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-white/15 bg-black/15">
          <div className="flex items-center gap-3">
            <Avatar name={displayName} src={user?.profileImage} size="sm" isOnline />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">{displayName}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[10px] uppercase tracking-wider font-semibold text-brand-lavender bg-white/15 px-1.5 py-0.5 rounded border border-white/15">
                  {roleBadge}
                </span>
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {currentNav.map((item) => {
            const currentUrl = location.pathname + location.search;
            const isMatch =
              currentUrl === item.href ||
              (location.pathname === item.href && !location.search && !item.href.includes('?'));
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                to={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg transition-colors group ${
                  isMatch
                    ? 'bg-brand-lavender text-brand-deep font-semibold shadow-2xs'
                    : 'text-brand-border hover:text-white hover:bg-white/10'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isMatch ? 'text-brand-primary' : 'text-brand-light group-hover:text-white'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </div>
                {item.badge && (
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                      isMatch ? 'bg-brand-primary text-white' : 'bg-white/15 text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/15 bg-black/15 space-y-1">
          <Link
            to="/"
            className="flex items-center gap-2 px-3 py-2 text-xs text-brand-border hover:text-white rounded-lg hover:bg-white/10 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Marketplace</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-rose-200 hover:text-white rounded-lg hover:bg-rose-500/20 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 lg:pl-64 bg-white">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-brand-border px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 text-brand-ink hover:text-brand-primary rounded-lg hover:bg-brand-lavender"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="lg:hidden">
              <BrandLogo variant="compact" height={26} />
            </div>
            <div className="hidden sm:flex items-center gap-2 text-xs text-brand-muted">
              <span className="capitalize font-semibold text-brand-ink">{role} Workspace</span>
              <ChevronRight className="w-3.5 h-3.5 text-brand-lilac" />
              <span className="text-brand-muted">{currentSectionLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-brand-muted font-medium hidden md:inline">
              Signed in as <strong className="text-brand-ink">{displayName}</strong>
            </span>

            <button
              type="button"
              onClick={handleLogout}
              className="p-2 text-brand-muted hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto bg-white">
          {children}
        </main>
        <PasswordChangeGate />
      </div>
    </div>
  );
};
