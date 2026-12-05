import { db } from '../../models/db';
import { UserDocument } from '../../types';
import { comparePassword, hashPassword } from '../../utils/passwordUtils';
import { supabaseEnabled } from '../supabase/supabase';
import { supabaseAuth } from '../supabase/supabaseAuth';

/**
 * Check a user's password.
 * With Supabase: Supabase Auth is the source of truth. If Supabase cannot be reached, the local
 * copy of the hash is used so people can still sign in.
 * Without Supabase: the local bcrypt hash is used.
 */
export async function verifyUserPassword(user: UserDocument, password: string): Promise<boolean> {
  if (supabaseEnabled() && user.supabaseAuthId) {
    const result = await supabaseAuth.verifyPassword(user, password);
    if (result === 'ok') {
      // Keep the local copy in step (e.g. if the password was changed in the Supabase dashboard).
      if (!(await comparePassword(password, user.passwordHash))) {
        db.updateUser(user.id, { passwordHash: await hashPassword(password) });
      }
      return true;
    }
    if (result === 'bad') return false;
    return comparePassword(password, user.passwordHash);
  }
  const ok = await comparePassword(password, user.passwordHash);
  if (ok && supabaseEnabled() && !user.supabaseAuthId) {
    // Account not copied to Supabase yet: copy it now with the password the person just typed.
    supabaseAuth.ensureAccountInBackground(user, password);
  }
  return ok;
}

/**
 * Set a new password everywhere. Supabase is updated first; if that fails the error is thrown and
 * nothing changes, so the two copies never disagree.
 */
export async function setUserPassword(
  user: UserDocument,
  newPassword: string,
  extra: Partial<UserDocument> = {}
): Promise<UserDocument> {
  if (supabaseEnabled()) await supabaseAuth.setPassword(user, newPassword);
  const passwordHash = await hashPassword(newPassword);
  return db.updateUser(user.id, { passwordHash, ...extra });
}
