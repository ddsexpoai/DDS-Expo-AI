import crypto from 'crypto';
import path from 'path';
import { resolveSupabaseEnv } from './supabaseEnv';

const isProduction = process.env.NODE_ENV === 'production';

// Distinct ephemeral dev-only runtime secrets so no static secret is shipped and tokens cannot cross-validate
const devSecrets = new Map<string, string>();

const PLACEHOLDER_PATTERNS = [
  /^my_/i,
  /^your[_-]/i,
  /placeholder/i,
  /changeme/i,
  /^replace[_-]?me/i,
  /^example/i,
  /^dummy/i,
  /^xxx+$/i,
  /^test_placeholder/i,
  /^<.+>$/,
];

export function isPlaceholderValue(value?: string): boolean {
  const trimmed = (value || '').trim();
  if (!trimmed) return true;
  return PLACEHOLDER_PATTERNS.some((re) => re.test(trimmed));
}

export function isValidHttpUrl(value?: string): boolean {
  const trimmed = (value || '').trim();
  if (!trimmed || isPlaceholderValue(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidEmailSender(value?: string): boolean {
  const trimmed = (value || '').trim();
  if (!trimmed || isPlaceholderValue(trimmed)) return false;
  // Accepts either "email@domain.com" or "Display Name <email@domain.com>"
  return /^(?:[^<>]+<)?[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>?$/.test(trimmed);
}

function resolveSecret(envName: string): string {
  const val = (process.env[envName] || '').trim();
  if (val && !isPlaceholderValue(val) && val.length >= 16) return val;
  if (isProduction) {
    throw new Error(`SECURITY_CONFIG_ERROR: ${envName} must be set (min 16 chars, non-placeholder) in production.`);
  }
  let generated = devSecrets.get(envName);
  if (!generated) {
    generated = crypto.randomBytes(32).toString('hex');
    devSecrets.set(envName, generated);
  }
  return generated;
}

// Known-good Gemini models (checked against Google's model list, Dec 2026). Any other "gemini-*"
// name is accepted with a warning so newly released models can be used without a code change.
const KNOWN_TEXT_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-4-neon',
  'gemini-4-argon',
  'gemini-4-carbon',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.5-pro',
]);

const KNOWN_TRANSCRIBE_MODELS = new Set(['gemini-3.5-transcribe']);

const configWarnings: string[] = [];

function resolveAiModel(): string {
  const raw = (process.env.AI_MODEL || '').trim();
  if (!raw) return 'gemini-4-hydrogen';
  if (KNOWN_TEXT_MODELS.has(raw)) return raw;
  if (/^gemini-[a-z0-9.-]+$/i.test(raw) && !/-live|-tts|-transcribe|image|embedding/i.test(raw)) {
    const msg = `AI_MODEL "${raw}" is not in the known model list; using it as configured.`;
    configWarnings.push(msg);
    console.warn(msg);
    return raw;
  }
  const msg = `AI_MODEL "${raw}" cannot generate project briefs; using "gemini-4-hydrogen".`;
  configWarnings.push(msg);
  console.warn(msg);
  return 'gemini-4-hydrogen';
}

function resolveAiTranscribeModel(): string {
  const raw = (process.env.AI_TRANSCRIBE_MODEL || '').trim();
  if (!raw) return 'gemini-3.5-transcribe';
  if (KNOWN_TRANSCRIBE_MODELS.has(raw)) return raw;
  if (/-live/i.test(raw)) {
    const msg = `AI_TRANSCRIBE_MODEL "${raw}" is a streaming (Live API) model and cannot transcribe uploaded recordings; using "gemini-3.5-transcribe".`;
    configWarnings.push(msg);
    console.warn(msg);
    return 'gemini-3.5-transcribe';
  }
  if (/^gemini-[a-z0-9.-]+$/i.test(raw)) {
    const msg = `AI_TRANSCRIBE_MODEL "${raw}" is not in the known model list; using it as configured.`;
    configWarnings.push(msg);
    console.warn(msg);
    return raw;
  }
  const msg = `AI_TRANSCRIBE_MODEL "${raw}" is not a Gemini model; using "gemini-3.5-transcribe".`;
  configWarnings.push(msg);
  console.warn(msg);
  return 'gemini-3.5-transcribe';
}

function resolvePositiveInt(envName: string, defaultVal: number, min: number, max: number): number {
  const raw = (process.env[envName] || '').trim();
  if (!raw) return defaultVal;
  const parsed = parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    const msg = `${envName} "${raw}" is invalid (expected ${min}-${max}); using default ${defaultVal}.`;
    configWarnings.push(msg);
    console.warn(msg);
    return defaultVal;
  }
  return parsed;
}

function resolvePaymentConfiguration() {
  const rawProvider = (process.env.PAYMENT_PROVIDER || '').trim().toUpperCase();
  const keyIdRaw = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecretRaw = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecretRaw = (process.env.PAYMENT_WEBHOOK_SECRET || '').trim();
  const razorpayXAccountRaw = (process.env.RAZORPAYX_ACCOUNT_NUMBER || '').trim();

  const keyIdValid =
    Boolean(keyIdRaw) && !isPlaceholderValue(keyIdRaw) && /^rzp_(test|live)_[A-Za-z0-9]{8,}$/.test(keyIdRaw);
  const keySecretValid = Boolean(keySecretRaw) && !isPlaceholderValue(keySecretRaw) && keySecretRaw.length >= 12;
  const webhookSecretValid =
    Boolean(webhookSecretRaw) && !isPlaceholderValue(webhookSecretRaw) && webhookSecretRaw.length >= 12;
  const payoutAccountValid =
    Boolean(razorpayXAccountRaw) && !isPlaceholderValue(razorpayXAccountRaw) && razorpayXAccountRaw.length >= 6;

  if (keyIdRaw && !keyIdValid) {
    configWarnings.push(
      'RAZORPAY_KEY_ID is invalid or a placeholder value and has been rejected; Razorpay remains disabled.'
    );
  }
  if (keySecretRaw && !keySecretValid) {
    configWarnings.push(
      'RAZORPAY_KEY_SECRET is invalid or a placeholder value and has been rejected; Razorpay remains disabled.'
    );
  }
  if (webhookSecretRaw && !webhookSecretValid) {
    configWarnings.push(
      'PAYMENT_WEBHOOK_SECRET is invalid or a placeholder value and has been rejected.'
    );
  }

  let effectiveProvider: 'DISABLED' | 'DEMO' | 'RAZORPAY' = 'DISABLED';
  if (rawProvider) {
    if (rawProvider === 'DISABLED') {
      effectiveProvider = 'DISABLED';
    } else if (rawProvider === 'DEMO') {
      if (isProduction) {
        configWarnings.push(
          'PAYMENT_PROVIDER=DEMO is prohibited in production; payments remain DISABLED until RAZORPAY is configured.'
        );
        effectiveProvider = 'DISABLED';
      } else {
        effectiveProvider = 'DEMO';
      }
    } else if (rawProvider === 'RAZORPAY') {
      effectiveProvider = 'RAZORPAY';
    } else {
      configWarnings.push(
        `PAYMENT_PROVIDER "${rawProvider}" is not one of DISABLED | DEMO | RAZORPAY; defaulting safely to DISABLED.`
      );
      effectiveProvider = 'DISABLED';
    }
  }

  const razorpayConfigured = keyIdValid && keySecretValid;
  if (effectiveProvider === 'RAZORPAY' && !razorpayConfigured) {
    configWarnings.push(
      'PAYMENT_PROVIDER=RAZORPAY selected without valid RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET; Razorpay calls will remain disabled until configured.'
    );
  }

  return {
    effectiveProvider,
    razorpay: {
      configured: razorpayConfigured,
      keyId: razorpayConfigured ? keyIdRaw : '',
      keySecret: razorpayConfigured ? keySecretRaw : '',
      webhookConfigured: razorpayConfigured && webhookSecretValid,
      webhookSecret: webhookSecretValid ? webhookSecretRaw : '',
      payoutsConfigured: razorpayConfigured && payoutAccountValid,
      payoutAccountNumber: payoutAccountValid ? razorpayXAccountRaw : '',
    },
  };
}

function resolveEmailConfiguration() {
  const resendRaw = (process.env.RESEND_API_KEY || '').trim();
  const smtpWebhookRaw = (process.env.SMTP_WEBHOOK_URL || '').trim();
  const smtpFromRaw = (process.env.SMTP_FROM || '').trim();

  const resendValid = Boolean(resendRaw) && !isPlaceholderValue(resendRaw) && resendRaw.length >= 10;
  const smtpWebhookValid = Boolean(smtpWebhookRaw) && isValidHttpUrl(smtpWebhookRaw);
  const smtpFromValid = smtpFromRaw ? isValidEmailSender(smtpFromRaw) : false;

  if (resendRaw && !resendValid) {
    configWarnings.push('RESEND_API_KEY appears to be a placeholder or malformed; Resend email remains disabled.');
  }
  if (smtpWebhookRaw && !smtpWebhookValid) {
    configWarnings.push('SMTP_WEBHOOK_URL must be a valid http(s) URL; SMTP webhook email remains disabled.');
  }
  if (smtpFromRaw && !smtpFromValid) {
    configWarnings.push('SMTP_FROM is not a valid sender email address; falling back to default noreply sender.');
  }

  let provider: 'RESEND' | 'SMTP_WEBHOOK' | 'NONE' = 'NONE';
  if (resendValid) {
    provider = 'RESEND';
  } else if (smtpWebhookValid) {
    provider = 'SMTP_WEBHOOK';
  }

  return {
    configured: provider !== 'NONE',
    provider,
    resendConfigured: resendValid,
    resendApiKey: resendValid ? resendRaw : '',
    smtpWebhookConfigured: smtpWebhookValid,
    smtpWebhookUrl: smtpWebhookValid ? smtpWebhookRaw : '',
    fromEmail: smtpFromValid ? smtpFromRaw : 'DDS Expo AI <noreply@ddsexpoai.ai>',
  };
}

function resolveSmsConfiguration() {
  const smsWebhookRaw = (process.env.SMS_WEBHOOK_URL || '').trim();
  const smsWebhookValid = Boolean(smsWebhookRaw) && isValidHttpUrl(smsWebhookRaw);

  if (smsWebhookRaw && !smsWebhookValid) {
    configWarnings.push('SMS_WEBHOOK_URL must be a valid http(s) URL; SMS OTP operations remain disabled.');
  }

  return {
    configured: smsWebhookValid,
    webhookUrl: smsWebhookValid ? smsWebhookRaw : '',
  };
}

const rawGeminiKey = (process.env.GEMINI_API_KEY || '').trim();
const geminiConfigured = Boolean(rawGeminiKey) && !isPlaceholderValue(rawGeminiKey);
if (rawGeminiKey && !geminiConfigured) {
  configWarnings.push('GEMINI_API_KEY appears to be a placeholder; Gemini AI calls will fail until a real key is set.');
}

const paymentCfg = resolvePaymentConfiguration();
const emailCfg = resolveEmailConfiguration();
const smsCfg = resolveSmsConfiguration();

const adminBootstrapEmailRaw = (process.env.ADMIN_BOOTSTRAP_EMAIL || '').trim().toLowerCase();
const adminBootstrapPasswordRaw = (process.env.ADMIN_BOOTSTRAP_PASSWORD || '').trim();
const adminBootstrapEmailValid =
  Boolean(adminBootstrapEmailRaw) &&
  !isPlaceholderValue(adminBootstrapEmailRaw) &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminBootstrapEmailRaw);
const adminBootstrapPasswordValid =
  Boolean(adminBootstrapPasswordRaw) &&
  !isPlaceholderValue(adminBootstrapPasswordRaw) &&
  adminBootstrapPasswordRaw.length >= 12 &&
  adminBootstrapPasswordRaw !== 'Password123!';

if (adminBootstrapEmailRaw && !adminBootstrapEmailValid) {
  configWarnings.push('ADMIN_BOOTSTRAP_EMAIL is invalid or a placeholder; initial admin bootstrap skipped.');
}
if (adminBootstrapPasswordRaw && !adminBootstrapPasswordValid) {
  configWarnings.push(
    'ADMIN_BOOTSTRAP_PASSWORD must be at least 12 characters and non-placeholder; initial admin bootstrap skipped.'
  );
}

// Supabase (optional): logins (Supabase Auth), uploaded files (Supabase Storage) and a copy of every record (Postgres tables).
const supabaseEnv = resolveSupabaseEnv();
const supabaseConfigured = supabaseEnv.configured;
if (!supabaseConfigured && (process.env.SUPABASE_URL || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)) {
  configWarnings.push('Supabase settings are incomplete; logins, files and records stay on this server. Details are printed at start-up.');
}

const DATA_DIR = path.resolve(process.cwd(), (process.env.DATA_DIR || '').trim() || '.data');

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  canonicalUrl: process.env.CANONICAL_URL || 'https://ddsexpoai.ai',
  appUrl: process.env.APP_URL || process.env.CANONICAL_URL || 'https://ddsexpoai.ai',
  jwtSecret: resolveSecret('JWT_SECRET'),
  refreshSecret: resolveSecret('REFRESH_SECRET'),
  fileSigningSecret: resolveSecret('FILE_SIGNING_SECRET'),
  jwtAccessExpiresIn: '15m',
  jwtRefreshExpiresIn: '7d',
  cookieName: 'ddsexpo_refresh_token',
  accessCookieName: 'ddsexpo_access_token',
  /** Where the database and local files live. On Render/Railway point DATA_DIR at the persistent disk. */
  dataDir: DATA_DIR,
  sqlitePath: path.join(DATA_DIR, 'ddsexpoai.sqlite'),
  privateStorageDir: path.join(DATA_DIR, 'private_storage'),
  uploadsDir: path.join(DATA_DIR, 'private_storage'),
  isProduction,
  aiProvider: process.env.AI_PROVIDER || 'gemini',
  aiModel: resolveAiModel(),
  aiTranscribeModel: resolveAiTranscribeModel(),
  geminiApiKey: geminiConfigured ? rawGeminiKey : '',
  aiTimeout: resolvePositiveInt('AI_TIMEOUT', 90000, 3000, 180000),
  aiMaxTokens: resolvePositiveInt('AI_MAX_TOKENS', 2048, 256, 32768),
  audioRetentionDays: resolvePositiveInt('AUDIO_RETENTION_DAYS', 7, 1, 365),
  audioPurgeIntervalMs: resolvePositiveInt('AUDIO_PURGE_INTERVAL_MS', 60000, 5000, 3600000),
  paymentProvider: paymentCfg.effectiveProvider,
  supabase: {
    configured: supabaseConfigured,
    url: supabaseEnv.url,
    serviceRoleKey: supabaseEnv.secretKey,
    dbUrl: supabaseEnv.dbUrl,
    problems: supabaseEnv.problems,
    notes: supabaseEnv.notes,
    /** Mirror every record into Supabase tables (on by default when Supabase is configured). */
    syncTables: process.env.SUPABASE_SYNC_TABLES !== 'false',
    bucket: (process.env.SUPABASE_STORAGE_BUCKET || 'dds-private').trim() || 'dds-private',
  },
  adminBootstrap: {
    configured: adminBootstrapEmailValid && adminBootstrapPasswordValid,
    email: adminBootstrapEmailValid ? adminBootstrapEmailRaw : '',
    password: adminBootstrapPasswordValid ? adminBootstrapPasswordRaw : '',
  },
  integrations: {
    geminiConfigured,
    payments: {
      activeMode: paymentCfg.effectiveProvider,
      paymentsDisabled: paymentCfg.effectiveProvider === 'DISABLED',
      demoAllowed: !isProduction,
      demoActive: !isProduction && paymentCfg.effectiveProvider === 'DEMO',
      mockAllowed: !isProduction,
      mockActive: !isProduction && paymentCfg.effectiveProvider === 'DEMO',
      razorpay: paymentCfg.razorpay,
    },
    email: emailCfg,
    sms: smsCfg,
    security: {
      jwtSecretFromEnv: Boolean((process.env.JWT_SECRET || '').trim().length >= 16 && !isPlaceholderValue(process.env.JWT_SECRET)),
      refreshSecretFromEnv: Boolean((process.env.REFRESH_SECRET || '').trim().length >= 16 && !isPlaceholderValue(process.env.REFRESH_SECRET)),
      fileSigningSecretFromEnv: Boolean((process.env.FILE_SIGNING_SECRET || '').trim().length >= 16 && !isPlaceholderValue(process.env.FILE_SIGNING_SECRET)),
    },
  },
};

export interface IntegrationItemStatus {
  key: string;
  label: string;
  tier: 'REQUIRED' | 'OPTIONAL';
  status: 'CONFIGURED' | 'DISABLED' | 'DEMO_DEV_ONLY' | 'DEV_EPHEMERAL' | 'UNCONFIGURED';
  enabled: boolean;
  details: string;
  envVars: string[];
}

export function getIntegrationConfigReport() {
  const items: IntegrationItemStatus[] = [
    {
      key: 'gemini_ai',
      label: 'Gemini AI (Text & Voice Transcription)',
      tier: 'REQUIRED',
      status: config.integrations.geminiConfigured ? 'CONFIGURED' : 'UNCONFIGURED',
      enabled: config.integrations.geminiConfigured,
      details: config.integrations.geminiConfigured
        ? `Live (${config.aiModel}, transcribe: ${config.aiTranscribeModel}, maxTokens: ${config.aiMaxTokens})`
        : 'Missing valid server-side GEMINI_API_KEY',
      envVars: ['GEMINI_API_KEY', 'AI_MODEL', 'AI_TRANSCRIBE_MODEL', 'AI_MAX_TOKENS'],
    },
    {
      key: 'auth_file_secrets',
      label: 'JWT, Refresh & Signed File Secrets',
      tier: config.isProduction ? 'REQUIRED' : 'OPTIONAL',
      status:
        config.integrations.security.jwtSecretFromEnv &&
        config.integrations.security.refreshSecretFromEnv &&
        config.integrations.security.fileSigningSecretFromEnv
          ? 'CONFIGURED'
          : 'DEV_EPHEMERAL',
      enabled: true,
      details:
        config.integrations.security.jwtSecretFromEnv &&
        config.integrations.security.refreshSecretFromEnv &&
        config.integrations.security.fileSigningSecretFromEnv
          ? 'Configured from environment'
          : 'Using distinct ephemeral runtime secrets (development only; required in production)',
      envVars: ['JWT_SECRET', 'REFRESH_SECRET', 'FILE_SIGNING_SECRET'],
    },
    {
      key: 'audio_retention',
      label: 'Scheduled Audio Retention Deletion',
      tier: 'REQUIRED',
      status: 'CONFIGURED',
      enabled: true,
      details: `Deletes expired voice files & marks records DELETED after ${config.audioRetentionDays} day(s) (interval: ${Math.round(config.audioPurgeIntervalMs / 1000)}s)`,
      envVars: ['AUDIO_RETENTION_DAYS'],
    },
    {
      key: 'payments',
      label: 'Escrow Payments',
      tier: 'OPTIONAL',
      status:
        config.paymentProvider === 'DISABLED'
          ? 'DISABLED'
          : config.integrations.payments.demoActive
          ? 'DEMO_DEV_ONLY'
          : config.integrations.payments.razorpay.configured
          ? 'CONFIGURED'
          : 'UNCONFIGURED',
      enabled:
        config.paymentProvider !== 'DISABLED' &&
        (config.integrations.payments.demoActive || config.integrations.payments.razorpay.configured),
      details:
        config.paymentProvider === 'DISABLED'
          ? 'PAYMENT_PROVIDER=DISABLED — Payment gateway integration is disabled for pre-launch testing; no real/mock orders or payouts are created.'
          : config.integrations.payments.demoActive
          ? 'DEMO mode (development only — test transactions clearly labeled; real Razorpay payments disabled)'
          : config.integrations.payments.razorpay.configured
          ? 'Razorpay live/test credentials configured'
          : 'Razorpay credentials not configured; real payment operations disabled',
      envVars: ['PAYMENT_PROVIDER', 'RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'PAYMENT_WEBHOOK_SECRET'],
    },
    {
      key: 'razorpayx_payouts',
      label: 'Automated Bank Payouts (RazorpayX)',
      tier: 'OPTIONAL',
      status:
        config.paymentProvider === 'DISABLED'
          ? 'DISABLED'
          : config.integrations.payments.razorpay.payoutsConfigured
          ? 'CONFIGURED'
          : 'UNCONFIGURED',
      enabled:
        config.paymentProvider !== 'DISABLED' && config.integrations.payments.razorpay.payoutsConfigured,
      details:
        config.paymentProvider === 'DISABLED'
          ? 'Disabled while PAYMENT_PROVIDER=DISABLED'
          : config.integrations.payments.razorpay.payoutsConfigured
          ? 'RazorpayX payout account configured'
          : 'Optional & unconfigured; automated bank disbursements disabled until configured',
      envVars: ['RAZORPAYX_ACCOUNT_NUMBER'],
    },
    {
      key: 'email_resend',
      label: 'Transactional Email (Resend)',
      tier: 'OPTIONAL',
      status: config.integrations.email.resendConfigured ? 'CONFIGURED' : 'UNCONFIGURED',
      enabled: config.integrations.email.resendConfigured,
      details: config.integrations.email.resendConfigured
        ? `Resend configured (from: ${config.integrations.email.fromEmail})`
        : 'Optional & unconfigured; email notifications recorded as PENDING_CONFIGURATION / NOT_CONFIGURED',
      envVars: ['RESEND_API_KEY', 'SMTP_FROM'],
    },
    {
      key: 'email_smtp_webhook',
      label: 'Transactional Email (SMTP Webhook Relay)',
      tier: 'OPTIONAL',
      status: config.integrations.email.smtpWebhookConfigured ? 'CONFIGURED' : 'UNCONFIGURED',
      enabled: config.integrations.email.smtpWebhookConfigured,
      details: config.integrations.email.smtpWebhookConfigured
        ? `SMTP Webhook configured (from: ${config.integrations.email.fromEmail})`
        : 'Optional & unconfigured; email notifications recorded as PENDING_CONFIGURATION / NOT_CONFIGURED',
      envVars: ['SMTP_WEBHOOK_URL', 'SMTP_FROM'],
    },
    {
      key: 'sms_otp',
      label: 'SMS OTP Delivery',
      tier: 'OPTIONAL',
      status: config.integrations.sms.configured ? 'CONFIGURED' : 'UNCONFIGURED',
      enabled: config.integrations.sms.configured,
      details: config.integrations.sms.configured
        ? 'SMS webhook configured'
        : 'Optional & unconfigured; SMS notifications recorded as PENDING_CONFIGURATION without breaking workflows',
      envVars: ['SMS_WEBHOOK_URL'],
    },
  ];

  return {
    environment: config.isProduction ? 'production' : 'development',
    ai: {
      model: config.aiModel,
      transcribeModel: config.aiTranscribeModel,
      maxTokens: config.aiMaxTokens,
      timeoutMs: config.aiTimeout,
      configured: config.integrations.geminiConfigured,
    },
    audioRetentionDays: config.audioRetentionDays,
    paymentMode:
      config.paymentProvider === 'DISABLED'
        ? 'DISABLED'
        : config.integrations.payments.demoActive
        ? 'DEMO_DEV_ONLY'
        : config.integrations.payments.razorpay.configured
        ? 'RAZORPAY'
        : 'RAZORPAY_UNCONFIGURED',
    required: items.filter((i) => i.tier === 'REQUIRED'),
    optional: items.filter((i) => i.tier === 'OPTIONAL'),
    unconfigured: items.filter((i) => i.status === 'UNCONFIGURED').map((i) => ({
      key: i.key,
      label: i.label,
      envVars: i.envVars,
      details: i.details,
    })),
    warnings: [...configWarnings],
  };
}
