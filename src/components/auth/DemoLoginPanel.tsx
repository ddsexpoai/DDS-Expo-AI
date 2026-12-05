import React, { useEffect, useState } from 'react';
import { FlaskConical, LogIn } from 'lucide-react';

export interface DemoAccount {
  key: string;
  role: string;
  email: string;
  password: string;
  signInAt: string;
}

/**
 * One-click test logins. The server only returns these on a development computer
 * (never on a live site), so this panel stays hidden in production.
 */
export const DemoLoginPanel: React.FC<{
  only?: 'admin' | 'members';
  onPick: (account: DemoAccount) => void;
  disabled?: boolean;
}> = ({ only, onPick, disabled }) => {
  const [accounts, setAccounts] = useState<DemoAccount[]>([]);

  useEffect(() => {
    let alive = true;
    fetch('/api/auth/demo-accounts', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (alive && j?.success && Array.isArray(j.data)) setAccounts(j.data);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const shown = accounts.filter((a) => (only === 'admin' ? a.key === 'admin' : only === 'members' ? a.key !== 'admin' : true));
  if (!shown.length) return null;

  return (
    <section aria-labelledby="demo-logins-h" className="rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50 p-4 space-y-3">
      <h2 id="demo-logins-h" className="text-sm font-extrabold text-amber-900 flex items-center gap-2">
        <FlaskConical className="w-4 h-4" /> Test logins — only shown on this computer
      </h2>
      <div className="grid gap-2">
        {shown.map((a) => (
          <button
            key={a.key}
            type="button"
            disabled={disabled}
            onClick={() => onPick(a)}
            className="min-h-11 w-full text-left rounded-xl bg-white border border-amber-200 px-3 py-2 hover:border-amber-400 flex items-center justify-between gap-2 disabled:opacity-60"
          >
            <span className="min-w-0">
              <span className="block text-sm font-bold text-brand-ink">{a.role}</span>
              <span className="block text-xs text-brand-muted truncate">{a.email}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-900 shrink-0">
              <LogIn className="w-4 h-4" /> Sign in
            </span>
          </button>
        ))}
      </div>
      <p className="text-xs text-amber-900/80">These appear only when the site runs with “npm run dev”. They never appear on the live website.</p>
    </section>
  );
};
