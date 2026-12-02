import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, Lock, Mail, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { BrandLogo } from '../../components/common/BrandLogo';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { adminLogin, error, clearError, isLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setLocalError(null);
    try {
      await adminLogin(email.trim(), password);
      navigate('/admin/dashboard');
    } catch {
      // error handled
    }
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
              <span>Operations &amp; HR Console</span>
            </span>
          </div>
          <h1 className="text-2xl font-black text-brand-ink tracking-tight">
            DDS Expo AI Operations &amp; HR Portal
          </h1>
          <p className="text-xs text-brand-muted">
            Authorized Administration, Matching, HR &amp; Compliance Console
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
          <form onSubmit={handleAdminLogin} className="space-y-4">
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
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              leftIcon={<Lock className="w-4 h-4" />}
              required
            />

            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full font-semibold"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Authenticate to Admin Console
            </Button>
          </form>

          <div className="pt-3 border-t border-brand-border flex items-center justify-between text-xs text-brand-muted">
            <Link to="/login" className="hover:text-brand-primary transition-colors font-medium">
              Portal Login
            </Link>
            <Link to="/" className="hover:text-brand-primary transition-colors font-medium">
              Marketplace Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
