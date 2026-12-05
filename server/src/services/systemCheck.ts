import fs from 'fs';
import { config } from '../config';
import { db } from '../models/db';
import { sqliteStore } from '../models/sqliteStore';
import { marketStore } from '../models/marketStore';
import { aiProvider } from './ai/aiProvider';
import { explainAiError } from '../controllers/voiceFillController';
import { describeSupabaseError, supabaseAdmin, supabaseEnabled } from './supabase/supabase';
import { fileStorage } from './supabase/fileStorage';
import { TABLES, buildRows, databaseStatus, probeTables, syncNow } from './supabase/database';

export type CheckStatus = 'ok' | 'warn' | 'fail' | 'off';

export interface CheckItem {
  key: string;
  label: string;
  status: CheckStatus;
  detail: string;
  fix?: string;
  ms?: number;
}

/** One second of a quiet tone as 16 kHz mono WAV — enough to prove Gemini accepts our audio format. */
function testWav(): Buffer {
  const rate = 16000;
  const n = rate;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 3000), 44 + i * 2);
  return buf;
}

async function timed<T>(fn: () => Promise<T>): Promise<{ value?: T; error?: unknown; ms: number }> {
  const t = Date.now();
  try {
    const value = await fn();
    return { value, ms: Date.now() - t };
  } catch (error) {
    return { error, ms: Date.now() - t };
  }
}

/**
 * Checks every outside service the site depends on and says, in plain words, what is wrong.
 * Used by the admin portal (System check tab) and by "npm run check".
 */
export async function runSystemCheck(opts: { includeAi?: boolean } = {}): Promise<CheckItem[]> {
  const items: CheckItem[] = [];

  // 1. Database
  try {
    const users = db.listUsers();
    const orders = marketStore.listOrders();
    fs.accessSync(config.dataDir, fs.constants.W_OK);
    items.push({
      key: 'database',
      label: 'Database',
      status: 'ok',
      detail: `${users.length} accounts (${users.filter((u) => u.role === 'SELLER').length} customers, ${users.filter((u) => u.role === 'FREELANCER').length} freelancers, ${users.filter((u) => u.role === 'ADMIN').length} admins), ${orders.length} orders. Stored in ${config.sqlitePath}.`,
    });
  } catch (err) {
    items.push({ key: 'database', label: 'Database', status: 'fail', detail: String((err as Error)?.message || err), fix: 'Make sure the .data folder exists and can be written to.' });
  }

  // Legal pages need the company's details (Admin → Brand Settings)
  {
    const b = sqliteStore.getBrandSettings();
    const missing = [
      !b?.registeredAddress && 'registered address',
      !(b?.supportEmail || b?.supportPhone) && 'support email or phone',
      !(b?.grievanceOfficerName && b?.grievanceOfficerEmail) && 'Grievance Officer name and email',
      !b?.jurisdictionCity && 'courts city',
    ].filter(Boolean) as string[];
    items.push({
      key: 'legal',
      label: 'Privacy Policy & Terms details',
      status: missing.length ? 'warn' : 'ok',
      detail: missing.length
        ? `The legal pages are live, but these company details are still empty: ${missing.join(', ')}.`
        : 'Company details, Grievance Officer and courts city are filled in.',
      fix: missing.length ? 'Fill them in Admin → Brand Settings. Have a lawyer review /privacy and /terms before launch.' : undefined,
    });
  }

  // 2. Supabase Auth (logins)
  if (!supabaseEnabled()) {
    items.push({
      key: 'supabase_auth',
      label: 'Logins in Supabase',
      status: 'off',
      detail: 'Supabase is not connected, so emails and passwords are kept in this server’s database.',
      fix:
        (config.supabase.problems.length ? `${config.supabase.problems.join(' ')} ` : '') +
        'Add SUPABASE_URL and SUPABASE_SECRET_KEY to .env (see SUPABASE_SETUP.md) and restart.',
    });
  } else {
    const r = await timed(async () => {
      const { data, error } = await supabaseAdmin().auth.admin.listUsers({ page: 1, perPage: 1 });
      if (error) throw error;
      return data;
    });
    const users = db.listUsers();
    const linked = users.filter((u) => u.supabaseAuthId).length;
    items.push(
      r.error
        ? {
            key: 'supabase_auth',
            label: 'Logins in Supabase',
            status: 'fail',
            detail: `Supabase Auth could not be reached: ${describeSupabaseError(r.error)}`,
            fix: 'Check SUPABASE_URL (the Project URL) and SUPABASE_SECRET_KEY (a Secret key that starts with sb_secret_, not the publishable key).',
            ms: r.ms,
          }
        : {
            key: 'supabase_auth',
            label: 'Logins in Supabase',
            status: linked === users.length ? 'ok' : 'warn',
            detail: `Connected. ${linked} of ${users.length} accounts are saved in Supabase Auth.${linked < users.length ? ' The rest are copied automatically in the background.' : ''}`,
            ms: r.ms,
          }
    );
  }

  // 3. Supabase Storage (files)
  const files = sqliteStore.listProtectedFiles();
  const inSupabase = files.filter((f) => f.storageBackend === 'supabase').length;
  if (!supabaseEnabled()) {
    items.push({
      key: 'supabase_storage',
      label: 'Files in Supabase',
      status: 'off',
      detail: `Supabase is not configured, so the ${files.length} uploaded files (photos, documents, voice notes) are kept in .data/private_storage on this server.`,
      fix: 'Add SUPABASE_URL and SUPABASE_SECRET_KEY to .env to keep files in Supabase Storage.',
    });
  } else {
    const r = await timed(async () => {
      await fileStorage.ensureBucket();
      const bucket = supabaseAdmin().storage.from(config.supabase.bucket);
      const key = `system-check/check-${Date.now()}.txt`;
      const up = await bucket.upload(key, Buffer.from('DDS Expo storage check'), { contentType: 'text/plain', upsert: true });
      if (up.error) throw up.error;
      const down = await bucket.download(key);
      if (down.error || !down.data) throw down.error || new Error('download returned nothing');
      await bucket.remove([key]);
    });
    items.push(
      r.error
        ? {
            key: 'supabase_storage',
            label: 'Files in Supabase',
            status: 'fail',
            detail: `Upload test failed: ${describeSupabaseError(r.error)}. New files stay on this server until this is fixed.`,
            fix: 'Use a Secret key (sb_secret_…), and make sure Storage is enabled for the project.',
            ms: r.ms,
          }
        : {
            key: 'supabase_storage',
            label: 'Files in Supabase',
            status: inSupabase === files.length ? 'ok' : 'warn',
            detail: `Upload, download and delete work (private bucket "${config.supabase.bucket}"). ${inSupabase} of ${files.length} files are in Supabase.`,
            ms: r.ms,
          }
    );
  }


  // 4. Supabase tables (a copy of every record)
  if (!supabaseEnabled()) {
    items.push({
      key: 'supabase_tables',
      label: 'Records in Supabase tables',
      status: 'off',
      detail: 'Supabase is not connected, so accounts and orders are only in this server’s database.',
      fix: 'Connect Supabase first (see above).',
    });
  } else {
    const r = await timed(async () => {
      const counts: Record<string, number> = {};
      const probe = await probeTables();
      if (probe.error) throw probe.error;
      // Copy anything saved in the last few seconds first, so the counts compare like with like.
      if (databaseStatus().state === 'ok') await syncNow().catch(() => undefined);
      for (const t of TABLES) {
        const { count, error } = await supabaseAdmin().from(t).select('*', { count: 'exact', head: true });
        if (error) throw error;
        counts[t] = count || 0;
      }
      return counts;
    });
    const st = databaseStatus();
    if (r.error) {
      const missing = /PGRST205|42P01|could not find the table|does not exist|schema cache/i.test(describeSupabaseError(r.error));
      items.push({
        key: 'supabase_tables',
        label: 'Records in Supabase tables',
        status: 'fail',
        detail: missing ? 'The tables have not been created in Supabase yet.' : `Could not read the tables: ${describeSupabaseError(r.error)}`,
        fix: missing
          ? 'Supabase → SQL Editor → New query → paste supabase/schema.sql → Run. Or put SUPABASE_DB_URL (Connect → Session pooler) in .env and restart.'
          : 'Check the secret key, then run npm run db:push.',
        ms: r.ms,
      });
    } else {
      const c = r.value || {};
      const local = buildRows();
      const behind = local.filter((t) => (c[t.table] ?? 0) !== new Set(t.rows.map((x) => JSON.stringify(t.key.map((k) => x[k])))).size);
      items.push({
        key: 'supabase_tables',
        label: 'Records in Supabase tables',
        status: behind.length === 0 ? 'ok' : st.state === 'ok' ? 'warn' : 'fail',
        detail:
          `accounts ${c.accounts ?? 0}, orders ${c.orders ?? 0}, order updates ${c.order_updates ?? 0}, verifications ${c.freelancer_verifications ?? 0}, ` +
          `files ${c.files ?? 0}, services ${c.service_packages ?? 0}, notifications ${c.notifications ?? 0}, other records ${c.app_records ?? 0}.` +
          (behind.length ? ` Still copying: ${behind.map((t) => t.table).join(', ')}.` : ' Everything is copied.') +
          (st.lastError ? ` Last error: ${st.lastError}` : ''),
        fix: behind.length ? 'Wait a few seconds and run the check again, or run npm run db:push.' : undefined,
        ms: r.ms,
      });
    }
  }

  // 4. Gemini
  if (!config.integrations.geminiConfigured) {
    items.push({
      key: 'gemini',
      label: 'Gemini (voice to text)',
      status: 'fail',
      detail: 'GEMINI_API_KEY is missing in .env. Customers can still order by tapping, and Chrome/Edge can still write down their words, but forms are not filled automatically.',
      fix: 'Create a key at https://aistudio.google.com/apikey and put it in .env as GEMINI_API_KEY="..." (never in .env.example). Restart the server.',
    });
  } else if (opts.includeAi !== false) {
    const text = await timed(() => aiProvider.generateText('Reply with the single word OK.', 'You are a health check.'));
    items.push(
      text.error
        ? { key: 'gemini_text', label: `Gemini text (${config.aiModel})`, status: 'fail', detail: explainAiError(text.error).message, ms: text.ms }
        : { key: 'gemini_text', label: `Gemini text (${aiProvider['modelName'] || config.aiModel})`, status: 'ok', detail: `Answered in ${(text.ms / 1000).toFixed(1)}s.`, ms: text.ms }
    );
    const audio = await timed(() =>
      aiProvider.quickJson<{ heard: string }>(
        [{ inlineData: { mimeType: 'audio/wav', data: testWav().toString('base64') } }, { text: 'Describe this audio in a few words.' }],
        '{"heard": "string"}',
        'You are a health check.',
        { timeoutMs: 30000 }
      )
    );
    items.push(
      audio.error
        ? {
            key: 'gemini_audio',
            label: `Gemini voice (${config.aiModel})`,
            status: 'fail',
            detail: explainAiError(audio.error, config.aiModel).message,
            ms: audio.ms,
          }
        : {
            key: 'gemini_audio',
            label: `Gemini voice (${(audio.value as { model?: string })?.model || config.aiModel})`,
            status: 'ok',
            detail: `Accepted a WAV voice clip and answered in ${(audio.ms / 1000).toFixed(1)}s.`,
            ms: audio.ms,
          }
    );
  }

  // 5. Sign-in safety
  items.push({
    key: 'secrets',
    label: 'Session secrets',
    status: config.integrations.security.jwtSecretFromEnv && config.integrations.security.refreshSecretFromEnv ? 'ok' : config.isProduction ? 'fail' : 'warn',
    detail:
      config.integrations.security.jwtSecretFromEnv && config.integrations.security.refreshSecretFromEnv
        ? 'Set in .env.'
        : 'Not set in .env: everybody is signed out each time the server restarts.',
    fix: 'Run "npm run setup" (it never overwrites an existing .env), or add JWT_SECRET, REFRESH_SECRET and FILE_SIGNING_SECRET.',
  });

  return items;
}
