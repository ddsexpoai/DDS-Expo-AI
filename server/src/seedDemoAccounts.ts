/**
 * npm run seed:demo             reset the demo accounts (admin, customer, two freelancers)
 * npm run seed:demo -- --remove delete them (and their orders and verification records)
 *
 * Demo passwords are public (DEMO_LOGINS.md), so this refuses to run on a production server
 * unless ALLOW_DEMO_ACCOUNTS=true is set for local testing of a production build.
 */
import 'dotenv/config';
import { db } from './models/db';
import {
  createDemoAccounts,
  demoAccountsAllowed,
  ensureDemoAccounts,
  printDemoAccounts,
  removeDemoAccounts,
} from './demo/demoAccounts';
import { supabaseEnabled } from './services/supabase/supabase';

async function main() {
  if (!demoAccountsAllowed()) {
    console.error(
      'Refusing to create demo accounts because NODE_ENV=production.\n' +
        'Demo passwords are public. On a live server, create the first admin with ADMIN_BOOTSTRAP_EMAIL / ADMIN_BOOTSTRAP_PASSWORD instead.\n' +
        'For local testing of a production build only, set ALLOW_DEMO_ACCOUNTS="true" in .env.'
    );
    process.exit(1);
  }

  // Make sure schema, categories and brand settings exist first.
  await db.seedDefaultUsersIfEmpty();

  const removed = await removeDemoAccounts();
  if (process.argv.includes('--remove')) {
    console.log(removed ? `Removed ${removed} demo account(s).` : 'No demo accounts found.');
    process.exit(0);
  }

  await createDemoAccounts();
  await ensureDemoAccounts(); // also copies the logins to Supabase Auth when Supabase is configured
  printDemoAccounts('DDS Expo AI demo accounts are ready (local testing only):');
  if (supabaseEnabled()) console.log('These logins are also saved in Supabase Auth.\n');
  console.log('Remove them any time with: npm run seed:demo -- --remove\n');
  process.exit(0);
}

main().catch((err) => {
  console.error('Demo account setup failed:', err?.message || err);
  process.exit(1);
});
