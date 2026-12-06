// Entry file for hosts that start a plain .js/.mjs file (e.g. Hostinger "Node.js web app": Entry file = server.mjs).
// It runs the TypeScript server (server.ts) through tsx, in production mode unless NODE_ENV says otherwise.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { register } from 'tsx/esm/api';

// Some hosts start the app from another folder. Work from the project folder, so the built website (dist),
// supabase/schema.sql and .data are always found.
const root = path.dirname(fileURLToPath(import.meta.url));
if (process.cwd() !== root) {
  console.log(`[start] working folder was ${process.cwd()} — switching to the project folder ${root}`);
  process.chdir(root);
}

process.env.NODE_ENV ||= 'production';
register();
await import('./server.ts');
