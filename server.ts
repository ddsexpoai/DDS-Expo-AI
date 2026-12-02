import 'dotenv/config';
import http from 'http';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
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
import paymentRoutes from './server/src/routes/paymentRoutes';
import contractRoutes from './server/src/routes/contractRoutes';
import milestoneRoutes from './server/src/routes/milestoneRoutes';
import walletRoutes from './server/src/routes/walletRoutes';
import withdrawalRoutes from './server/src/routes/withdrawalRoutes';
import invoiceRoutes from './server/src/routes/invoiceRoutes';
import refundRoutes from './server/src/routes/refundRoutes';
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
import subscriptionRoutes from './server/src/routes/subscriptionRoutes';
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
import { getPublicBrandSettings } from './server/src/controllers/hrController';
import { getPublicMarketplaceStats } from './server/src/controllers/executionController';

import { db } from './server/src/models/db';
import { config, getIntegrationConfigReport } from './server/src/config';
import { initSocketService } from './server/src/services/socketService';
import { automationService } from './server/src/services/automation/automationService';

async function startServer() {
  const app = express();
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

  // Ensure SQLite schema, HR taxonomy, brand settings, and optional initial admin bootstrap are initialized
  await db.seedDefaultUsersIfEmpty();

  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_ACCOUNTS === 'true') {
    console.warn(
      '\n*** WARNING: ALLOW_DEMO_ACCOUNTS=true — demo logins with public passwords are enabled. ' +
        'Use this only for local testing and remove it before deploying. ***\n'
    );
  }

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

  // Core Auth & Marketplace Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/freelancers', freelancerRoutes);
  app.use('/api/sellers', sellerRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/proposals', proposalRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/saved-projects', savedProjectRoutes);

  // Financial Routes
  app.use('/api/payments', paymentRoutes);
  app.use('/api/contracts', contractRoutes);
  app.use('/api/milestones', milestoneRoutes);
  app.use('/api/wallet', walletRoutes);
  app.use('/api/withdrawals', withdrawalRoutes);
  app.use('/api/invoices', invoiceRoutes);
  app.use('/api/refunds', refundRoutes);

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
  app.use('/api/subscriptions', subscriptionRoutes);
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
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    const report = getIntegrationConfigReport();
    console.log(`DDS Expo AI full-stack server running on http://0.0.0.0:${PORT} (${report.environment})`);
    console.log(
      `[Config] AI=${report.ai.model} (maxTokens=${report.ai.maxTokens}) | AudioRetention=${report.audioRetentionDays}d | Payments=${report.paymentMode} | Email=${config.integrations.email.provider} | SMS=${config.integrations.sms.configured ? 'CONFIGURED' : 'DISABLED'}`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start DDS Expo AI server:', err);
  process.exit(1);
});
