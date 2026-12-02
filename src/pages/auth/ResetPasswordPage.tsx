import React, { useState } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { Lock, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { BrandLogo } from '../../components/common/BrandLogo';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError('Missing reset token. Please request a new link.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword, confirmNewPassword }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to reset password');
      }
      setSuccess(true);
      setTimeout(() => {
        navigate('/login');
      }, 2000);
    } catch (err: unknown) {
      const e = err as Error;
      setError(e.message || 'Error completing password reset.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 sm:px-6 py-12 bg-brand-surface">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2.5">
          <Link to="/" className="inline-flex items-center justify-center">
            <BrandLogo variant="primary" height={34} />
          </Link>
          <h1 className="text-2xl font-extrabold text-brand-ink tracking-tight">
            Set new password
          </h1>
          <p className="text-xs text-brand-muted">
            Please choose a strong, unique password for your account.
          </p>
        </div>

        {error && <Alert type="error" message={error} onDismiss={() => setError(null)} />}

        {success ? (
          <div className="bg-white rounded-2xl border border-brand-border p-8 text-center space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-brand-ink">Password Reset Successful</h2>
            <p className="text-xs text-brand-muted">
              Your password has been updated. Redirecting you to login...
            </p>
            <Button to="/login" variant="primary" size="md" className="w-full">
                Proceed to Sign In
            </Button>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-brand-border p-6 sm:p-8 space-y-5 shadow-xs">
            {!token && (
              <Alert
                type="warning"
                message="No reset token found in URL. Please click the link sent to your email or request a new one."
              />
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="New Password"
                type="password"
                placeholder="Minimum 8 characters with letters & numbers"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                leftIcon={<Lock className="w-4 h-4" />}
                required
              />

              <Input
                label="Confirm New Password"
                type="password"
                placeholder="Re-enter new password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                leftIcon={<Lock className="w-4 h-4" />}
                required
              />

              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full font-semibold"
                isLoading={isSubmitting}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Reset Password & Continue
              </Button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
