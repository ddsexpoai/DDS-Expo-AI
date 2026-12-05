import fs from 'fs';
import path from 'path';

/**
 * Works out the Supabase settings from the environment and explains, in plain words, why they are not
 * being used. Never prints a secret: only variable names, key types and short hints.
 *
 * Accepted names:
 *   URL:     SUPABASE_URL (also VITE_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_PROJECT_URL)
 *   Secret:  SUPABASE_SECRET_KEY (also SUPABASE_SERVICE_ROLE_KEY, SUPABASE_SERVICE_KEY, SUPABASE_KEY when it is a secret key)
 *   DB:      SUPABASE_DB_URL (also SUPABASE_DATABASE_URL, or DATABASE_URL when it points at Supabase)
 */

export interface SupabaseEnv {
  url: string;
  secretKey: string;
  dbUrl: string;
  configured: boolean;
  problems: string[];
  notes: string[];
}

const URL_NAMES = ['SUPABASE_URL', 'SUPABASE_PROJECT_URL', 'VITE_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'PUBLIC_SUPABASE_URL'];
const SECRET_NAMES = ['SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SERVICE_KEY', 'SUPABASE_SECRET'];
const MAYBE_KEY_NAMES = [
  'SUPABASE_KEY',
  'SUPABASE_API_KEY',
  'SUPABASE_ANON_KEY',
  'SUPABASE_PUBLISHABLE_KEY',
  'VITE_SUPABASE_ANON_KEY',
  'VITE_SUPABASE_KEY',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'VITE_SUPABASE_PUBLISHABLE_KEY',
];
const DB_NAMES = ['SUPABASE_DB_URL', 'SUPABASE_DATABASE_URL', 'SUPABASE_DB_CONNECTION_STRING'];

/** Windows Notepad can save .env with a hidden mark (BOM) in front of the first name. Repair that. */
function repairBomNames() {
  for (const key of Object.keys(process.env)) {
    if (key.charCodeAt(0) === 0xfeff) {
      const clean = key.slice(1);
      if (!process.env[clean]) process.env[clean] = process.env[key];
    }
  }
}

function read(name: string): string {
  let v = (process.env[name] || '').trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1).trim();
  return v;
}

const isPlaceholder = (v: string) => !v || /^(my_|your[_-]|<|xxxx|placeholder|changeme|replace)/i.test(v) || /YOUR[-_]|<.+>/.test(v);

type KeyKind = 'secret' | 'service_role' | 'publishable' | 'anon' | 'unknown';

export function keyKind(key: string): KeyKind {
  if (key.startsWith('sb_secret_')) return 'secret';
  if (key.startsWith('sb_publishable_')) return 'publishable';
  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
      if (payload?.role === 'service_role') return 'service_role';
      if (payload?.role === 'anon') return 'anon';
    } catch {
      /* not a JWT */
    }
  }
  return 'unknown';
}

/** Turns the address people often copy (dashboard link, API link) into the project URL. */
export function normaliseProjectUrl(raw: string): { url: string; note?: string } {
  let v = raw.trim().replace(/\/+$/, '');
  const dash = v.match(/supabase\.com\/dashboard\/project\/([a-z0-9]{10,})/i);
  if (dash) return { url: `https://${dash[1]}.supabase.co`, note: 'SUPABASE_URL was the dashboard link; using the project URL made from it.' };
  if (/^[a-z0-9]{20}$/i.test(v)) return { url: `https://${v}.supabase.co`, note: 'SUPABASE_URL was only the project ID; using the full project URL.' };
  if (/^[a-z0-9-]+\.supabase\.co$/i.test(v)) v = `https://${v}`;
  v = v.replace(/\/(rest|auth|storage)\/v1.*$/i, '');
  return { url: v };
}

export function resolveSupabaseEnv(cwd = process.cwd()): SupabaseEnv {
  repairBomNames();
  const problems: string[] = [];
  const notes: string[] = [];
  let fatal = false;
  const fail = (msg: string) => {
    fatal = true;
    problems.push(msg);
  };

  // URL
  let urlName = URL_NAMES.find((n) => read(n));
  let url = urlName ? read(urlName) : '';
  if (urlName && urlName !== 'SUPABASE_URL') notes.push(`Using ${urlName} as the Supabase project URL (the usual name is SUPABASE_URL).`);
  if (url) {
    const n = normaliseProjectUrl(url);
    url = n.url;
    if (n.note) notes.push(n.note);
  }

  // Secret key
  let secretName = SECRET_NAMES.find((n) => read(n));
  let secretKey = secretName ? read(secretName) : '';
  if (!secretKey) {
    const other = MAYBE_KEY_NAMES.find((n) => read(n));
    if (other) {
      const kind = keyKind(read(other));
      if (kind === 'secret' || kind === 'service_role') {
        secretName = other;
        secretKey = read(other);
        notes.push(`Using ${other} as the Supabase secret key (the usual name is SUPABASE_SECRET_KEY).`);
      } else {
        fail(
          `${other} holds a ${kind === 'unknown' ? 'key of unknown type' : `${kind} key`}. The server needs the SECRET key ` +
            '(starts with sb_secret_…) in SUPABASE_SECRET_KEY. Supabase → Project Settings → API Keys → Secret keys.'
        );
      }
    }
  }

  if (!url && !secretKey) {
    fail('SUPABASE_URL and SUPABASE_SECRET_KEY are not set (or are empty).');
  } else {
    if (!url) fail('SUPABASE_URL is missing. Copy the Project URL (https://<id>.supabase.co) from Supabase → Project Settings → Data API.');
    else if (isPlaceholder(url)) fail('SUPABASE_URL still holds the example value.');
    else if (!/^https?:\/\/[^/\s]+$/i.test(url)) fail('SUPABASE_URL does not look like https://<id>.supabase.co');

    if (!secretKey) fail('SUPABASE_SECRET_KEY is missing.');
    else if (isPlaceholder(secretKey)) fail('SUPABASE_SECRET_KEY still holds the example value.');
    else {
      const kind = keyKind(secretKey);
      if (kind === 'publishable' || kind === 'anon') {
        fail(
          `${secretName} holds the ${kind} key, which is for browsers and cannot manage logins, files or tables. ` +
            'Use the SECRET key (sb_secret_…) from Supabase → Project Settings → API Keys.'
        );
      }
      if (/\s/.test(secretKey)) fail(`${secretName} contains a space or line break. Paste the key again on one line.`);
    }
  }

  // Database connection string (optional: lets the server create the tables by itself)
  let dbName = DB_NAMES.find((n) => read(n));
  let dbUrl = dbName ? read(dbName) : '';
  if (!dbUrl && /supabase\.(co|com)/i.test(read('DATABASE_URL'))) {
    dbName = 'DATABASE_URL';
    dbUrl = read('DATABASE_URL');
  }
  if (dbUrl && (isPlaceholder(dbUrl) || /\[YOUR-PASSWORD\]|YOUR-PASSWORD/i.test(dbUrl))) {
    problems.push(`${dbName} still has [YOUR-PASSWORD] in it. Put your database password there (or leave the line out).`);
    dbUrl = '';
  } else if (dbUrl && !/^postgres(ql)?:\/\//i.test(dbUrl)) {
    problems.push(`${dbName} must start with postgresql:// (copy it from Supabase → Connect → Session pooler).`);
    dbUrl = '';
  }

  const configured = Boolean(url && secretKey) && !fatal;

  // If nothing was found, look at the files to explain why.
  if (!url || !secretKey) {
    problems.push(...explainEnvFiles(cwd));
  }

  return { url: configured ? url : '', secretKey: configured ? secretKey : '', dbUrl, configured, problems, notes };
}

/** Looks for the usual mistakes with the .env file itself. */
export function explainEnvFiles(cwd: string): string[] {
  const out: string[] = [];
  const envPath = path.join(cwd, '.env');
  let names: string[] = [];
  try {
    names = fs.readdirSync(cwd);
  } catch {
    return out;
  }
  const lookalikes = names.filter((n) => n !== '.env' && /^\.env|\.env(\.txt)?$/i.test(n) && n !== '.env.example');
  if (!fs.existsSync(envPath)) {
    out.push(`There is no file named exactly ".env" in ${cwd}.`);
    if (lookalikes.length) out.push(`Found ${lookalikes.map((n) => `"${n}"`).join(', ')} instead. Rename it to .env (Windows may hide ".txt").`);
    return out;
  }
  try {
    const text = fs.readFileSync(envPath, 'utf8');
    const keys = text
      .split(/\r?\n/)
      .map((l) => l.replace(/^﻿/, '').trim())
      .filter((l) => l && !l.startsWith('#') && l.includes('='))
      .map((l) => l.replace(/^export\s+/, '').split('=')[0].trim());
    const supa = keys.filter((k) => /supabase/i.test(k));
    if (supa.length === 0) {
      out.push('Your .env file has no SUPABASE_ lines. Add SUPABASE_URL and SUPABASE_SECRET_KEY to .env (not to .env.example) and restart.');
      try {
        const example = fs.readFileSync(path.join(cwd, '.env.example'), 'utf8');
        if (/SUPABASE_SECRET_KEY\s*=\s*"?sb_secret_/i.test(example) || /SUPABASE_URL\s*=\s*"?https:\/\/[a-z0-9]{20}\.supabase\.co/i.test(example)) {
          out.push('Your real Supabase values seem to be in .env.example. Move them to .env and put the example file back to empty values.');
        }
      } catch {
        /* no example file */
      }
    } else {
      const unknown = supa.filter((k) => ![...URL_NAMES, ...SECRET_NAMES, ...MAYBE_KEY_NAMES, ...DB_NAMES, 'SUPABASE_STORAGE_BUCKET'].includes(k));
      if (unknown.length) out.push(`.env has ${unknown.join(', ')}, which the server does not read. Use SUPABASE_URL and SUPABASE_SECRET_KEY.`);
      const lowerOnly = supa.filter((k) => k !== k.toUpperCase());
      if (lowerOnly.length) out.push(`Names must be in capitals: ${lowerOnly.join(', ')}.`);
    }
    if (lookalikes.length) out.push(`Note: there are also ${lookalikes.map((n) => `"${n}"`).join(', ')} in the folder; only ".env" is read.`);
  } catch {
    /* unreadable */
  }
  return out;
}
