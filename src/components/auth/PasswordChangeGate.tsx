import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Modal } from '../common/Modal';
import { Input } from '../common/Input';
import { Button } from '../common/Button';
import { Alert } from '../common/Alert';

/**
 * Blocks every dashboard page while the signed-in account must change its password
 * (bootstrap admin, or a staff login created by HR with an initial password).
 * The server enforces the same rule: until the password is changed, only
 * /api/auth/me, /api/auth/change-password and /api/auth/logout are allowed.
 */
export const PasswordChangeGate: React.FC = () => {
  const { user, refreshSession, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mustChange = Boolean((user as any)?.mustChangePassword);
  if (!mustChange) return null;

  const minLength = user?.role === 'ADMIN' ? 12 : 8;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < minLength) {
      setError(`Your new password must be at least ${minLength} characters long.`);
      return;
    }
    if (!/[a-zA-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError('Your new password must contain at least one letter and one number.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('The new passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      const token = localStorage.getItem('ddsexpo_token');
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({ currentPassword, newPassword, confirmNewPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Unable to change your password. Please try again.');
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      await refreshSession();
    } catch (err: any) {
      setError(err?.message || 'Unable to change your password. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={() => {}}
      hideCloseButton
      title="Change your password to continue"
      description="This account was created with a temporary password. Choose a new password before using the dashboard."
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="p-3 rounded-lg bg-brand-lavender border border-brand-border text-brand-deep flex items-center gap-2">
          <Lock className="w-4 h-4 text-brand-primary shrink-0" aria-hidden="true" />
          <span>
            Use at least {minLength} characters, including a letter and a number. The temporary password stops working
            once you save.
          </span>
        </div>
        {error && <Alert type="error" message={error} onDismiss={() => setError(null)} />}
        <Input
          label="Current (temporary) password"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          required
        />
        <Input
          label={`New password (min ${minLength} characters)`}
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
        />
        <Input
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          value={confirmNewPassword}
          onChange={(e) => setConfirmNewPassword(e.target.value)}
          required
        />
        <div className="flex items-center justify-between gap-2 pt-2">
          <Button type="button" variant="ghost" size="md" onClick={() => logout()}>
            Sign out
          </Button>
          <Button type="submit" variant="primary" size="md" isLoading={saving}>
            Save new password
          </Button>
        </div>
      </form>
    </Modal>
  );
};
