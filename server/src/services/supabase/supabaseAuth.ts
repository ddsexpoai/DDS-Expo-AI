import { db } from '../../models/db';
import { UserDocument } from '../../types';
import { describeSupabaseError, isSupabaseUnavailable, supabaseAdmin, supabaseEnabled, supabaseSignInClient } from './supabase';

/**
 * Keeps every DDS Expo account in Supabase Auth (email, phone, name, role and password).
 * Supabase stores passwords as bcrypt hashes; our existing bcrypt hashes are imported as they are,
 * so nobody has to reset their password. The app keeps a copy of the hash so people can still
 * sign in if Supabase is briefly unreachable.
 */

function metadata(user: UserDocument) {
  return {
    first_name: user.firstName,
    last_name: user.lastName,
    phone: user.phone || null,
    role: user.role === 'SELLER' ? 'customer' : user.role.toLowerCase(),
    app_user_id: user.id,
  };
}

async function findAuthUserIdByEmail(email: string): Promise<string | null> {
  const client = supabaseAdmin();
  const target = email.toLowerCase();
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const users = (data?.users || []) as Array<{ id: string; email?: string }>;
    const hit = users.find((u) => (u.email || '').toLowerCase() === target);
    if (hit) return hit.id;
    if (users.length < 1000) break;
  }
  return null;
}

function alreadyExists(err: unknown): boolean {
  const e = err as { code?: string; message?: string; status?: number } | null;
  return Boolean(
    e &&
      (e.code === 'email_exists' ||
        e.code === 'user_already_exists' ||
        (e.status === 422 && /already/i.test(String(e.message))) ||
        /already been registered|already exists/i.test(String(e.message)))
  );
}

const inFlight = new Map<string, Promise<string | null>>();

export const supabaseAuth = {
  /** Create (or link) the Supabase Auth account for a user. Returns the Supabase user id. */
  async ensureAccount(user: UserDocument, plainPassword?: string): Promise<string | null> {
    if (!supabaseEnabled()) return null;
    if ((user.role as string) === 'STAFF') return null;
    const current = db.findUserById(user.id);
    if (current?.supabaseAuthId) return current.supabaseAuthId;
    const pending = inFlight.get(user.id);
    if (pending) return pending;

    const job = (async () => {
      const client = supabaseAdmin();
      const attrs: Record<string, unknown> = {
        email: user.email.toLowerCase(),
        email_confirm: true,
        user_metadata: metadata(user),
        app_metadata: { app: 'dds-expo-ai', role: metadata(user).role },
      };
      if (plainPassword) attrs.password = plainPassword;
      else if (/^\$2[aby]\$/.test(user.passwordHash || '')) attrs.password_hash = user.passwordHash;

      let authId: string | null = null;
      const { data, error } = await client.auth.admin.createUser(attrs as any);
      if (!error && data?.user?.id) {
        authId = data.user.id;
      } else if (alreadyExists(error)) {
        authId = await findAuthUserIdByEmail(user.email);
        if (authId) {
          const update: Record<string, unknown> = { user_metadata: metadata(user), email_confirm: true };
          if (plainPassword) update.password = plainPassword;
          await client.auth.admin.updateUserById(authId, update as any);
        }
      } else {
        throw error || new Error('Supabase did not return a user');
      }
      if (authId) db.updateUser(user.id, { supabaseAuthId: authId });
      return authId;
    })();

    inFlight.set(user.id, job);
    try {
      return await job;
    } finally {
      inFlight.delete(user.id);
    }
  },

  /** Background version used right after an account is created. Failures are retried at the next start. */
  ensureAccountInBackground(user: UserDocument, plainPassword?: string) {
    if (!supabaseEnabled()) return;
    this.ensureAccount(user, plainPassword).catch((err) => {
      console.warn(`[supabase] could not save account ${user.email} to Supabase yet: ${describeSupabaseError(err)}`);
    });
  },

  /**
   * Check a password against Supabase Auth.
   * 'ok' = correct, 'bad' = wrong password, 'unavailable' = Supabase could not be reached.
   */
  async verifyPassword(user: UserDocument, password: string): Promise<'ok' | 'bad' | 'unavailable'> {
    try {
      const client = supabaseSignInClient();
      const { data, error } = await client.auth.signInWithPassword({ email: user.email.toLowerCase(), password });
      if (!error && data?.user) return 'ok';
      if (error && isSupabaseUnavailable(error)) {
        console.warn(`[supabase] sign-in check unavailable: ${describeSupabaseError(error)}`);
        return 'unavailable';
      }
      return 'bad';
    } catch (err) {
      console.warn(`[supabase] sign-in check failed: ${describeSupabaseError(err)}`);
      return 'unavailable';
    }
  },

  /** Change a password in Supabase Auth (called when the user changes or resets it). */
  async setPassword(user: UserDocument, newPassword: string): Promise<void> {
    if (!supabaseEnabled()) return;
    const fresh = db.findUserById(user.id) || user;
    if (!fresh.supabaseAuthId) {
      await this.ensureAccount(fresh, newPassword);
      return;
    }
    const { error } = await supabaseAdmin().auth.admin.updateUserById(fresh.supabaseAuthId, { password: newPassword });
    if (error) throw error;
  },

  /** Keep name, phone and role up to date in Supabase. */
  async syncProfile(user: UserDocument): Promise<void> {
    if (!supabaseEnabled() || !user.supabaseAuthId) return;
    const { error } = await supabaseAdmin().auth.admin.updateUserById(user.supabaseAuthId, {
      user_metadata: metadata(user),
      ban_duration: user.isSuspended ? '876000h' : 'none',
    } as any);
    if (error) console.warn(`[supabase] profile sync failed for ${user.email}: ${describeSupabaseError(error)}`);
  },

  async deleteAccount(supabaseAuthId: string | undefined): Promise<void> {
    if (!supabaseEnabled() || !supabaseAuthId) return;
    const { error } = await supabaseAdmin().auth.admin.deleteUser(supabaseAuthId);
    if (error && (error as { status?: number }).status !== 404) throw error;
  },

  /** Copy every account that is not yet in Supabase (existing users keep their passwords). */
  async migrateAll(): Promise<{ created: number; failed: number }> {
    if (!supabaseEnabled()) return { created: 0, failed: 0 };
    let created = 0;
    let failed = 0;
    for (const user of db.listUsers()) {
      if (user.supabaseAuthId) continue;
      try {
        if (await this.ensureAccount(user)) created++;
      } catch (err) {
        failed++;
        console.warn(`[supabase] account ${user.email} not copied: ${describeSupabaseError(err)}`);
      }
    }
    if (created || failed) console.log(`[supabase] accounts copied to Supabase Auth: ${created}${failed ? `, failed: ${failed}` : ''}`);
    return { created, failed };
  },
};

// Every new account (sign-up, first admin, demo accounts) is copied to Supabase Auth as well.
db.onUserCreated = (user) => supabaseAuth.ensureAccountInBackground(user);
