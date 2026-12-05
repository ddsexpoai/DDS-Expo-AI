/**
 * npm run reset-data — a clean start.
 *
 * Deletes every account, order, verification, notification, uploaded file and log, here and in Supabase
 * (Auth users of this website, Storage bucket files, and table rows). Keeps the service list and the
 * company/brand settings. Then creates the one admin from ADMIN_BOOTSTRAP_EMAIL / ADMIN_BOOTSTRAP_PASSWORD.
 *
 *   npm run reset-data              asks you to type DELETE EVERYTHING
 *   npm run reset-data -- --yes     no question (for scripts)
 */
import 'dotenv/config';
import readline from 'readline';
import fs from 'fs';
import path from 'path';
import { config } from './config';
import { db } from './models/db';
import { sqliteStore } from './models/sqliteStore';
import { marketStore } from './models/marketStore';
import { supabaseEnabled, supabaseAdmin, describeSupabaseError } from './services/supabase/supabase';
import { supabaseAuth } from './services/supabase/supabaseAuth';
import { startDatabaseMirror, wipeSupabaseTables, syncNow, databaseStatus } from './services/supabase/database';
import { printAdminStatus, printSupabaseDiagnostics } from './services/startupReport';

/** Collections that hold configuration, not people's data. They are kept. */
const KEEP = new Set([
  'categories',
  'skills',
  'faqs',
  'platformSettings',
  'platformConfig',
  'featureFlags',
  'subscriptionPlans',
  'marketplaceApps',
  'skillGraphNodes',
  'skillAssessments',
  'badges',
]);
/** SQLite tables that hold configuration. Every other table is emptied. */
const KEEP_TABLES = new Set([
  'app_collections',
  'brand_settings',
  'matching_weights',
  'skill_taxonomy',
  'offer_letter_templates',
  'hr_sequences',
  'service_packages',
]);

async function ask(question: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (a) => (rl.close(), resolve(a.trim()))));
}

async function wipeSupabase() {
  const sb = supabaseAdmin();

  // 1. Auth users created by this website (tagged app = dds-expo-ai) or linked to a local account
  const linked = new Set(
    ((db.snapshot().users || []) as Array<{ supabaseAuthId?: string }>).map((u) => u.supabaseAuthId).filter(Boolean) as string[]
  );
  let deletedUsers = 0;
  for (let page = 1; page < 100; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const users = data?.users || [];
    for (const u of users) {
      if (linked.has(u.id) || (u.app_metadata as any)?.app === 'dds-expo-ai') {
        const { error: delErr } = await sb.auth.admin.deleteUser(u.id);
        if (delErr) console.warn(`  could not delete login ${u.email}: ${describeSupabaseError(delErr)}`);
        else deletedUsers++;
      }
    }
    if (users.length < 200) break;
  }
  console.log(`  Supabase Auth: removed ${deletedUsers} login(s).`);

  // 2. Every file in the private bucket
  let deletedFiles = 0;
  const walk = async (prefix: string): Promise<string[]> => {
    const out: string[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await sb.storage.from(config.supabase.bucket).list(prefix, { limit: 1000, offset });
      if (error) {
        if (/not found/i.test(error.message)) return out;
        throw error;
      }
      for (const item of data || []) {
        const full = prefix ? `${prefix}/${item.name}` : item.name;
        if (item.id) out.push(full);
        else out.push(...(await walk(full)));
      }
      if (!data || data.length < 1000) break;
    }
    return out;
  };
  const files = await walk('');
  for (let i = 0; i < files.length; i += 100) {
    const { error } = await sb.storage.from(config.supabase.bucket).remove(files.slice(i, i + 100));
    if (error) throw error;
    deletedFiles += Math.min(100, files.length - i);
  }
  console.log(`  Supabase Storage: removed ${deletedFiles} file(s) from "${config.supabase.bucket}".`);

  // 3. Table rows
  await wipeSupabaseTables();
  console.log('  Supabase tables: emptied.');
}

function wipeLocal() {
  // Collections
  const snap = db.snapshot();
  const cleared: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(snap)) {
    if (KEEP.has(key)) continue;
    if (Array.isArray(value)) cleared[key] = [];
  }
  db.replaceCollections(cleared);

  // Files on disk
  for (const f of sqliteStore.listProtectedFiles()) {
    try {
      fs.unlinkSync(path.join(config.privateStorageDir, f.storageFilename));
    } catch {
      /* already gone */
    }
  }

  // SQLite tables
  const tables = sqliteStore.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all() as {
    name: string;
  }[];
  for (const { name } of tables) {
    if (KEEP_TABLES.has(name)) continue;
    sqliteStore.db.exec(`DELETE FROM "${name}"`);
  }
  marketStore.wipe();
  console.log('  This computer: accounts, orders, verifications, files and logs removed.');
}

async function main() {
  const yes = process.argv.includes('--yes');
  console.log('\nDDS Expo AI — clean start\n');
  printSupabaseDiagnostics();
  console.log('This deletes ALL accounts, orders, verifications, uploaded files, notifications and logs');
  console.log(`on this computer${supabaseEnabled() ? ' AND in Supabase (logins, bucket files, table rows)' : ''}.`);
  console.log('The service list and your company settings are kept. Then one admin is created from .env.\n');

  if (!config.adminBootstrap.configured) {
    console.log('Stop: ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD (12+ characters) must be in .env first,');
    console.log('otherwise nobody could sign in after the reset. Nothing was deleted.\n');
    process.exit(1);
  }
  if (!yes) {
    const answer = await ask('Type DELETE EVERYTHING to continue: ');
    if (answer !== 'DELETE EVERYTHING') {
      console.log('Cancelled. Nothing was deleted.');
      process.exit(0);
    }
  }

  if (supabaseEnabled()) {
    try {
      await wipeSupabase();
    } catch (err) {
      console.error(`\nSupabase clean-up failed: ${describeSupabaseError(err)}`);
      console.error('Nothing on this computer was deleted. Fix the problem (npm run check) and run this again.\n');
      process.exit(1);
    }
  }
  wipeLocal();

  // One admin from .env
  await db.seedDefaultUsersIfEmpty();
  if (supabaseEnabled()) {
    await supabaseAuth.migrateAll().catch((err) => console.error('  admin login copy to Supabase failed:', err?.message || err));
    await startDatabaseMirror(() => undefined).catch(() => undefined);
    try {
      await syncNow();
      console.log('  Supabase tables: the admin and settings were written.');
    } catch (err) {
      const st = databaseStatus();
      console.log(`  Supabase tables: not written (${st.message}${st.lastError ? ` — ${st.lastError}` : ''}).`);
    }
  }
  console.log('');
  printAdminStatus();
  console.log('\nDone. Start the website with npm run dev. The admin must choose a new password at first sign-in.\n');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
