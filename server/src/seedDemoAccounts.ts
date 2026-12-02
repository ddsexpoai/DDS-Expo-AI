/**
 * DDS Expo AI — local demo accounts (one per role) for manual testing.
 *
 *   npm run seed:demo            create (or reset) the four demo accounts
 *   npm run seed:demo -- --remove delete them again
 *
 * Safety rules:
 *  - Refuses to run when NODE_ENV=production (unless ALLOW_DEMO_ACCOUNTS=true for local testing).
 *    Demo passwords are public in this file and in DEMO_LOGINS.md, so they must never exist on a live server.
 *  - On a production server, demo logins are rejected unless ALLOW_DEMO_ACCOUNTS=true.
 *  - Runs the same registration / onboarding / HR code paths that real users go through.
 *  - Uses the reserved demo domain @demo.ddsexpoai.ai, so these accounts are easy to find and remove.
 */
import 'dotenv/config';
import { db } from './models/db';
import { sqliteStore } from './models/sqliteStore';
import { hashPassword } from './utils/passwordUtils';
import { registerFreelancer, registerSeller } from './controllers/authController';
import { completeFreelancerOnboarding } from './controllers/freelancerController';
import { completeSellerOnboarding } from './controllers/sellerController';
import { createInternalStaff } from './controllers/hrController';

export const DEMO_ACCOUNTS = {
  admin: { email: 'admin@demo.ddsexpoai.ai', password: 'DemoAdmin@2026!', name: 'Demo Admin' },
  client: { email: 'client@demo.ddsexpoai.ai', password: 'DemoClient@2026', name: 'Demo Client' },
  developer: { email: 'developer@demo.ddsexpoai.ai', password: 'DemoDeveloper@2026', name: 'Demo Developer' },
  staff: { email: 'staff@demo.ddsexpoai.ai', password: 'DemoStaff@2026', name: 'Demo Staff' },
} as const;

type MockResult = { statusCode: number; body: any };

/** Calls an Express controller directly with a minimal request/response pair. */
async function callController(
  handler: (req: any, res: any) => Promise<void> | void,
  body: Record<string, unknown>,
  user?: any
): Promise<MockResult> {
  const result: MockResult = { statusCode: 200, body: null };
  const res: any = {
    status(code: number) {
      result.statusCode = code;
      return res;
    },
    json(payload: any) {
      result.body = payload;
      return res;
    },
    cookie() {
      return res;
    },
    clearCookie() {
      return res;
    },
    setHeader() {
      return res;
    },
  };
  const req: any = {
    body,
    user,
    userId: user?.id,
    params: {},
    query: {},
    headers: { 'user-agent': 'seed-demo-accounts' },
    cookies: {},
    ip: '127.0.0.1',
    get: () => undefined,
  };
  await handler(req, res);
  if (result.statusCode >= 400 || result.body?.success === false) {
    throw new Error(`${handler.name} failed (${result.statusCode}): ${result.body?.message || 'unknown error'}`);
  }
  return result;
}

function removeDemoAccounts(): number {
  const demoEmails = new Set<string>(Object.values(DEMO_ACCOUNTS).map((a) => a.email));
  const users = (db as any).data.users as Array<{ id: string; email: string }>;
  const demoUserIds = new Set(users.filter((u) => demoEmails.has(u.email.toLowerCase())).map((u) => u.id));
  if (demoUserIds.size === 0) return 0;

  const data = (db as any).data;
  data.users = users.filter((u) => !demoUserIds.has(u.id));
  data.freelancerProfiles = data.freelancerProfiles.filter((p: any) => !demoUserIds.has(p.userId));
  data.sellerProfiles = data.sellerProfiles.filter((p: any) => !demoUserIds.has(p.userId));
  if (Array.isArray(data.sessions)) data.sessions = data.sessions.filter((s: any) => !demoUserIds.has(s.userId));
  if (Array.isArray(data.wallets)) data.wallets = data.wallets.filter((w: any) => !demoUserIds.has(w.userId));
  try {
    sqliteStore.db.prepare(`DELETE FROM internal_staff WHERE email = ?`).run(DEMO_ACCOUNTS.staff.email);
  } catch {
    // internal_staff table may not exist yet
  }
  (db as any).persist();
  return demoUserIds.size;
}

async function createDemoAccounts() {
  // 1. Admin (direct, like the bootstrap admin but without the forced password change)
  const adminHash = await hashPassword(DEMO_ACCOUNTS.admin.password);
  const admin = db.createUser({
    firstName: 'Demo',
    lastName: 'Admin',
    email: DEMO_ACCOUNTS.admin.email,
    phone: '9000000001',
    passwordHash: adminHash,
    role: 'ADMIN',
    adminPermissions: ['ALL'],
    mustChangePassword: false,
    isVerified: true,
    isEmailVerified: true,
    isActive: true,
    isSuspended: false,
  } as any);

  // 2. Client (seller) — normal registration + onboarding
  await callController(registerSeller, {
    firstName: 'Demo',
    lastName: 'Client',
    email: DEMO_ACCOUNTS.client.email,
    phone: '9000000002',
    accountType: 'COMPANY',
    businessName: 'Demo Client Co',
    password: DEMO_ACCOUNTS.client.password,
    confirmPassword: DEMO_ACCOUNTS.client.password,
    termsAccepted: true,
  });
  const client = db.findUserByEmail(DEMO_ACCOUNTS.client.email)!;
  await callController(
    completeSellerOnboarding,
    {
      businessName: 'Demo Client Co',
      industry: 'Retail & E-commerce',
      description: 'Demo client account for testing the DDS Expo AI voice intake and project workflow.',
      location: 'Hyderabad, India',
      companySize: '11-50',
      website: '',
    },
    client
  );

  // 3. Developer (freelancer) — normal registration + onboarding
  await callController(registerFreelancer, {
    firstName: 'Demo',
    lastName: 'Developer',
    email: DEMO_ACCOUNTS.developer.email,
    phone: '9000000003',
    password: DEMO_ACCOUNTS.developer.password,
    confirmPassword: DEMO_ACCOUNTS.developer.password,
    termsAccepted: true,
  });
  const developer = db.findUserByEmail(DEMO_ACCOUNTS.developer.email)!;
  await callController(
    completeFreelancerOnboarding,
    {
      professionalTitle: 'Full Stack Developer (React & Node.js)',
      skills: ['React', 'TypeScript', 'Node.js'],
      experienceLevel: 'Expert',
      yearsOfExperience: 6,
      hourlyRate: 1500,
      bio: 'Demo developer account. Builds React and Node.js web applications for small businesses.',
      location: 'Hyderabad, India',
    },
    developer
  );

  // 4. Internal staff — created through the HR controller, then demo password made permanent
  await callController(
    createInternalStaff,
    {
      level: 'inhouse',
      fullName: 'Demo Staff',
      email: DEMO_ACCOUNTS.staff.email,
      designation: 'Frontend Engineer',
      department: 'Engineering',
      joiningDate: new Date().toISOString().split('T')[0],
      skills: ['React', 'TypeScript', 'UI/UX Design'],
      weeklyAvailableHours: 40,
      createLoginAccount: true,
      initialPassword: DEMO_ACCOUNTS.staff.password,
      phone: '9000000004',
    },
    admin
  );
  const staff = db.findUserByEmail(DEMO_ACCOUNTS.staff.email);
  if (staff) db.updateUser(staff.id, { mustChangePassword: false });
}

async function main() {
  if ((process.env.NODE_ENV || '').toLowerCase() === 'production' && process.env.ALLOW_DEMO_ACCOUNTS !== 'true') {
    console.error(
      'Refusing to create demo accounts because NODE_ENV=production.\n' +
        'Demo passwords are public. On a live server, create the first admin with ADMIN_BOOTSTRAP_EMAIL / ADMIN_BOOTSTRAP_PASSWORD instead.\n' +
        'For local testing of a production build only, set ALLOW_DEMO_ACCOUNTS="true" in .env.'
    );
    process.exit(1);
  }

  // Make sure schema, categories, templates and brand settings exist first.
  await db.seedDefaultUsersIfEmpty();

  const removed = removeDemoAccounts();
  if (process.argv.includes('--remove')) {
    console.log(removed ? `Removed ${removed} demo account(s).` : 'No demo accounts found.');
    process.exit(0);
  }

  await createDemoAccounts();

  console.log('\nDDS Expo AI demo accounts are ready (local testing only):\n');
  const rows = [
    ['Role', 'Email', 'Password', 'Sign in at'],
    ['Admin / HR', DEMO_ACCOUNTS.admin.email, DEMO_ACCOUNTS.admin.password, '/admin/login'],
    ['Client', DEMO_ACCOUNTS.client.email, DEMO_ACCOUNTS.client.password, '/login (Client tab)'],
    ['Developer', DEMO_ACCOUNTS.developer.email, DEMO_ACCOUNTS.developer.password, '/login (Freelancer tab)'],
    ['Internal staff', DEMO_ACCOUNTS.staff.email, DEMO_ACCOUNTS.staff.password, '/login (Internal Staff tab)'],
  ];
  const widths = rows[0].map((_, i) => Math.max(...rows.map((r) => r[i].length)));
  rows.forEach((r, idx) => {
    console.log('  ' + r.map((cell, i) => cell.padEnd(widths[i])).join('   '));
    if (idx === 0) console.log('  ' + widths.map((w) => '-'.repeat(w)).join('   '));
  });
  console.log('\nRemove them any time with: npm run seed:demo -- --remove\n');
  process.exit(0);
}

main().catch((err) => {
  console.error('Demo account setup failed:', err?.message || err);
  process.exit(1);
});
