import 'dotenv/config';
import http from 'http';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';

// Route handlers
import authRoutes from './server/src/routes/authRoutes';
import freelancerRoutes from './server/src/routes/freelancerRoutes';
import sellerRoutes from './server/src/routes/sellerRoutes';
import adminRoutes from './server/src/routes/adminRoutes';
import projectRoutes from './server/src/routes/projectRoutes';
import proposalRoutes from './server/src/routes/proposalRoutes';
import categoryRoutes from './server/src/routes/categoryRoutes';
import savedProjectRoutes from './server/src/routes/savedProjectRoutes';
import contractRoutes from './server/src/routes/contractRoutes';
import milestoneRoutes from './server/src/routes/milestoneRoutes';
import conversationRoutes from './server/src/routes/conversationRoutes';
import notificationRoutes from './server/src/routes/notificationRoutes';
import reviewRoutes from './server/src/routes/reviewRoutes';
import reportRoutes from './server/src/routes/reportRoutes';
import disputeRoutes from './server/src/routes/disputeRoutes';
import supportRoutes from './server/src/routes/supportRoutes';
import searchRoutes from './server/src/routes/searchRoutes';
import securityRoutes from './server/src/routes/securityRoutes';
import verificationRoutes from './server/src/routes/verificationRoutes';
import aiRoutes from './server/src/routes/aiRoutes';
import automationRoutes from './server/src/routes/automationRoutes';
import organizationRoutes from './server/src/routes/organizationRoutes';
import collaborationRoutes from './server/src/routes/collaborationRoutes';
import reputationRoutes from './server/src/routes/reputationRoutes';
import referralRoutes from './server/src/routes/referralRoutes';
import i18nRoutes from './server/src/routes/i18nRoutes';
import developerRoutes from './server/src/routes/developerRoutes';
import agentRoutes from './server/src/routes/agentRoutes';
import assessmentRoutes from './server/src/routes/assessmentRoutes';
import platformGovernanceRoutes from './server/src/routes/platformGovernanceRoutes';

// DDS Expo AI Core Routes
import fileRoutes from './server/src/routes/fileRoutes';
import intakeRoutes from './server/src/routes/intakeRoutes';
import matchingRoutes from './server/src/routes/matchingRoutes';
import executionRoutes from './server/src/routes/executionRoutes';
import hrRoutes from './server/src/routes/hrRoutes';
import marketRoutes from './server/src/routes/marketRoutes';
import { startOrderSweep } from './server/src/services/market/orderEngine';
import { startDatabaseMirror, flushDatabaseMirror, databaseStatus } from './server/src/services/supabase/database';
import { printSupabaseDiagnostics, printAdminStatus } from './server/src/services/startupReport';
import { supabaseEnabled } from './server/src/services/supabase/supabase';
import { supabaseAuth } from './server/src/services/supabase/supabaseAuth';
import { fileStorage } from './server/src/services/supabase/fileStorage';
import { ensureDemoAccounts, printDemoAccounts, demoAccountsAllowed, DEMO_ACCOUNT_ROWS, removeDemoAccounts } from './server/src/demo/demoAccounts';
import { getPublicBrandSettings } from './server/src/controllers/hrController';
import { getPublicMarketplaceStats } from './server/src/controllers/executionController';

import { db } from './server/src/models/db';
import { config, getIntegrationConfigReport } from './server/src/config';
import { initSocketService } from './server/src/services/socketService';
import { automationService } from './server/src/services/automation/automationService';

async function startServer() {
  const app = express();
  // Behind a hosting proxy (Render, Railway, Nginx) use the visitor's real IP for rate limits and logs.
  const trustProxy = (process.env.TRUST_PROXY || '').trim();
  app.set('trust proxy', trustProxy ? (/^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy === 'true') : config.isProduction ? 1 : false);
  const PORT = config.port;

  // Create HTTP Server for Socket.IO integration
  const httpServer = http.createServer(app);

  // Initialize Realtime WebSocket Service
  initSocketService(httpServer);

  // Body parsing and cookies
  app.use(express.json({ limit: '12mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // Security guard: never expose source-code archives or internal build artifacts
  app.use((req, res, next) => {
    const reqPath = (req.path || '').toLowerCase();
    if (reqPath.startsWith('/assets/aistudio') || reqPath.endsWith('.zip')) {
      res.status(404).json({
        success: false,
        message: 'Resource not found',
        code: 'NOT_FOUND',
      });
      return;
    }
    next();
  });

  // Ensure private storage directory exists (never expose as unauthenticated static dir)
  if (!fs.existsSync(config.privateStorageDir)) {
    fs.mkdirSync(config.privateStorageDir, { recursive: true });
  }

  // Supabase: say exactly what is (or is not) connected, without printing any secret
  printSupabaseDiagnostics();

  // Supabase tables: create/check them and, if this server is empty, restore from Supabase first
  if (supabaseEnabled()) {
    await Promise.race([
      startDatabaseMirror((m) => console.log(m)),
      new Promise((resolve) => setTimeout(resolve, 25_000)),
    ]).catch((err) => console.error('[supabase] table start-up problem:', err?.message || err));
  }

  // Test accounts are only created on request (npm run seed:demo). Otherwise any left over are removed.
  const wantDemo = !config.isProduction && process.env.CREATE_TEST_LOGINS === 'true';
  const keepDemo = wantDemo || process.env.ALLOW_DEMO_ACCOUNTS === 'true';
  if (!keepDemo) {
    const removed = await removeDemoAccounts().catch(() => 0);
    if (removed) console.log(`[accounts] Removed ${removed} old test account(s) and their test orders.`);
  }

  // Ensure SQLite schema, brand settings, and the first admin (ADMIN_BOOTSTRAP_EMAIL / ADMIN_BOOTSTRAP_PASSWORD)
  await db.seedDefaultUsersIfEmpty();
  printAdminStatus();

  // Where logins and uploaded files are kept
  if (supabaseEnabled()) {
    console.log(
      `[supabase] Connected to ${config.supabase.url}. Logins → Supabase Auth, files → private bucket "${config.supabase.bucket}", records → Supabase tables.`
    );
    void (async () => {
      try {
        await fileStorage.ensureBucket();
        console.log('[supabase] Storage bucket ready.');
      } catch (err) {
        console.error('[supabase] Storage problem:', (err as Error)?.message || err, '— files stay on this server until it is fixed.');
      }
      await supabaseAuth.migrateAll().catch((err) => console.error('[supabase] account copy failed:', err?.message || err));
      await fileStorage.migrateLocalFiles().catch((err) => console.error('[supabase] file copy failed:', err?.message || err));
    })();
  }

  if (wantDemo) {
    try {
      const state = await ensureDemoAccounts();
      printDemoAccounts(
        state === 'ok' ? 'Test logins (CREATE_TEST_LOGINS=true, this computer only):' : 'Test logins were created (this computer only):'
      );
    } catch (err) {
      console.error('[demo] could not prepare test logins:', (err as Error)?.message || err);
    }
  }

  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_ACCOUNTS === 'true') {
    console.warn(
      '\n*** WARNING: ALLOW_DEMO_ACCOUNTS=true — demo logins with public passwords are enabled. ' +
        'Use this only for local testing and remove it before deploying. ***\n'
    );
  }

  // Orders: re-match expired requests and auto-complete delivered orders
  startOrderSweep();

  // Trigger initial background sweep on boot
  automationService.runPeriodicSweep().catch((err) => {
    console.warn('Initial automation sweep notice:', err?.message);
  });

  // Public Brand & DB-backed Marketplace Stats
  app.get('/api/brand', getPublicBrandSettings);
  app.get('/api/marketplace/stats', getPublicMarketplaceStats);

  // DDS Expo AI Voice Intake, Matching, Execution, Protected Files & HR Routes
  app.use('/api/files', fileRoutes);
  app.use('/api/intake', intakeRoutes);
  app.use('/api/matching', matchingRoutes);
  app.use('/api/execution', executionRoutes);
  app.use('/api/hr', hrRoutes);
  app.use('/api/market', marketRoutes);
  // No payments on the website: prices and payment are agreed by the DDS team on a call.
  // (The old payment, wallet, withdrawal, invoice, refund and subscription APIs are switched off.)

  // Core Auth & Marketplace Routes
  // Test logins for the sign-in pages: only on this computer in development (never on a live site)
  app.get('/api/auth/demo-accounts', (_req, res) => {
    if (!demoAccountsAllowed()) {
      res.status(404).json({ success: false, message: 'Not found', code: 'NOT_FOUND' });
      return;
    }
    const present = DEMO_ACCOUNT_ROWS.filter((r) => db.findUserByEmail(r.email));
    res.json({ success: true, data: present });
  });
  app.use('/api/auth', authRoutes);
  app.use('/api/freelancers', freelancerRoutes);
  app.use('/api/sellers', sellerRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/proposals', proposalRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/saved-projects', savedProjectRoutes);

  // Financial Routes
  app.use('/api/contracts', contractRoutes);
  app.use('/api/milestones', milestoneRoutes);

  // Communication & Trust Routes
  app.use('/api/conversations', conversationRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/reviews', reviewRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/disputes', disputeRoutes);
  app.use('/api/support', supportRoutes);

  // Verification, Security & Intelligence Routes
  app.use('/api/search', searchRoutes);
  app.use('/api/security', securityRoutes);
  app.use('/api/verification', verificationRoutes);

  // AI & Automation Routes
  app.use('/api/ai', aiRoutes);
  app.use('/api/automation', automationRoutes);

  // Organizations & Growth Routes
  app.use('/api/organizations', organizationRoutes);
  app.use('/api/collaboration', collaborationRoutes);
  app.use('/api/reputation', reputationRoutes);
  app.use('/api/referrals', referralRoutes);
  app.use('/api/i18n', i18nRoutes);

  // Developer Platform & Governance Routes
  app.use('/api/developer', developerRoutes);
  app.use('/api/agents', agentRoutes);
  app.use('/api/assessments', assessmentRoutes);
  app.use('/api/governance', platformGovernanceRoutes);

  // Health and readiness endpoints
  app.get(['/health', '/ready', '/api/health'], (_req, res) => {
    const report = getIntegrationConfigReport();
    res.json({
      status: 'ok',
      service: 'ddsexpoai-core',
      canonicalUrl: config.canonicalUrl,
      environment: report.environment,
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      version: '2.0.0',
      integrations: {
        ai: report.ai,
        audioRetentionDays: report.audioRetentionDays,
        audioSchedulerActive: automationService.getSchedulerStatus().active,
        paymentMode: report.paymentMode,
        emailConfigured: config.integrations.email.configured,
        emailProvider: config.integrations.email.provider,
        smsConfigured: config.integrations.sms.configured,
      },
    });
  });

  // Unknown API addresses get a JSON 404 instead of the website page
  app.use('/api', (_req: express.Request, res: express.Response) => {
    res.status(404).json({ success: false, message: 'Not found', code: 'NOT_FOUND' });
  });

  // Global API error handler
  app.use('/api', (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled API error:', err);
    res.status(500).json({
      success: false,
      message: err.message || 'Internal server error',
      code: err.code || 'INTERNAL_ERROR',
    });
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // The built website (npm run build → dist). Look next to the working folder first, then next to this file.
    const candidates = [path.resolve(process.cwd(), 'dist'), path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'dist')];
    const distPath = candidates.find((p) => fs.existsSync(path.join(p, 'index.html'))) || candidates[0];
    const haveSite = fs.existsSync(path.join(distPath, 'index.html'));
    if (haveSite) {
      console.log(`[start] Serving the website from ${distPath}`);
    } else {
      console.error(
        `[start] ERROR: the built website was not found (looked for dist/index.html in ${candidates.join(' and ')}). ` +
          'The build step did not run: set the build command to "npm run build" and redeploy. The API still works.'
      );
    }
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      if (!haveSite) {
        res
          .status(503)
          .type('text/plain')
          .send('DDS Expo AI: the server is running, but the website files were not built (run "npm run build" during deploy).');
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    const report = getIntegrationConfigReport();
    console.log(`DDS Expo AI full-stack server running on http://0.0.0.0:${PORT} (${report.environment})`);
    console.log(
      `[Config] AI=${report.ai.model} (maxTokens=${report.ai.maxTokens}) | AudioRetention=${report.audioRetentionDays}d | Payments=${report.paymentMode} | Email=${config.integrations.email.provider} | SMS=${config.integrations.sms.configured ? 'CONFIGURED' : 'DISABLED'}`
    );
  });

  // Free hosts (e.g. Render Free) stop the server when idle and wipe its disk. Copy the last changes to the
  // Supabase tables before stopping, so nothing is lost; the next start restores from Supabase.
  let stopping = false;
  const shutdown = async (signal: string) => {
    if (stopping) return;
    stopping = true;
    console.log(`[server] ${signal} received — saving the last changes to Supabase before stopping…`);
    await Promise.race([flushDatabaseMirror().catch(() => undefined), new Promise((r) => setTimeout(r, 20_000))]);
    httpServer.close();
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  const ephemeralHost = Boolean(process.env.RENDER) && !process.env.DATA_DIR;
  if (ephemeralHost) {
    const st = databaseStatus();
    if (st.state !== 'ok') {
      console.warn(
        '[supabase] WARNING: this host has no permanent disk. Until the Supabase tables work, every restart or sleep ' +
          'LOSES all accounts and orders. Run supabase/schema.sql in Supabase → SQL Editor now.'
      );
    } else {
      console.log('[supabase] No permanent disk here: Supabase tables are the permanent copy (restored at every start).');
    }
  }
}

startServer().catch((err) => {
  console.error('Failed to start DDS Expo AI server:', err);
  process.exit(1);
});
