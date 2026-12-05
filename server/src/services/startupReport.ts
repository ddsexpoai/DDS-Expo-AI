import { config } from '../config';
import { db } from '../models/db';

/** Start-up lines that tell the owner what is connected, in plain words. Never prints a secret. */
export function printSupabaseDiagnostics(log = console.log) {
  const sb = config.supabase;
  for (const note of sb.notes) log(`[supabase] ${note}`);
  if (sb.configured) {
    if (!sb.dbUrl) {
      log('[supabase] Optional: add SUPABASE_DB_URL (Supabase → Connect → Session pooler) so the server can create the tables by itself.');
    }
    for (const p of sb.problems) log(`[supabase] ${p}`);
    return;
  }
  log('');
  log('[supabase] NOT CONNECTED — logins, files and records are kept on this computer only (.data folder).');
  if (sb.problems.length === 0) {
    log('[supabase]   Add SUPABASE_URL and SUPABASE_SECRET_KEY to the .env file next to package.json, then restart.');
  }
  for (const p of sb.problems) log(`[supabase]   • ${p}`);
  log(`[supabase]   Folder checked: ${process.cwd()}`);
  log('[supabase]   Run "npm run check" for a full test after fixing .env.');
  log('');
}

export function printAdminStatus(log = console.log) {
  const admins = ((db.snapshot().users || []) as Array<{ role: string; email: string; isActive?: boolean }>).filter(
    (u) => u.role === 'ADMIN'
  );
  if (admins.length === 0) {
    log('');
    log('[admin] There is no admin account yet.');
    if (config.adminBootstrap.email || process.env.ADMIN_BOOTSTRAP_EMAIL) {
      log('[admin]   ADMIN_BOOTSTRAP_EMAIL / ADMIN_BOOTSTRAP_PASSWORD were not accepted:');
      log('[admin]   the email must be valid and the password at least 12 characters (not an example value).');
    } else {
      log('[admin]   Put these two lines in .env and restart:');
      log('[admin]     ADMIN_BOOTSTRAP_EMAIL="you@yourcompany.com"');
      log('[admin]     ADMIN_BOOTSTRAP_PASSWORD="a-strong-password-of-12+-characters"');
    }
    log('');
    return;
  }
  const list = admins.map((a) => a.email).join(', ');
  log(`[admin] Admin account${admins.length > 1 ? 's' : ''}: ${list}. Sign in at /admin/login.`);
}
