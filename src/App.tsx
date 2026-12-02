import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';

// Layouts
import { PublicLayout } from './layouts/PublicLayout';

// Public Pages
import { HomePage } from './pages/public/HomePage';
import { FindWorkPage } from './pages/public/FindWorkPage';
import { ProjectDetailsPage } from './pages/public/ProjectDetailsPage';
import { FindFreelancersPage } from './pages/public/FindFreelancersPage';
import { FreelancerProfilePage } from './pages/public/FreelancerProfilePage';
import { SellerProfilePage } from './pages/public/SellerProfilePage';
import { CategoriesPage } from './pages/public/CategoriesPage';
import { CategoryDetailsPage } from './pages/public/CategoryDetailsPage';
import { HowItWorksPage } from './pages/public/HowItWorksPage';
import { AboutPage } from './pages/public/AboutPage';
import { ContactPage } from './pages/public/ContactPage';
import { StartProjectPage } from './pages/public/StartProjectPage';

// Auth Pages
import { LoginPage } from './pages/auth/LoginPage';
import { FreelancerLoginPage } from './pages/auth/FreelancerLoginPage';
import { SellerLoginPage } from './pages/auth/SellerLoginPage';
import { RegisterChoicePage } from './pages/auth/RegisterChoicePage';
import { FreelancerRegisterPage } from './pages/auth/FreelancerRegisterPage';
import { SellerRegisterPage } from './pages/auth/SellerRegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { AdminLoginPage } from './pages/auth/AdminLoginPage';

import { SocketProvider } from './context/SocketContext';

// Code-split Protected Onboarding, Dashboard, HR PDF & Workspace Pages
const FreelancerOnboardingPage = lazy(() =>
  import('./pages/freelancer/FreelancerOnboardingPage').then((m) => ({ default: m.FreelancerOnboardingPage }))
);
const SellerOnboardingPage = lazy(() =>
  import('./pages/seller/SellerOnboardingPage').then((m) => ({ default: m.SellerOnboardingPage }))
);
const FreelancerDashboardPage = lazy(() =>
  import('./pages/freelancer/FreelancerDashboardPage').then((m) => ({ default: m.FreelancerDashboardPage }))
);
const SellerDashboardPage = lazy(() =>
  import('./pages/seller/SellerDashboardPage').then((m) => ({ default: m.SellerDashboardPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const StaffDashboardPage = lazy(() =>
  import('./pages/staff/StaffDashboardPage').then((m) => ({ default: m.StaffDashboardPage }))
);
const HRIdCardCenterPage = lazy(() =>
  import('./pages/admin/HRIdCardCenterPage').then((m) => ({ default: m.HRIdCardCenterPage }))
);
const HROfferLetterCenterPage = lazy(() =>
  import('./pages/admin/HROfferLetterCenterPage').then((m) => ({ default: m.HROfferLetterCenterPage }))
);
const ProjectWorkspacePage = lazy(() =>
  import('./pages/workspace/ProjectWorkspacePage').then((m) => ({ default: m.ProjectWorkspacePage }))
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
      <p className="text-xs font-bold uppercase tracking-widest text-brand-subtle">Loading DDS Expo AI Workspace...</p>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              {/* Public Website Flow */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/start-project" element={<StartProjectPage />} />
                <Route path="/find-work" element={<FindWorkPage />} />
                <Route path="/find-freelancers" element={<FindFreelancersPage />} />
                <Route path="/projects/:id" element={<ProjectDetailsPage />} />
                <Route path="/freelancer/:id" element={<FreelancerProfilePage />} />
                <Route path="/seller/:id" element={<SellerProfilePage />} />
                <Route path="/categories" element={<CategoriesPage />} />
                <Route path="/categories/:slug" element={<CategoryDetailsPage />} />
                <Route path="/how-it-works" element={<HowItWorksPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />

                {/* Auth Public Pages */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/freelancer/login" element={<FreelancerLoginPage />} />
                <Route path="/seller/login" element={<SellerLoginPage />} />
                <Route path="/register" element={<RegisterChoicePage />} />
                <Route path="/freelancer/register" element={<FreelancerRegisterPage />} />
                <Route path="/seller/register" element={<SellerRegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/admin/login" element={<AdminLoginPage />} />
              </Route>

              {/* Shared Project Execution Workspace */}
              <Route
                path="/projects/:id/workspace"
                element={
                  <ProtectedRoute>
                    <ProjectWorkspacePage />
                  </ProtectedRoute>
                }
              />

              {/* Protected Freelancer Flow */}
              <Route
                path="/freelancer/onboarding"
                element={
                  <ProtectedRoute allowedRoles={['FREELANCER']}>
                    <FreelancerOnboardingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/freelancer/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['FREELANCER']}>
                    <FreelancerDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/freelancer/settings"
                element={
                  <ProtectedRoute allowedRoles={['FREELANCER']}>
                    <FreelancerSettingsPage />
                  </ProtectedRoute>
                }
              />

              {/* Protected Internal Staff Flow */}
              <Route
                path="/staff/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['STAFF']}>
                    <StaffDashboardPage />
                  </ProtectedRoute>
                }
              />

              {/* Protected Seller Flow */}
              <Route
                path="/seller/onboarding"
                element={
                  <ProtectedRoute allowedRoles={['SELLER']}>
                    <SellerOnboardingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/seller/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['SELLER']}>
                    <SellerDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/seller/settings"
                element={
                  <ProtectedRoute allowedRoles={['SELLER']}>
                    <SellerSettingsPage />
                  </ProtectedRoute>
                }
              />

              {/* Protected Admin & HR Flow */}
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/hr/id-cards"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']} requiredPermission="HR_READ">
                    <HRIdCardCenterPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/hr/offer-letters"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']} requiredPermission="HR_READ">
                    <HROfferLetterCenterPage />
                  </ProtectedRoute>
                }
              />

              {/* Catch-all redirect to marketplace homepage */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </SocketProvider>
    </AuthProvider>
  );
}
