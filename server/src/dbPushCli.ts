/**
 * npm run db:push — creates/checks the Supabase tables and copies every record into them now.
 * Prints how many rows each table has, so you can compare with Supabase → Table Editor.
 */
import 'dotenv/config';
import { supabaseEnabled } from './services/supabase/supabase';
import { startDatabaseMirror, syncNow, databaseStatus } from './services/supabase/database';
import { printSupabaseDiagnostics } from './services/startupReport';

async function main() {
  printSupabaseDiagnostics();
  if (!supabaseEnabled()) process.exit(1);
  await startDatabaseMirror((m) => console.log(m));
  const st = databaseStatus();
  if (st.state !== 'ok') {
    console.log(`\nNot copied: ${st.message}${st.lastError ? ` (${st.lastError})` : ''}\n`);
    process.exit(1);
  }
  await syncNow();
  console.log('\nRows in Supabase now:');
  for (const [table, n] of Object.entries(databaseStatus().counts)) console.log(`  ${table.padEnd(26)} ${n}`);
  console.log('\nOpen Supabase → Table Editor to see them.\n');
  process.exit(0);
}
main().catch((err) => {
  console.error(err);
  process.exit(1);
});
