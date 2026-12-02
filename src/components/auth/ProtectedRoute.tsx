import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AdminPermission, UserRole } from '../../types/auth';
import { Skeleton } from '../common/Skeleton';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  requiredPermission?: AdminPermission;
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  allowedRoles,
  requiredPermission,
  children,
}) => {
  const { user, isAuthenticated, isLoading, hasPermission } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-brand-surface p-6">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl border border-brand-border space-y-4">
          <div className="flex items-center gap-3">
            <Skeleton className="w-10 h-10 rounded-full" />
            <div className="space-y-2 flex-1">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
          <p className="text-center text-xs text-brand-subtle font-medium pt-2">
            Verifying DDS Expo AI credentials...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    if (user.role === 'FREELANCER') {
      return <Navigate to="/freelancer/dashboard" replace />;
    } else if (user.role === 'SELLER') {
      return <Navigate to="/seller/dashboard" replace />;
    } else if (user.role === 'STAFF') {
      return <Navigate to="/staff/dashboard" replace />;
    } else if (user.role === 'ADMIN') {
      return <Navigate to="/admin/dashboard" replace />;
    }
    return <Navigate to="/" replace />;
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return <>{children}</>;
};
