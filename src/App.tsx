import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';

// Layouts
import { PublicLayout } from './layouts/PublicLayout';

// Public Pages
import { HomePage } from './pages/public/HomePage';
import { HowItWorksPage } from './pages/public/HowItWorksPage';
import { AboutPage } from './pages/public/AboutPage';
import { ContactPage } from './pages/public/ContactPage';
import { ServicesPage } from './pages/public/ServicesPage';
import { OrderServicePage } from './pages/public/OrderServicePage';
import { SpeakNeedPage } from './pages/public/SpeakNeedPage';
import { TrackOrderPage } from './pages/public/TrackOrderPage';
import { MyOrdersLookupPage } from './pages/public/MyOrdersLookupPage';
import { PrivacyPolicyPage, TermsPage } from './pages/public/LegalPages';

// Auth Pages
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterChoicePage } from './pages/auth/RegisterChoicePage';
import { FreelancerRegisterPage } from './pages/auth/FreelancerRegisterPage';
import { SellerRegisterPage } from './pages/auth/SellerRegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { AdminLoginPage } from './pages/auth/AdminLoginPage';

import { SocketProvider } from './context/SocketContext';

// Code-split signed-in pages
const FreelancerOnboardingPage = lazy(() =>
  import('./pages/freelancer/FreelancerOnboardingPage').then((m) => ({ default: m.FreelancerOnboardingPage }))
);
const SellerOnboardingPage = lazy(() =>
  import('./pages/seller/SellerOnboardingPage').then((m) => ({ default: m.SellerOnboardingPage }))
);
const FreelancerHomePage = lazy(() =>
  import('./pages/freelancer/FreelancerHomePage').then((m) => ({ default: m.FreelancerHomePage }))
);
const FreelancerVerificationPage = lazy(() =>
  import('./pages/freelancer/FreelancerVerificationPage').then((m) => ({ default: m.FreelancerVerificationPage }))
);
const CustomerHomePage = lazy(() =>
  import('./pages/customer/CustomerHomePage').then((m) => ({ default: m.CustomerHomePage }))
);
const MyOrdersPage = lazy(() => import('./pages/customer/MyOrdersPage').then((m) => ({ default: m.MyOrdersPage })));
const OrderDetailPage = lazy(() =>
  import('./pages/orders/OrderDetailPage').then((m) => ({ default: m.OrderDetailPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const FreelancerSettingsPage = lazy(() =>
  import('./pages/freelancer/FreelancerSettingsPage').then((m) => ({ default: m.FreelancerSettingsPage }))
);
const SellerSettingsPage = lazy(() =>
  import('./pages/seller/SellerSettingsPage').then((m) => ({ default: m.SellerSettingsPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 bg-white text-brand-ink">
      <div className="w-8 h-8 rounded-full border-2 border-brand-primary border-t-transparent animate-spin" />
      <p className="text-xs font-bold uppercase tracking-widest text-brand-subtle">Loading DDS Expo…</p>
    </div>
  );
}

/** Old category links now open the matching service. */
function LegacyCategoryRedirect() {
  const { slug = '' } = useParams();
  const map: Record<string, string> = {
    'web-development': 'websites_apps',
    'mobile-development': 'websites_apps',
    'design-creative': 'branding',
  };
  return <Navigate to={map[slug] ? `/order/${map[slug]}` : '/services'} replace />;
}

const customer = (el: React.ReactNode) => <ProtectedRoute allowedRoles={['SELLER']}>{el}</ProtectedRoute>;
const freelancer = (el: React.ReactNode) => <ProtectedRoute allowedRoles={['FREELANCER']}>{el}</ProtectedRoute>;
const admin = (el: React.ReactNode) => <ProtectedRoute allowedRoles={['ADMIN']}>{el}</ProtectedRoute>;

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              {/* Public website */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/services" element={<ServicesPage />} />
                <Route path="/order/:category" element={<OrderServicePage />} />
                <Route path="/start" element={<SpeakNeedPage />} />
                <Route path="/how-it-works" element={<HowItWorksPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/track/:number" element={<TrackOrderPage />} />
                <Route path="/my-orders" element={<MyOrdersLookupPage />} />
                <Route path="/privacy" element={<PrivacyPolicyPage />} />
                <Route path="/privacy-policy" element={<Navigate to="/privacy" replace />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/terms-and-conditions" element={<Navigate to="/terms" replace />} />

                {/* Sign in / sign up */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/freelancer/login" element={<LoginPage />} />
                <Route path="/customer/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterChoicePage />} />
                <Route path="/freelancer/register" element={<FreelancerRegisterPage />} />
                <Route path="/customer/register" element={<SellerRegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/admin/login" element={<AdminLoginPage />} />
              </Route>

              {/* Customer */}
              <Route path="/customer/onboarding" element={customer(<SellerOnboardingPage />)} />
              <Route path="/customer/dashboard" element={customer(<CustomerHomePage />)} />
              <Route path="/customer/settings" element={customer(<SellerSettingsPage />)} />
              <Route path="/orders" element={customer(<MyOrdersPage role="seller" />)} />
              <Route path="/orders/:id" element={customer(<OrderDetailPage role="seller" />)} />

              {/* Freelancer */}
              <Route path="/freelancer/onboarding" element={freelancer(<FreelancerOnboardingPage />)} />
              <Route path="/freelancer/dashboard" element={freelancer(<FreelancerHomePage />)} />
              <Route path="/freelancer/orders" element={freelancer(<MyOrdersPage role="freelancer" />)} />
              <Route path="/freelancer/orders/:id" element={freelancer(<OrderDetailPage role="freelancer" />)} />
              <Route path="/freelancer/verification" element={freelancer(<FreelancerVerificationPage />)} />
              <Route path="/freelancer/settings" element={freelancer(<FreelancerSettingsPage />)} />

              {/* Admin portal */}
              <Route path="/admin/dashboard" element={admin(<AdminDashboardPage />)} />
              <Route path="/admin/orders/:id" element={admin(<OrderDetailPage role="admin" />)} />

              {/* Old addresses from earlier versions */}
              <Route path="/start-project" element={<Navigate to="/start" replace />} />
              <Route path="/seller/dashboard" element={<Navigate to="/customer/dashboard" replace />} />
              <Route path="/seller/settings" element={<Navigate to="/customer/settings" replace />} />
              <Route path="/seller/onboarding" element={<Navigate to="/customer/onboarding" replace />} />
              <Route path="/seller/login" element={<Navigate to="/customer/login" replace />} />
              <Route path="/seller/register" element={<Navigate to="/customer/register" replace />} />
              <Route path="/categories" element={<Navigate to="/services" replace />} />
              <Route path="/categories/:slug" element={<LegacyCategoryRedirect />} />
              <Route path="/find-work" element={<Navigate to="/freelancer/dashboard" replace />} />
              <Route path="/find-freelancers" element={<Navigate to="/services" replace />} />
              <Route path="/staff/*" element={<Navigate to="/login" replace />} />
              <Route path="/admin/hr/*" element={<Navigate to="/admin/dashboard" replace />} />

              {/* Anything else goes home */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </SocketProvider>
    </AuthProvider>
  );
}
