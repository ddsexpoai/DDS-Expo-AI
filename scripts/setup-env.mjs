// Creates a local .env from .env.example with freshly generated security secrets.
// Safe to run more than once: an existing .env is never overwritten.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = process.cwd();
const envPath = path.join(root, '.env');
const examplePath = path.join(root, '.env.example');

if (fs.existsSync(envPath)) {
  console.log('.env already exists — leaving it unchanged.');
  console.log('To use Supabase, add SUPABASE_URL and SUPABASE_SECRET_KEY to .env (see SUPABASE_SETUP.md).');
  process.exit(0);
}
if (!fs.existsSync(examplePath)) {
  console.error('.env.example not found. Run this command from the project folder.');
  process.exit(1);
}

const secret = () => crypto.randomBytes(32).toString('hex');
let text = fs.readFileSync(examplePath, 'utf8');
for (const key of ['JWT_SECRET', 'REFRESH_SECRET', 'FILE_SIGNING_SECRET']) {
  text = text.replace(new RegExp(`^${key}=.*$`, 'm'), `${key}="${secret()}"`);
}
text = text.replace(/^APP_URL=.*$/m, 'APP_URL="http://localhost:3000"');
fs.writeFileSync(envPath, text);

console.log('Created .env with new security secrets.');
console.log('Next: open .env and paste your Gemini key into GEMINI_API_KEY (get one at https://aistudio.google.com/apikey).');
console.log('Optional: add SUPABASE_URL and SUPABASE_SECRET_KEY to keep logins and files in Supabase (see SUPABASE_SETUP.md).');
console.log('Then run "npm run dev" and "npm run check".');
