import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { BrandLogo } from '../../components/common/BrandLogo';

export const FreelancerLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login, error, clearError, isLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setLocalError(null);
    try {
      await login(email.trim(), password, 'FREELANCER');
      navigate('/freelancer/dashboard');
    } catch {
      // handled
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 sm:px-6 py-12 bg-brand-surface">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2.5">
          <Link to="/" className="inline-flex items-center justify-center">
            <BrandLogo variant="primary" height={34} />
          </Link>
          <div className="block">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200">
              <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
              <span>Freelancer Portal</span>
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-brand-ink tracking-tight">
            Sign in as Freelancer
          </h1>
          <p className="text-xs text-brand-muted">
            Access matched invitations, proposals, workspaces, and milestone earnings.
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
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Freelancer Email"
              type="email"
              placeholder="name@domain.com"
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
                <input type="checkbox" defaultChecked className="rounded accent-brand-primary text-brand-primary" />
                <span>Remember me</span>
              </label>
              <Link to="/forgot-password" className="text-brand-primary hover:text-brand-deep font-medium">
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
              Sign In to Freelancer Workspace
            </Button>
          </form>

          <div className="pt-4 border-t border-brand-border flex items-center justify-between text-xs text-brand-muted">
            <span>New freelancer? <Link to="/freelancer/register" className="text-brand-primary hover:text-brand-deep font-semibold">Join now</Link></span>
            <Link to="/customer/login" className="text-brand-muted hover:text-brand-deep">Customer sign in →</Link>
          </div>
        </div>
      </div>
    </div>
  );
};
