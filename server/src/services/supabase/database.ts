import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { config } from '../../config';
import { db } from '../../models/db';
import { sqliteStore } from '../../models/sqliteStore';
import { marketStore } from '../../models/marketStore';
import { onDataChanged } from '../../models/changeBus';
import { supabaseAdmin, supabaseEnabled, describeSupabaseError } from './supabase';

/**
 * Supabase tables: a live copy of everything the website saves.
 *
 * The website keeps a fast working copy on its own disk (SQLite) and copies every change into Supabase
 * tables within a few seconds. If the server's disk is ever empty (new computer, new host), the website
 * restores itself from Supabase at start-up.
 *
 *  - Tables are created automatically when SUPABASE_DB_URL is set; otherwise run supabase/schema.sql once
 *    in Supabase → SQL Editor.
 *  - Passwords, sessions and reset tokens are never copied (Supabase Auth keeps the passwords).
 */

export const TABLES = [
  'accounts',
  'customer_profiles',
  'freelancer_profiles',
  'freelancer_verifications',
  'service_packages',
  'orders',
  'order_updates',
  'files',
  'notifications',
  'audit_logs',
  'app_records',
] as const;
export type TableName = (typeof TABLES)[number];

/** Collections that are never copied: secrets, short-lived logins and caches. */
const NEVER_COPY = new Set([
  'sessions',
  'passwordResetTokens',
  'processedWebhooks',
  'apiKeys',
  'webhooks',
  'webhookLogs',
  // built-in defaults of older screens that the website no longer shows
  'categories',
  'faqs',
  'featureFlags',
  'subscriptionPlans',
  'marketplaceApps',
  'skillGraphNodes',
  'skillAssessments',
]);
/** Collections that have their own table. */
const OWN_TABLE: Record<string, TableName> = {
  users: 'accounts',
  sellerProfiles: 'customer_profiles',
  freelancerProfiles: 'freelancer_profiles',
  notifications: 'notifications',
  auditLogs: 'audit_logs',
};
const SECRET_FIELD = /^(password|passwordHash|.*Hash|.*Secret|.*secret|twoFactor.*|.*Token|token|refreshToken|otp.*)$/;

function stripSecrets<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripSecrets) as unknown as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_FIELD.test(k)) continue;
      out[k] = stripSecrets(v);
    }
    return out as T;
  }
  return value;
}

const ts = (v: unknown) => (typeof v === 'string' && v ? v : null);
const str = (v: unknown) => (v === undefined || v === null ? null : String(v));

type Row = Record<string, unknown> & { data: unknown };
interface TableRows {
  table: TableName;
  key: string[];
  rows: Row[];
}

/** Builds every row for every table from the local working copy. */
export function buildRows(): TableRows[] {
  const snap = db.snapshot();
  const out: Record<TableName, Row[]> = Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as Record<TableName, Row[]>;

  for (const u of (snap.users || []) as any[]) {
    const clean = stripSecrets(u);
    out.accounts.push({
      id: u.id,
      email: str(u.email),
      full_name: [u.firstName, u.lastName].filter(Boolean).join(' ') || null,
      phone: str(u.phone),
      role: str(u.role),
      status: u.isSuspended ? 'SUSPENDED' : u.isActive === false ? 'INACTIVE' : 'ACTIVE',
      created_at: ts(u.createdAt),
      updated_at: ts(u.updatedAt),
      data: clean,
    });
  }
  for (const p of (snap.sellerProfiles || []) as any[]) {
    out.customer_profiles.push({
      id: p.id,
      user_id: str(p.userId),
      business_name: str(p.businessName || p.companyName),
      industry: str(p.industry),
      location: str(p.location),
      updated_at: ts(p.updatedAt),
      data: stripSecrets(p),
    });
  }
  for (const p of (snap.freelancerProfiles || []) as any[]) {
    out.freelancer_profiles.push({
      id: p.id,
      user_id: str(p.userId),
      title: str(p.professionalTitle),
      location: str(p.location),
      availability: str(p.availability),
      updated_at: ts(p.updatedAt),
      data: stripSecrets(p),
    });
  }
  for (const n of (snap.notifications || []) as any[]) {
    out.notifications.push({
      id: n.id,
      user_id: str(n.userId),
      type: str(n.type),
      title: str(n.title),
      message: str(n.message),
      is_read: Boolean(n.read),
      created_at: ts(n.createdAt),
      data: n,
    });
  }
  for (const a of (snap.auditLogs || []) as any[]) {
    out.audit_logs.push({
      id: a.id,
      user_id: str(a.userId),
      user_email: str(a.userEmail),
      action: str(a.action),
      created_at: ts(a.createdAt),
      data: stripSecrets(a),
    });
  }
  for (const [collection, value] of Object.entries(snap)) {
    if (NEVER_COPY.has(collection) || OWN_TABLE[collection]) continue;
    if (Array.isArray(value)) {
      value.forEach((item: any, i: number) => {
        const id = String(item?.id ?? item?.key ?? item?.userId ?? i);
        out.app_records.push({ collection, id, updated_at: ts(item?.updatedAt || item?.createdAt), data: stripSecrets(item) });
      });
    } else if (value && typeof value === 'object') {
      out.app_records.push({ collection, id: 'settings', updated_at: ts((value as any).updatedAt), data: stripSecrets(value) });
    }
  }
  const brand = sqliteStore.getBrandSettings();
  if (brand) out.app_records.push({ collection: 'brandSettings', id: 'default', updated_at: ts(brand.updatedAt), data: brand });

  for (const p of marketStore.listPackages(true)) {
    out.service_packages.push({
      id: p.id,
      slug: p.slug,
      title: p.title,
      category: p.category,
      is_active: p.isActive,
      updated_at: ts(p.updatedAt),
      data: p,
    });
  }
  for (const k of marketStore.listKyc()) {
    out.freelancer_verifications.push({
      user_id: k.userId,
      full_name: str(k.fullName),
      phone: str(k.phone),
      city: str(k.city),
      status: k.status,
      submitted_at: ts(k.submittedAt),
      updated_at: ts(k.updatedAt),
      data: k,
    });
  }
  for (const o of marketStore.listOrders()) {
    out.orders.push({
      id: o.id,
      order_number: o.orderNumber,
      status: o.status,
      category: o.category,
      title: str(o.title),
      customer_id: str(o.customerId),
      contact_name: str(o.contact?.name || o.customerName),
      contact_phone: str(o.contact?.phone || o.customerPhone),
      business_name: str(o.contact?.businessName),
      freelancer_id: str(o.freelancerId),
      team_contact_status: str(o.teamContact?.status),
      created_at: ts(o.createdAt),
      updated_at: ts(o.updatedAt),
      data: o,
    });
    for (const e of o.events || []) {
      out.order_updates.push({
        id: `${o.id}:${e.id}`,
        order_id: o.id,
        order_number: o.orderNumber,
        kind: e.type,
        title: str(e.title),
        detail: str(e.detail),
        by_role: str(e.byRole),
        by_name: str(e.byName),
        created_at: ts(e.at),
        data: e,
      });
    }
    for (const m of o.messages || []) {
      out.order_updates.push({
        id: `${o.id}:${m.id}`,
        order_id: o.id,
        order_number: o.orderNumber,
        kind: 'MESSAGE',
        title: str(m.senderName),
        detail: str(m.text),
        by_role: str(m.senderRole),
        by_name: str(m.senderName),
        created_at: ts(m.at),
        data: m,
      });
    }
  }
  for (const f of sqliteStore.listProtectedFiles()) {
    out.files.push({
      id: f.id,
      owner_id: str(f.ownerId),
      scope: f.scope,
      order_id: str(f.orderId),
      original_name: str(f.originalName),
      mime_type: str(f.mimeType),
      size_bytes: f.sizeBytes ?? null,
      storage_backend: f.storageBackend || 'local',
      storage_path: str(f.storagePath),
      created_at: ts(f.createdAt),
      data: f,
    });
  }

  return TABLES.map((table) => ({
    table,
    key: table === 'app_records' ? ['collection', 'id'] : table === 'freelancer_verifications' ? ['user_id'] : ['id'],
    rows: out[table],
  }));
}

const rowKey = (key: string[], row: Record<string, unknown>) => key.map((k) => String(row[k])).join('\u0001');
const hash = (row: unknown) => crypto.createHash('sha1').update(JSON.stringify(row)).digest('hex');

// ---------------------------------------------------------------------------------------------------------
// State

export type MirrorState = 'off' | 'not-configured' | 'starting' | 'tables-missing' | 'ok' | 'error';

const status: {
  state: MirrorState;
  message: string;
  lastSyncAt?: string;
  lastError?: string;
  restored?: boolean;
  createdTables?: boolean;
  counts: Partial<Record<TableName, number>>;
} = { state: 'off', message: 'Not started', counts: {} };

/** What is in Supabase right now, per table: key → hash of the row we last wrote. */
const remote = new Map<TableName, Map<string, string>>();
let syncing = false;
let again = false;
let timer: NodeJS.Timeout | null = null;
let started = false;

export function databaseStatus() {
  return { ...status, counts: { ...status.counts } };
}

function isMissingTable(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | null;
  return Boolean(e && (e.code === 'PGRST205' || e.code === '42P01' || /could not find the table|does not exist|schema cache/i.test(e.message || '')));
}

// ---------------------------------------------------------------------------------------------------------
// Creating the tables

export function schemaSql(): string {
  const file = path.resolve(process.cwd(), 'supabase', 'schema.sql');
  if (!fs.existsSync(file)) throw new Error(`${file} is missing (run the website from the project folder)`);
  return fs.readFileSync(file, 'utf8');
}

/** Creates the tables through the Postgres connection string (SUPABASE_DB_URL). */
export async function createTablesWithConnectionString(dbUrl = config.supabase.dbUrl): Promise<void> {
  const { Client } = await import('pg');
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(dbUrl) || /sslmode=disable/.test(dbUrl);
  const client = new Client({
    connectionString: dbUrl,
    ssl: local ? undefined : { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });
  await client.connect();
  try {
    await client.query(schemaSql());
  } finally {
    await client.end().catch(() => undefined);
  }
}

export function explainConnectionError(err: unknown): string {
  const msg = String((err as Error)?.message || err);
  if (/password authentication failed/i.test(msg))
    return 'The database password in SUPABASE_DB_URL is wrong. Reset it in Supabase → Project Settings → Database, and if it has symbols like @ # / write them URL-encoded (@ = %40, # = %23, / = %2F).';
  if (/ENOTFOUND|getaddrinfo/i.test(msg))
    return 'The database address in SUPABASE_DB_URL was not found. Use the "Session pooler" string from Supabase → Connect (the direct db.… address needs IPv6).';
  if (/ENETUNREACH|EHOSTUNREACH|timeout|ETIMEDOUT/i.test(msg))
    return 'Could not reach the database. Use the "Session pooler" connection string (port 5432 on …pooler.supabase.com) from Supabase → Connect.';
  if (/Tenant or user not found/i.test(msg))
    return 'The user name in SUPABASE_DB_URL is wrong. For the pooler it looks like postgres.<project-id>.';
  return msg;
}

// ---------------------------------------------------------------------------------------------------------
// Reading and writing through the Data API (secret key; ignores Row Level Security)

async function fetchRemoteKeys(table: TableName, key: string[]): Promise<Set<string>> {
  const sb = supabaseAdmin();
  const keys = new Set<string>();
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await sb.from(table).select(key.join(',')).range(from, from + page - 1);
    if (error) throw error;
    for (const r of (data || []) as unknown as Record<string, unknown>[]) keys.add(rowKey(key, r));
    if (!data || data.length < page) break;
  }
  return keys;
}

async function fetchRemoteData(table: TableName, columns = 'data'): Promise<Record<string, unknown>[]> {
  const sb = supabaseAdmin();
  const all: Record<string, unknown>[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await sb.from(table).select(columns).range(from, from + page - 1);
    if (error) throw error;
    all.push(...((data || []) as unknown as Record<string, unknown>[]));
    if (!data || data.length < page) break;
  }
  return all;
}

async function upsert(table: TableName, key: string[], rows: Row[]) {
  const sb = supabaseAdmin();
  for (let i = 0; i < rows.length; i += 300) {
    const { error } = await sb.from(table).upsert(rows.slice(i, i + 300), { onConflict: key.join(',') });
    if (error) throw error;
  }
}

async function removeKeys(table: TableName, key: string[], keys: string[]) {
  const sb = supabaseAdmin();
  if (key.length === 1) {
    for (let i = 0; i < keys.length; i += 100) {
      const { error } = await sb.from(table).delete().in(key[0], keys.slice(i, i + 100));
      if (error) throw error;
    }
    return;
  }
  // composite key (app_records): group by collection
  const groups = new Map<string, string[]>();
  for (const k of keys) {
    const [collection, id] = k.split('\u0001');
    groups.set(collection, [...(groups.get(collection) || []), id]);
  }
  for (const [collection, ids] of groups) {
    for (let i = 0; i < ids.length; i += 100) {
      const { error } = await sb.from(table).delete().eq('collection', collection).in('id', ids.slice(i, i + 100));
      if (error) throw error;
    }
  }
}

/** Copies what changed since the last run (or everything, the first time). */
export async function syncNow(): Promise<{ written: number; removed: number }> {
  if (!supabaseEnabled()) throw new Error('Supabase is not configured');
  if (syncing) {
    again = true;
    return { written: 0, removed: 0 };
  }
  syncing = true;
  let written = 0;
  let removed = 0;
  try {
    for (const { table, key, rows } of buildRows()) {
      let known = remote.get(table);
      if (!known) {
        known = new Map();
        for (const k of await fetchRemoteKeys(table, key)) known.set(k, '');
        remote.set(table, known);
      }
      const seen = new Set<string>();
      const changed: Row[] = [];
      for (const row of rows) {
        const k = rowKey(key, row);
        if (seen.has(k)) continue;
        seen.add(k);
        const h = hash(row);
        if (known.get(k) !== h) changed.push(row);
      }
      if (changed.length) {
        await upsert(table, key, changed);
        for (const row of changed) known.set(rowKey(key, row), hash(row));
        written += changed.length;
      }
      const gone = [...known.keys()].filter((k) => !seen.has(k));
      if (gone.length) {
        await removeKeys(table, key, gone);
        for (const k of gone) known.delete(k);
        removed += gone.length;
      }
      status.counts[table] = seen.size;
    }
    status.state = 'ok';
    status.message = 'Every change is copied to Supabase tables.';
    status.lastSyncAt = new Date().toISOString();
    status.lastError = undefined;
    return { written, removed };
  } catch (err) {
    remote.clear(); // re-read Supabase next time, so nothing is missed
    if (isMissingTable(err)) {
      status.state = 'tables-missing';
      status.message = 'The tables do not exist in Supabase yet.';
    } else {
      status.state = 'error';
      status.message = 'Copying to Supabase failed; it will try again.';
    }
    status.lastError = describeSupabaseError(err);
    throw err;
  } finally {
    syncing = false;
    if (again) {
      again = false;
      schedule(500);
    }
  }
}

function schedule(ms = 1500) {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    syncNow().catch((err) => {
      if (status.state === 'tables-missing') return;
      console.error('[supabase] table copy failed:', describeSupabaseError(err));
    });
  }, ms);
  timer.unref?.();
}

// ---------------------------------------------------------------------------------------------------------
// Restore (empty server, data in Supabase)

function localIsEmpty(): boolean {
  const users = (db.snapshot().users || []) as unknown[];
  return users.length === 0 && marketStore.listOrders().length === 0;
}

export async function restoreFromSupabase(): Promise<{ accounts: number; orders: number }> {
  // Passwords are not in the tables: Supabase Auth checks them (the local copy is filled in at the next sign-in).
  const users = (await fetchRemoteData('accounts')).map((r) => ({ passwordHash: '', ...(r.data as any) }));
  if (users.length === 0) return { accounts: 0, orders: 0 };

  const collections: Record<string, any> = {
    users,
    sellerProfiles: (await fetchRemoteData('customer_profiles')).map((r) => r.data),
    freelancerProfiles: (await fetchRemoteData('freelancer_profiles')).map((r) => r.data),
    notifications: (await fetchRemoteData('notifications')).map((r) => r.data),
    auditLogs: (await fetchRemoteData('audit_logs')).map((r) => r.data),
  };
  const records = await fetchRemoteData('app_records', 'collection,id,data');
  const snap = db.snapshot();
  let brand: any = null;
  for (const r of records) {
    const c = String(r.collection);
    if (c === 'brandSettings') {
      brand = r.data;
      continue;
    }
    if (!(c in snap) || NEVER_COPY.has(c)) continue;
    if (Array.isArray(snap[c])) (collections[c] ||= []).push(r.data);
    else collections[c] = r.data;
  }
  db.replaceCollections(collections);
  if (brand) sqliteStore.saveBrandSettings(brand);

  const pkgs = (await fetchRemoteData('service_packages')).map((r) => r.data as any);
  if (pkgs.length) {
    sqliteStore.db.exec('DELETE FROM service_packages');
    for (const p of pkgs) marketStore.savePackage(p);
  }
  for (const r of await fetchRemoteData('freelancer_verifications')) marketStore.saveKyc(r.data as any, { keepUpdatedAt: true });
  const orders = await fetchRemoteData('orders');
  for (const r of orders) marketStore.saveOrder(r.data as any, { keepUpdatedAt: true });
  for (const r of await fetchRemoteData('files')) sqliteStore.saveProtectedFile(r.data as any);
  return { accounts: users.length, orders: orders.length };
}

// ---------------------------------------------------------------------------------------------------------
// Start-up

export async function startDatabaseMirror(log = console.log): Promise<void> {
  if (!supabaseEnabled()) {
    status.state = 'not-configured';
    status.message = 'Supabase is not configured.';
    return;
  }
  if (!config.supabase.syncTables) {
    status.state = 'off';
    status.message = 'Turned off with SUPABASE_SYNC_TABLES=false.';
    return;
  }
  status.state = 'starting';
  status.message = 'Connecting to Supabase tables…';

  if (config.supabase.dbUrl) {
    try {
      await createTablesWithConnectionString();
      status.createdTables = true;
      log('[supabase] Tables are ready (created or checked through SUPABASE_DB_URL).');
    } catch (err) {
      log(`[supabase] Could not create the tables through SUPABASE_DB_URL: ${explainConnectionError(err)}`);
    }
  }

  // Do the tables exist?
  const probe = await probeTables();
  if (probe.error) {
    if (isMissingTable(probe.error)) {
      status.state = 'tables-missing';
      status.message = 'The tables do not exist in Supabase yet.';
      log(
        '[supabase] The tables are not in your Supabase database yet. Either:\n' +
          '           1) Supabase → SQL Editor → New query → paste the file supabase/schema.sql → Run (the website notices within a minute); or\n' +
          '           2) put SUPABASE_DB_URL (Supabase → Connect → Session pooler) in .env and restart.'
      );
    } else {
      status.state = 'error';
      status.lastError = describeSupabaseError(probe.error);
      status.message = 'Could not read the Supabase tables.';
      log(`[supabase] Could not read the tables: ${status.lastError}`);
    }
    // Keep checking every minute, so the copy starts as soon as the tables exist.
    const retry = setInterval(async () => {
      const again = await probeTables();
      if (!again.error) {
        clearInterval(retry);
        log('[supabase] Tables found — copying all records now.');
        await afterTablesReady(log);
      }
    }, 60_000);
    retry.unref?.();
    return;
  }
  await afterTablesReady(log);
}

/** A plain read of one row from each table (a HEAD request would hide the "table missing" error). */
export async function probeTables(): Promise<{ error: unknown }> {
  for (const t of TABLES) {
    const { error } = await supabaseAdmin().from(t).select('*').limit(1);
    if (error) return { error };
  }
  return { error: null };
}

async function afterTablesReady(log: (m: string) => void) {
  try {
    if (localIsEmpty()) {
      const restored = await restoreFromSupabase();
      if (restored.accounts) {
        status.restored = true;
        log(`[supabase] This server was empty: restored ${restored.accounts} accounts and ${restored.orders} orders from Supabase.`);
      }
    }
    const r = await syncNow();
    log(
      `[supabase] Tables in sync (${r.written} rows written, ${r.removed} removed). ` +
        'See them in Supabase → Table Editor.'
    );
  } catch (err) {
    log(`[supabase] Table copy failed: ${describeSupabaseError(err)}`);
  }
  if (!started) {
    started = true;
    onDataChanged(() => schedule());
    const safety = setInterval(() => schedule(0), 60_000);
    safety.unref?.();
  }
}

/** Waits until pending changes are written (used by scripts before they exit). */
export async function flushDatabaseMirror(): Promise<void> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (status.state !== 'ok' && status.state !== 'starting') return;
  // Let a copy that is already running finish, then copy whatever changed after it.
  for (let i = 0; syncing && i < 150; i++) await new Promise((r) => setTimeout(r, 100));
  await syncNow();
}

/** Deletes every row in every table (reset tool). */
export async function wipeSupabaseTables(): Promise<void> {
  const sb = supabaseAdmin();
  for (const t of TABLES) {
    const col = t === 'app_records' ? 'collection' : t === 'freelancer_verifications' ? 'user_id' : 'id';
    const { error } = await sb.from(t).delete().not(col, 'is', null);
    if (error && !isMissingTable(error)) throw error;
  }
  remote.clear();
}
