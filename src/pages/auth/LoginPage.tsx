import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { BrandLogo } from '../../components/common/BrandLogo';
import { UserRole } from '../../types/auth';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, error, clearError, isLoading } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('SELLER');
  const [localError, setLocalError] = useState<string | null>(null);

  const fromState = (location.state as any)?.from;
  const from = fromState?.pathname ? `${fromState.pathname}${fromState.search || ''}` : undefined;

  const handleRoleTabChange = (role: UserRole) => {
    setSelectedRole(role);
    clearError();
    setLocalError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setLocalError(null);

    if (!email.trim()) {
      setLocalError('Please enter your account email.');
      return;
    }
    if (!password) {
      setLocalError('Please enter your password.');
      return;
    }

    try {
      const user = await login(email.trim(), password, selectedRole);

      if (from) {
        navigate(from, { replace: true });
      } else if (user.role === 'ADMIN') {
        navigate('/admin/dashboard', { replace: true });
      } else if (user.role === 'STAFF') {
        navigate('/staff/dashboard', { replace: true });
      } else if (user.role === 'SELLER') {
        navigate('/seller/dashboard', { replace: true });
      } else {
        navigate('/freelancer/dashboard', { replace: true });
      }
    } catch {
      // Error state handled by AuthContext
    }
  };

  const roleLabels: Record<UserRole, string> = {
    SELLER: 'Client',
    FREELANCER: 'Freelancer',
    STAFF: 'Internal Staff',
    ADMIN: 'Admin',
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 sm:px-6 py-12 bg-brand-surface">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2.5">
          <Link to="/" className="inline-flex items-center justify-center group">
            <BrandLogo variant="primary" height={36} />
          </Link>
          <h1 className="text-2xl font-extrabold text-brand-ink tracking-tight">
            Sign in to DDS Expo AI
          </h1>
          <p className="text-xs text-brand-muted">
            Select your portal and enter your credentials.
          </p>
        </div>

        {(error || localError) && (
          <Alert
            type="error"
            message={error || localError || ''}
            onDismiss={() => {
              clearError();
              setLocalError(null);
            }}
          />
        )}

        <div className="bg-white rounded-2xl border border-brand-border p-6 sm:p-8 space-y-5 shadow-xs">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-brand-ink block">Workspace Portal</label>
            <div className="grid grid-cols-4 gap-1 p-1 bg-brand-lavender border border-brand-border rounded-lg">
              {(['SELLER', 'FREELANCER', 'STAFF', 'ADMIN'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleRoleTabChange(r)}
                  className={`py-1.5 px-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer truncate ${
                    selectedRole === r
                      ? 'bg-white text-brand-deep font-semibold shadow-xs'
                      : 'text-brand-muted hover:text-brand-ink'
                  }`}
                >
                  {roleLabels[r]}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              leftIcon={<Mail className="w-4 h-4" />}
              required
            />

            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              leftIcon={<Lock className="w-4 h-4" />}
              required
            />

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 text-brand-muted cursor-pointer">
                <input type="checkbox" defaultChecked className="rounded accent-brand-primary text-brand-primary focus:ring-brand-primary" />
                <span>Keep me signed in</span>
              </label>
              <Link
                to="/forgot-password"
                className="text-brand-primary hover:text-brand-deep font-medium"
              >
                Forgot password?
              </Link>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full font-semibold"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Sign In to {roleLabels[selectedRole]} Portal
            </Button>
          </form>

          {(selectedRole === 'SELLER' || selectedRole === 'FREELANCER') && (
            <div className="pt-4 border-t border-brand-border text-center text-xs text-brand-muted">
              New to DDS Expo AI?{' '}
              <Link
                to={selectedRole === 'SELLER' ? '/seller/register' : '/freelancer/register'}
                className="text-brand-primary font-semibold hover:text-brand-deep"
              >
                Create a {selectedRole === 'SELLER' ? 'client' : 'freelancer'} account
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
