import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { config } from '../../config';

/**
 * Optional Supabase connection (server-side only, uses the service role key).
 *  - Supabase Auth keeps every account's email, phone and password (stored as a bcrypt hash by Supabase).
 *  - Supabase Storage keeps every uploaded file in a private bucket.
 * When SUPABASE_URL / SUPABASE_SECRET_KEY are not set, the site keeps logins and files on this server.
 */

const clientOptions = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { headers: { 'X-Client-Info': 'dds-expo-ai-server' } },
};

let admin: SupabaseClient | null = null;

export function supabaseEnabled(): boolean {
  return config.supabase.configured;
}

/** Server-only client (Secret key) for admin auth calls and storage. Never sent to the browser. */
export function supabaseAdmin(): SupabaseClient {
  if (!config.supabase.configured) throw new Error('Supabase is not configured');
  if (!admin) admin = createClient(config.supabase.url, config.supabase.serviceRoleKey, clientOptions);
  return admin;
}

/** A throw-away client for password sign-in, so a user session never replaces the service key on the admin client. */
export function supabaseSignInClient(): SupabaseClient {
  return createClient(config.supabase.url, config.supabase.serviceRoleKey, clientOptions);
}

export function describeSupabaseError(err: unknown): string {
  const e = err as { message?: string; code?: string; status?: number; statusCode?: string } | null;
  if (!e) return 'Unknown Supabase error';
  const parts = [e.message || String(err)];
  if (e.code) parts.push(`code ${e.code}`);
  if (e.status || e.statusCode) parts.push(`HTTP ${e.status || e.statusCode}`);
  return parts.join(' · ');
}

/** Network or server trouble (as opposed to "wrong password"): we may fall back to the local copy. */
export function isSupabaseUnavailable(err: unknown): boolean {
  const e = err as { name?: string; status?: number; message?: string } | null;
  if (!e) return false;
  if (e.name === 'AuthRetryableFetchError') return true;
  if (typeof e.status === 'number' && (e.status === 0 || e.status >= 500)) return true;
  return /fetch failed|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|network|socket hang up|timeout/i.test(String(e.message || ''));
}
