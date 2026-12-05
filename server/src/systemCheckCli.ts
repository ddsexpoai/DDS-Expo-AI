/**
 * npm run check — tests the database, Supabase (logins and files) and Gemini (text and voice),
 * and prints what to fix. Safe to run while the site is running.
 */
import 'dotenv/config';
import { db } from './models/db';
import { runSystemCheck } from './services/systemCheck';

const ICON = { ok: '✔', warn: '!', fail: '✘', off: '–' } as const;

async function main() {
  await db.seedDefaultUsersIfEmpty();
  console.log('\nDDS Expo system check\n');
  const items = await runSystemCheck({ includeAi: true });
  for (const it of items) {
    console.log(`  ${ICON[it.status]} ${it.label}${it.ms !== undefined ? ` (${it.ms} ms)` : ''}`);
    console.log(`      ${it.detail}`);
    if (it.fix && it.status !== 'ok') console.log(`      Fix: ${it.fix}`);
  }
  const failed = items.filter((i) => i.status === 'fail').length;
  console.log(failed ? `\n${failed} problem(s) found.\n` : '\nEverything that is switched on is working.\n');
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('System check crashed:', err?.message || err);
  process.exit(1);
});
