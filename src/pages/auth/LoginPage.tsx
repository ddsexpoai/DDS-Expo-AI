import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { BrandLogo } from '../../components/common/BrandLogo';
import { DemoLoginPanel, DemoAccount } from '../../components/auth/DemoLoginPanel';

function homeFor(role: string) {
  return role === 'ADMIN' ? '/admin/dashboard' : role === 'SELLER' ? '/customer/dashboard' : '/freelancer/dashboard';
}

/** One sign-in page for customers and freelancers: the account decides where you go next. */
export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, error, clearError, isLoading } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const fromState = (location.state as any)?.from;
  const from = fromState?.pathname ? `${fromState.pathname}${fromState.search || ''}` : undefined;
  const reason = (location.state as any)?.reason;

  const signIn = async (mail: string, pass: string) => {
    clearError();
    setLocalError(null);
    if (!mail.trim()) {
      setLocalError('Please enter your email address.');
      return;
    }
    if (!pass) {
      setLocalError('Please enter your password.');
      return;
    }
    try {
      const user = await login(mail.trim(), pass);
      // Only return to a page that this kind of account can use.
      const canReturn =
        from && !(user.role === 'FREELANCER' && /^\/(orders|customer|order\/)/.test(from)) && !(user.role === 'SELLER' && from.startsWith('/freelancer'));
      navigate(canReturn ? from! : homeFor(user.role), { replace: true });
    } catch {
      // message shown below
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void signIn(email, password);
  };

  const pickDemo = (a: DemoAccount) => {
    setEmail(a.email);
    setPassword(a.password);
    void signIn(a.email, a.password);
  };

  const shownError = localError || error;

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 sm:px-6 py-12 bg-brand-surface">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2.5">
          <Link to="/" className="inline-flex items-center justify-center group">
            <BrandLogo variant="primary" height={36} />
          </Link>
          <h1 className="text-2xl font-extrabold text-brand-ink tracking-tight">Sign in to DDS Expo</h1>
          <p className="text-sm text-brand-muted">
            {reason === 'order'
              ? 'Sign in to place your order. Your choices are saved.'
              : 'For customers and freelancers. Use the email and password you signed up with.'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-brand-border p-6 sm:p-8 space-y-5 shadow-xs">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="Email Address"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              leftIcon={<Mail className="w-4 h-4" />}
              required
            />

            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              leftIcon={<Lock className="w-4 h-4" />}
              required
            />

            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 text-brand-muted cursor-pointer min-h-11">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={(e) => setShowPassword(e.target.checked)}
                  className="w-4 h-4 rounded accent-brand-primary"
                />
                <span>Show password</span>
              </label>
              <Link to="/forgot-password" className="text-brand-primary hover:text-brand-deep font-medium min-h-11 inline-flex items-center">
                Forgot password?
              </Link>
            </div>

            {shownError && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>{shownError}</span>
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
              Sign in
            </Button>
          </form>

          <div className="pt-4 border-t border-brand-border text-center text-sm text-brand-muted space-y-1">
            <p>New to DDS Expo?</p>
            <p className="flex flex-wrap justify-center gap-x-4 gap-y-1">
              <Link to="/customer/register" state={location.state} className="text-brand-primary font-semibold hover:text-brand-deep min-h-11 inline-flex items-center">
                Create a customer account
              </Link>
              <Link to="/freelancer/register" className="text-brand-primary font-semibold hover:text-brand-deep min-h-11 inline-flex items-center">
                Join as a freelancer
              </Link>
            </p>
          </div>
        </div>

        <DemoLoginPanel only="members" onPick={pickDemo} disabled={isLoading} />

        <p className="text-center text-xs text-brand-muted">
          DDS team member?{' '}
          <Link to="/admin/login" className="font-semibold text-brand-primary">
            Admin sign-in
          </Link>
        </p>
      </div>
    </div>
  );
};
