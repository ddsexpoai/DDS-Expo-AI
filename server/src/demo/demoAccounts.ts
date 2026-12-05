/**
 * DDS Expo AI — local demo accounts for manual testing (admin, customer, two freelancers).
 *
 *   npm run dev                  creates any missing demo accounts automatically (development only)
 *   npm run seed:demo            resets the demo accounts
 *   npm run seed:demo -- --remove deletes them
 *
 * Safety rules:
 *  - Refuses to run when NODE_ENV=production (unless ALLOW_DEMO_ACCOUNTS=true for local testing).
 *    Demo passwords are public in this file and in DEMO_LOGINS.md, so they must never exist on a live server.
 *  - On a production server, demo logins are rejected unless ALLOW_DEMO_ACCOUNTS=true.
 *  - Runs the same registration / onboarding / HR code paths that real users go through.
 *  - Uses the reserved demo domain @demo.ddsexpoai.ai, so these accounts are easy to find and remove.
 */
import { db } from '../models/db';
import { sqliteStore } from '../models/sqliteStore';
import { hashPassword, comparePassword } from '../utils/passwordUtils';
import { registerFreelancer, registerSeller } from '../controllers/authController';
import { completeFreelancerOnboarding } from '../controllers/freelancerController';
import { completeSellerOnboarding } from '../controllers/sellerController';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { config } from '../config';
import { marketStore } from '../models/marketStore';
import { fileStorage } from '../services/supabase/fileStorage';
import { supabaseAuth } from '../services/supabase/supabaseAuth';
import { FreelancerKycDocument } from '../types/market';

export const DEMO_ACCOUNTS = {
  admin: { email: 'admin@demo.ddsexpoai.ai', password: 'DemoAdmin@2026!', name: 'Demo Admin' },
  customer: { email: 'customer@demo.ddsexpoai.ai', password: 'DemoCustomer@2026', name: 'Demo Customer' },
  freelancer: { email: 'freelancer@demo.ddsexpoai.ai', password: 'DemoFreelancer@2026', name: 'Demo Freelancer' },
  newFreelancer: { email: 'newfreelancer@demo.ddsexpoai.ai', password: 'DemoNewFreelancer@2026', name: 'Demo New Freelancer' },
} as const;

/** Older demo emails from earlier versions, removed on every run. */
const LEGACY_DEMO_EMAILS = ['client@demo.ddsexpoai.ai', 'developer@demo.ddsexpoai.ai', 'staff@demo.ddsexpoai.ai'];

/** A clearly-labelled placeholder image so the admin verification screen has something to show. */
async function writeDemoDocument(ownerId: string, label: string): Promise<string> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400"><rect width="640" height="400" rx="24" fill="#F3F0FF"/><rect x="16" y="16" width="608" height="368" rx="18" fill="none" stroke="#7C3AED" stroke-width="4" stroke-dasharray="14 10"/><text x="320" y="180" font-family="Arial" font-size="34" font-weight="700" fill="#4C1D95" text-anchor="middle">DEMO — NOT A REAL DOCUMENT</text><text x="320" y="232" font-family="Arial" font-size="26" fill="#6D28D9" text-anchor="middle">${label}</text></svg>`;
  if (!fs.existsSync(config.privateStorageDir)) fs.mkdirSync(config.privateStorageDir, { recursive: true });
  const storageFilename = `demo-${crypto.randomBytes(8).toString('hex')}.svg`;
  fs.writeFileSync(path.join(config.privateStorageDir, storageFilename), svg);
  const id = `file-${crypto.randomUUID().slice(0, 12)}`;
  await fileStorage.store({
    id,
    ownerId,
    scope: 'KYC_DOCUMENT',
    originalName: `${label.toLowerCase().replace(/\s+/g, '-')}.svg`,
    mimeType: 'image/svg+xml',
    sizeBytes: Buffer.byteLength(svg),
    storageFilename,
    createdAt: new Date().toISOString(),
  });
  return id;
}

function demoKyc(userId: string, fullName: string, overrides: Partial<FreelancerKycDocument>): FreelancerKycDocument {
  const now = new Date().toISOString();
  return {
    userId,
    status: 'NOT_SUBMITTED',
    fullName,
    phone: '',
    city: 'Hyderabad',
    state: 'Telangana',
    serviceCategories: [],
    languages: ['Telugu', 'English'],
    experienceYears: 3,
    about: '',
    portfolioLinks: [],
    aadhaarLast4: '0000',
    sampleWorkFileIds: [],
    adminNotes: [],
    history: [],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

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

export async function removeDemoAccounts(): Promise<number> {
  const demoEmails = new Set<string>([...Object.values(DEMO_ACCOUNTS).map((a) => a.email), ...LEGACY_DEMO_EMAILS]);
  const users = (db as any).data.users as Array<{ id: string; email: string }>;
  const demoUserIds = new Set(users.filter((u) => demoEmails.has(u.email.toLowerCase())).map((u) => u.id));
  if (demoUserIds.size === 0) return 0;

  // Remove their Supabase Auth logins too.
  for (const u of users.filter((x) => demoUserIds.has(x.id)) as Array<{ supabaseAuthId?: string; email: string }>) {
    try {
      await supabaseAuth.deleteAccount(u.supabaseAuthId);
    } catch (err) {
      console.warn(`[supabase] could not delete demo login ${u.email}: ${(err as Error)?.message || err}`);
    }
  }

  const data = (db as any).data;
  data.users = users.filter((u) => !demoUserIds.has(u.id));
  data.freelancerProfiles = data.freelancerProfiles.filter((p: any) => !demoUserIds.has(p.userId));
  data.sellerProfiles = data.sellerProfiles.filter((p: any) => !demoUserIds.has(p.userId));
  if (Array.isArray(data.sessions)) data.sessions = data.sessions.filter((s: any) => !demoUserIds.has(s.userId));
  if (Array.isArray(data.wallets)) data.wallets = data.wallets.filter((w: any) => !demoUserIds.has(w.userId));
  try {
    sqliteStore.db.prepare(`DELETE FROM internal_staff WHERE email = ?`).run('staff@demo.ddsexpoai.ai');
  } catch {
    // internal_staff table may not exist yet
  }
  // Their orders, verifications, notifications and uploaded files go too.
  const demoOrders = marketStore
    .listOrders()
    .filter((o) => demoUserIds.has(o.customerId) || (o.freelancerId && demoUserIds.has(o.freelancerId)));
  const demoOrderIds = new Set(demoOrders.map((o) => o.id));
  for (const id of demoUserIds) {
    sqliteStore.db.prepare('DELETE FROM freelancer_kyc WHERE user_id = ?').run(id);
    sqliteStore.db.prepare('DELETE FROM market_orders WHERE customer_id = ? OR freelancer_id = ?').run(id, id);
  }
  for (const f of sqliteStore.listProtectedFiles()) {
    if (demoUserIds.has(f.ownerId) || (f.orderId && demoOrderIds.has(f.orderId))) sqliteStore.deleteProtectedFile(f.id);
  }
  if (Array.isArray(data.notifications)) {
    data.notifications = data.notifications.filter(
      (n: any) => !demoUserIds.has(n.userId) && !(n.entityId && demoOrderIds.has(n.entityId))
    );
  }
  (db as any).persist();
  return demoUserIds.size;
}

export async function createDemoAccounts() {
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

  // 2. Customer — normal registration + onboarding
  await callController(registerSeller, {
    firstName: 'Demo',
    lastName: 'Customer',
    email: DEMO_ACCOUNTS.customer.email,
    phone: '9000000002',
    accountType: 'BUSINESS',
    businessName: 'Demo Sweets & Snacks',
    password: DEMO_ACCOUNTS.customer.password,
    confirmPassword: DEMO_ACCOUNTS.customer.password,
    termsAccepted: true,
  });
  const customer = db.findUserByEmail(DEMO_ACCOUNTS.customer.email)!;
  await callController(
    completeSellerOnboarding,
    {
      businessName: 'Demo Sweets & Snacks',
      industry: 'Retail & E-commerce',
      description: 'Demo customer account for testing DDS Expo orders.',
      location: 'Hyderabad, India',
      companySize: '1-10',
      website: '',
    },
    customer
  );

  // 3. Verified freelancer — registration + onboarding, then verification approved for local testing
  await callController(registerFreelancer, {
    firstName: 'Demo',
    lastName: 'Freelancer',
    email: DEMO_ACCOUNTS.freelancer.email,
    phone: '9000000003',
    password: DEMO_ACCOUNTS.freelancer.password,
    confirmPassword: DEMO_ACCOUNTS.freelancer.password,
    termsAccepted: true,
  });
  const freelancer = db.findUserByEmail(DEMO_ACCOUNTS.freelancer.email)!;
  await callController(
    completeFreelancerOnboarding,
    {
      professionalTitle: 'Graphic Designer & Social Media Marketer',
      skills: ['Graphic Design', 'Social Media Marketing', 'Video Editing'],
      experienceLevel: 'Expert',
      yearsOfExperience: 5,
      hourlyRate: 800,
      bio: 'Demo freelancer account. Designs flyers, reels and runs ads for local businesses.',
      location: 'Hyderabad, India',
    },
    freelancer
  );
  const now = new Date().toISOString();
  marketStore.saveKyc(
    demoKyc(freelancer.id, 'Demo Freelancer', {
      status: 'APPROVED',
      phone: '9000000003',
      serviceCategories: ['FLYERS_DESIGN', 'SOCIAL_MEDIA', 'BRANDING', 'REELS_VIDEO', 'ADS_LEADS', 'WEBSITES_APPS', 'OTHER'],
      experienceYears: 5,
      about: 'Demo freelancer. Verification approved automatically for local testing only.',
      aadhaarFrontFileId: await writeDemoDocument(freelancer.id, 'Aadhaar front'),
      aadhaarBackFileId: await writeDemoDocument(freelancer.id, 'Aadhaar back'),
      selfieFileId: await writeDemoDocument(freelancer.id, 'Selfie'),
      submittedAt: now,
      consentAt: now,
      reviewedAt: now,
      reviewedBy: 'Demo setup',
      history: [{ at: now, byName: 'Demo setup', action: 'Approved', note: 'Demo account — approved for local testing.' }],
    })
  );
  db.updateUser(freelancer.id, { isIdentityVerified: true, isVerified: true });

  // 4. New freelancer waiting in the admin verification queue
  await callController(registerFreelancer, {
    firstName: 'Demo',
    lastName: 'Applicant',
    email: DEMO_ACCOUNTS.newFreelancer.email,
    phone: '9000000004',
    password: DEMO_ACCOUNTS.newFreelancer.password,
    confirmPassword: DEMO_ACCOUNTS.newFreelancer.password,
    termsAccepted: true,
  });
  const applicant = db.findUserByEmail(DEMO_ACCOUNTS.newFreelancer.email)!;
  marketStore.saveKyc(
    demoKyc(applicant.id, 'Demo Applicant', {
      status: 'SUBMITTED',
      phone: '9000000004',
      city: 'Vijayawada',
      state: 'Andhra Pradesh',
      serviceCategories: ['REELS_VIDEO', 'FLYERS_DESIGN'],
      experienceYears: 2,
      about: 'Demo applicant. Edits reels and designs festival posts.',
      aadhaarFrontFileId: await writeDemoDocument(applicant.id, 'Aadhaar front'),
      aadhaarBackFileId: await writeDemoDocument(applicant.id, 'Aadhaar back'),
      selfieFileId: await writeDemoDocument(applicant.id, 'Selfie'),
      submittedAt: now,
      consentAt: now,
      history: [{ at: now, byName: 'Demo Applicant', action: 'Submitted documents' }],
    })
  );
  void admin;
}


export function demoAccountsAllowed(): boolean {
  return (process.env.NODE_ENV || '').toLowerCase() !== 'production' || process.env.ALLOW_DEMO_ACCOUNTS === 'true';
}

export const DEMO_ACCOUNT_ROWS = [
  { key: 'admin', role: 'Admin', email: DEMO_ACCOUNTS.admin.email, password: DEMO_ACCOUNTS.admin.password, signInAt: '/admin/login' },
  { key: 'customer', role: 'Customer', email: DEMO_ACCOUNTS.customer.email, password: DEMO_ACCOUNTS.customer.password, signInAt: '/login' },
  { key: 'freelancer', role: 'Freelancer (verified)', email: DEMO_ACCOUNTS.freelancer.email, password: DEMO_ACCOUNTS.freelancer.password, signInAt: '/login' },
  { key: 'newFreelancer', role: 'Freelancer (awaiting check)', email: DEMO_ACCOUNTS.newFreelancer.email, password: DEMO_ACCOUNTS.newFreelancer.password, signInAt: '/login' },
];

export function printDemoAccounts(title = 'DDS Expo AI demo accounts (this computer only):') {
  console.log(`\n${title}\n`);
  const rows = [['Role', 'Email', 'Password', 'Sign in at'], ...DEMO_ACCOUNT_ROWS.map((r) => [r.role, r.email, r.password, r.signInAt])];
  const widths = rows[0].map((_, i) => Math.max(...rows.map((r) => r[i].length)));
  rows.forEach((r, idx) => {
    console.log('  ' + r.map((cell, i) => cell.padEnd(widths[i])).join('   '));
    if (idx === 0) console.log('  ' + widths.map((w) => '-'.repeat(w)).join('   '));
  });
  console.log('');
}

/**
 * Development only: make sure every demo account exists and has its documented password,
 * so signing in for testing always works. Existing demo orders are kept.
 */
export async function ensureDemoAccounts(): Promise<'created' | 'recreated' | 'ok'> {
  const missing = Object.values(DEMO_ACCOUNTS).filter((a) => !db.findUserByEmail(a.email));
  let state: 'created' | 'recreated' | 'ok' = 'ok';
  if (missing.length === Object.values(DEMO_ACCOUNTS).length) {
    await createDemoAccounts();
    state = 'created';
  } else if (missing.length > 0) {
    await removeDemoAccounts();
    await createDemoAccounts();
    state = 'recreated';
  } else {
    for (const a of Object.values(DEMO_ACCOUNTS)) {
      const u = db.findUserByEmail(a.email)!;
      const patch: Record<string, unknown> = {};
      if (!(await comparePassword(a.password, u.passwordHash))) patch.passwordHash = await hashPassword(a.password);
      if (u.isSuspended || !u.isActive) Object.assign(patch, { isSuspended: false, isActive: true, status: 'ACTIVE' });
      if (u.mustChangePassword) patch.mustChangePassword = false;
      if (Object.keys(patch).length) {
        db.updateUser(u.id, patch as any);
        if (patch.passwordHash) {
          try {
            await supabaseAuth.setPassword(u, a.password);
          } catch {
            // Supabase will be updated at next start
          }
        }
      }
    }
  }
  // Copy demo logins to Supabase Auth with their passwords (no-op without Supabase).
  for (const a of Object.values(DEMO_ACCOUNTS)) {
    const u = db.findUserByEmail(a.email);
    if (u && !u.supabaseAuthId) {
      try {
        await supabaseAuth.ensureAccount(u, a.password);
      } catch (err) {
        console.warn(`[supabase] demo login ${a.email} not copied yet: ${(err as Error)?.message || err}`);
      }
    }
  }
  return state;
}
