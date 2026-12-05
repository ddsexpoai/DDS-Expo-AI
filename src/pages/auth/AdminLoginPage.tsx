import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, Lock, Mail, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { DemoLoginPanel, DemoAccount } from '../../components/auth/DemoLoginPanel';
import { BrandLogo } from '../../components/common/BrandLogo';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { adminLogin, error, clearError, isLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const signIn = async (mail: string, pass: string) => {
    clearError();
    setLocalError(null);
    if (!mail.trim() || !pass) {
      setLocalError('Please enter the admin email and password.');
      return;
    }
    try {
      await adminLogin(mail.trim(), pass);
      navigate('/admin/dashboard');
    } catch {
      // error shown below
    }
  };

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    void signIn(email, password);
  };

  const pickDemo = (a: DemoAccount) => {
    setEmail(a.email);
    setPassword(a.password);
    void signIn(a.email, a.password);
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 sm:px-6 py-12 bg-brand-surface">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2.5">
          <Link to="/" className="inline-flex items-center justify-center mb-1">
            <BrandLogo variant="primary" height={34} />
          </Link>
          <div className="block">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-deep bg-brand-lavender px-3 py-1 rounded-md border border-brand-border">
              <Shield className="w-3.5 h-3.5 text-brand-primary" />
              <span>DDS team admin portal</span>
            </span>
          </div>
          <h1 className="text-2xl font-black text-brand-ink tracking-tight">
            DDS Expo Admin Portal
          </h1>
          <p className="text-xs text-brand-muted">
            Orders, freelancer verification, customers and settings — DDS team only
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-brand-border p-6 sm:p-8 space-y-5 shadow-xs">
          <form onSubmit={handleAdminLogin} className="space-y-4" noValidate>
            <Input
              label="Administrator Email"
              type="email"
              placeholder="admin@ddsexpoai.ai"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              leftIcon={<Mail className="w-4 h-4" />}
              required
            />

            <Input
              label="Security Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              leftIcon={<Lock className="w-4 h-4" />}
              required
            />

            <label className="flex items-center gap-2 text-sm text-brand-muted cursor-pointer min-h-11">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(e) => setShowPassword(e.target.checked)}
                className="w-4 h-4 rounded accent-brand-primary"
              />
              <span>Show password</span>
            </label>

            {(error || localError) && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>{localError || error}</span>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full font-semibold"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Sign in to admin portal
            </Button>
          </form>

          <div className="pt-3 border-t border-brand-border flex items-center justify-between text-xs text-brand-muted">
            <Link to="/login" className="hover:text-brand-primary transition-colors font-medium">
              Customer / freelancer sign-in
            </Link>
            <Link to="/" className="hover:text-brand-primary transition-colors font-medium">
              Website home
            </Link>
          </div>
        </div>

        <DemoLoginPanel only="admin" onPick={pickDemo} disabled={isLoading} />
      </div>
    </div>
  );
};
