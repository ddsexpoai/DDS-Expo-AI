import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, Settings, LayoutDashboard, Mic } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../common/Button';
import { Avatar } from '../common/Avatar';
import { BrandLogo } from '../common/BrandLogo';

export const Navbar: React.FC = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 12);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setUserDropdownOpen(false);
  }, [location.pathname]);

  const navLinks = [
    { label: 'Home', href: '/' },
    { label: 'Services', href: '/services' },
    { label: 'How It Works', href: '/how-it-works' },
    { label: 'Become a Freelancer', href: '/freelancer/register' },
    { label: 'About', href: '/about' },
    { label: 'Contact', href: '/contact' },
  ];

  const isLinkActive = (href: string) => {
    if (href === '/') return location.pathname === '/';
    return location.pathname.startsWith(href);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const dashboardRoute =
    user?.role === 'ADMIN'
      ? '/admin/dashboard'
      : user?.role === 'SELLER'
      ? '/customer/dashboard'
      : '/freelancer/dashboard';

  const settingsRoute =
    user?.role === 'SELLER'
      ? '/customer/settings'
      : user?.role === 'FREELANCER'
      ? '/freelancer/settings'
      : dashboardRoute;

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-all duration-200 ${
        isScrolled
          ? 'bg-white/95 backdrop-blur-md border-b border-brand-border shadow-xs'
          : 'bg-white border-b border-brand-border'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          <Link
            to="/"
            className="flex items-center shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary"
            aria-label="DDS Expo AI Home"
          >
            <BrandLogo variant="primary" height={34} />
          </Link>

          <nav className="hidden lg:flex items-center gap-6" aria-label="Main navigation">
            {navLinks.map((link) => {
              const active = isLinkActive(link.href);
              return (
                <Link
                  key={link.href}
                  to={link.href}
                  className={`text-[13px] font-semibold tracking-tight transition-colors whitespace-nowrap py-1.5 border-b-2 ${
                    active
                      ? 'text-brand-primary border-brand-primary'
                      : 'text-brand-muted hover:text-brand-deep border-transparent'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            {isAuthenticated && user ? (
              <div className="flex items-center gap-2.5">
                {user.role === 'SELLER' && (
                  <Button to="/start" variant="primary" size="sm" leftIcon={<Mic className="w-3.5 h-3.5" />}>
                    Speak your need
                  </Button>
                )}
                <Button to={dashboardRoute} variant="outline" size="sm" leftIcon={<LayoutDashboard className="w-3.5 h-3.5" />}>
                    Dashboard
                </Button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                    className="flex items-center gap-2 p-1 pr-2 rounded-full hover:bg-brand-lavender border border-transparent hover:border-brand-border transition-colors cursor-pointer"
                  >
                    <Avatar name={`${user.firstName} ${user.lastName}`} src={user.profileImage} size="sm" isOnline />
                    <span className="text-xs font-bold text-brand-ink max-w-[100px] truncate">
                      {user.firstName}
                    </span>
                  </button>

                  {userDropdownOpen && (
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-brand-border py-1.5 z-50">
                      <div className="px-3.5 py-2.5 border-b border-brand-lavender">
                        <p className="text-xs font-bold text-brand-ink truncate">
                          {user.firstName} {user.lastName}
                        </p>
                        <p className="text-[11px] text-brand-muted truncate">{user.email}</p>
                        <span className="inline-block mt-1 text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-brand-lavender text-brand-deep">
                          {user.role === 'SELLER' ? 'Customer' : user.role === 'FREELANCER' ? 'Freelancer' : 'Admin'}
                        </span>
                      </div>

                      <Link
                        to={dashboardRoute}
                        className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-brand-ink hover:bg-brand-surface hover:text-brand-primary"
                      >
                        <LayoutDashboard className="w-4 h-4 text-brand-subtle" />
                        <span>My dashboard</span>
                      </Link>

                      {(user.role === 'SELLER' || user.role === 'FREELANCER') && (
                        <Link
                          to={settingsRoute}
                          className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-brand-ink hover:bg-brand-surface hover:text-brand-primary"
                        >
                          <Settings className="w-4 h-4 text-brand-subtle" />
                          <span>Account Settings</span>
                        </Link>
                      )}

                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full text-left flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <>
                <Button to="/login" variant="ghost" size="sm" className="font-semibold text-brand-ink">
                    Login
                </Button>
                <Button to="/start" variant="primary" size="sm" leftIcon={<Mic className="w-3.5 h-3.5" />}>
                    Speak your need
                </Button>
              </>
            )}
          </div>

          <div className="flex lg:hidden items-center gap-2">
            {(!user || user.role === 'SELLER') && (
              <Button to="/start" variant="primary" size="sm" leftIcon={<Mic className="w-3.5 h-3.5" />}>
                Speak
              </Button>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center text-brand-ink hover:text-brand-primary rounded-lg hover:bg-brand-lavender cursor-pointer"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {mobileMenuOpen && (
        <div id="mobile-navigation" className="lg:hidden bg-white border-b border-brand-border px-4 pt-3 pb-6 space-y-4 shadow-lg">
          {isAuthenticated && user && (
            <div className="p-3 bg-brand-surface rounded-xl flex items-center gap-3 border border-brand-border">
              <Avatar name={`${user.firstName} ${user.lastName}`} src={user.profileImage} size="sm" isOnline />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-brand-ink truncate">
                  {user.firstName} {user.lastName}
                </p>
                <p className="text-[11px] text-brand-muted truncate">
                  {user.email} · {user.role === 'SELLER' ? 'Customer' : user.role === 'FREELANCER' ? 'Freelancer' : 'Admin'}
                </p>
              </div>
            </div>
          )}

          <nav className="flex flex-col space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                className={`px-3.5 py-2.5 min-h-[44px] flex items-center rounded-lg text-sm font-semibold ${
                  isLinkActive(link.href)
                    ? 'bg-brand-lavender text-brand-deep'
                    : 'text-brand-ink hover:bg-brand-surface'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="pt-3 border-t border-brand-border flex flex-col gap-2">
            {isAuthenticated ? (
              <>
                <Button to={dashboardRoute} variant="primary" size="md" className="w-full">
                    Go to Dashboard
                </Button>
                <Button variant="outline" size="md" onClick={handleLogout} className="w-full text-red-600 border-red-200">
                  Log Out
                </Button>
              </>
            ) : (
              <>
                <Button to="/login" variant="outline" size="md" className="w-full">
                    Login
                </Button>
                <Button to="/start" variant="primary" size="md" className="w-full" leftIcon={<Mic className="w-4 h-4" />}>
                    Speak your need
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
