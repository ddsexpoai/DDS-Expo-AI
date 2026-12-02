import crypto from 'crypto';
import { Response } from 'express';
import { config } from '../config';
import { db } from '../models/db';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { emailService, escapeHtml } from '../services/emailService';

function hashOtp(otp: string): string {
  return crypto.createHash('sha256').update(otp).digest('hex');
}

export async function getMyVerifications(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const verifications = db.getUserVerifications(req.user.id);
    const completeness = db.calculateProfileCompleteness(req.user.id);

    res.json({
      success: true,
      data: {
        verifications,
        user: {
          id: req.user.id,
          isEmailVerified: Boolean(req.user.isEmailVerified),
          isPhoneVerified: Boolean(req.user.isPhoneVerified),
          isIdentityVerified: Boolean(req.user.isIdentityVerified),
          isBusinessVerified: Boolean(req.user.isBusinessVerified),
          isPaymentVerified: Boolean(req.user.isPaymentVerified),
        },
        profileCompleteness: completeness,
        integrations: {
          emailEnabled: config.integrations.email.configured,
          emailProvider: config.integrations.email.provider,
          smsEnabled: config.integrations.sms.configured,
        },
      },
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch verification status' });
  }
}

export async function requestEmailVerification(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const token = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    db.requestVerification(req.user.id, 'EMAIL', { tokenHash: hashOtp(token), expiresAt });

    const dispatch = await emailService.sendRawEmail({
      to: req.user.email,
      recipientName: `${req.user.firstName} ${req.user.lastName}`,
      subject: 'Verify your DDS Expo AI email address',
      html: `<p>Hi ${escapeHtml(req.user.firstName)},</p><p>Your DDS Expo AI email verification token is: <strong>${escapeHtml(token)}</strong></p>`,
      eventType: 'EMAIL_VERIFICATION',
    });

    if (dispatch.status === 'NOT_CONFIGURED') {
      res.status(503).json({
        success: false,
        code: 'EMAIL_PROVIDER_UNCONFIGURED',
        message:
          'Email verification dispatch is disabled because outbound email credentials (RESEND_API_KEY / SMTP_WEBHOOK_URL) are not configured. Other verification and platform features remain active.',
      });
      return;
    }

    if (!dispatch.success) {
      res.status(502).json({
        success: false,
        code: 'EMAIL_DISPATCH_FAILED',
        message: dispatch.error || 'Failed to deliver verification email.',
      });
      return;
    }

    res.json({
      success: true,
      message: `Verification instructions dispatched to ${req.user.email}.`,
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to send verification email' });
  }
}

export async function verifyEmail(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const rawBody = req.body || {};
    const token = rawBody.token ?? rawBody.code;
    const record = db.getUserVerifications(req.user.id).find((v) => v.type === 'EMAIL');
    const storedHash = record?.metadata?.tokenHash;
    const expiresAt = record?.metadata?.expiresAt;

    if (!storedHash || !token || hashOtp(String(token).trim()) !== storedHash) {
      res.status(400).json({
        success: false,
        code: 'INVALID_VERIFICATION_TOKEN',
        message: 'A valid verification token sent to your email is required.',
      });
      return;
    }

    if (expiresAt && new Date(expiresAt).getTime() < Date.now()) {
      res.status(400).json({
        success: false,
        code: 'TOKEN_EXPIRED',
        message: 'Verification token has expired. Please request a new one.',
      });
      return;
    }

    const success = db.verifyEmail(req.user.id);
    if (!success) {
      res.status(400).json({ success: false, message: 'Email verification failed' });
      return;
    }

    res.json({
      success: true,
      message: 'Email address verified successfully.',
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to verify email' });
  }
}

export async function sendPhoneOTP(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const phone = req.body?.phone ?? req.body?.phoneNumber;
    if (!phone || String(phone).trim().length < 8) {
      res.status(400).json({ success: false, message: 'Please provide a valid mobile number' });
      return;
    }

    if (!config.integrations.sms.configured || !config.integrations.sms.webhookUrl) {
      db.createAuditLog({
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'SMS_OTP_DISABLED_UNCONFIGURED',
        details: { reason: 'Optional SMS_WEBHOOK_URL is not configured' },
        ipAddress: req.ip,
      });
      res.status(503).json({
        success: false,
        code: 'SMS_PROVIDER_UNCONFIGURED',
        message:
          'SMS OTP operations are disabled because SMS_WEBHOOK_URL is not configured on this server. Other platform features remain unaffected.',
      });
      return;
    }

    const smsWebhook = config.integrations.sms.webhookUrl;
    const otp = String(crypto.randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    db.requestVerification(req.user.id, 'PHONE', {
      phone: String(phone).trim(),
      otpHash: hashOtp(otp),
      expiresAt,
      attempts: 0,
    });

    const resp = await fetch(smsWebhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: String(phone).trim(),
        message: `Your DDS Expo AI verification code is ${otp}. Valid for 10 minutes.`,
      }),
    });

    if (!resp.ok) {
      res.status(502).json({
        success: false,
        code: 'SMS_DISPATCH_FAILED',
        message: 'Failed to dispatch SMS OTP via configured gateway.',
      });
      return;
    }

    res.json({
      success: true,
      message: `One-Time Password dispatched to ${phone}.`,
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to send OTP' });
  }
}

export async function verifyPhoneOTP(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const code = req.body?.code ?? req.body?.otp;
    if (!code || !/^\d{6}$/.test(String(code).trim())) {
      res.status(400).json({ success: false, message: 'A valid 6-digit OTP code is required' });
      return;
    }

    const ok = db.verifyPhoneOTP(req.user.id, String(code).trim());
    if (!ok) {
      res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP code.',
        code: 'INVALID_OTP',
      });
      return;
    }

    res.json({
      success: true,
      message: 'Phone number verified successfully.',
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to verify phone OTP' });
  }
}

export async function submitIdentityVerification(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const { documentType, documentNumber, documentFileId, documentFrontUrl } = req.body;
    if (!documentType || !documentNumber) {
      res.status(400).json({ success: false, message: 'Document type and identification number are required' });
      return;
    }

    const doc = db.requestVerification(req.user.id, 'IDENTITY', {
      documentType,
      documentNumber,
      documentFileId: documentFileId || documentFrontUrl || null,
    });

    db.createAuditLog({
      userId: req.user.id,
      userEmail: req.user.email,
      action: 'IDENTITY_VERIFICATION_SUBMITTED',
      details: { documentType },
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      message: 'Identity verification documents submitted for compliance review.',
      data: { verification: doc },
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to submit identity verification' });
  }
}

export async function submitBusinessVerification(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const companyName = req.body?.companyName ?? req.body?.businessName;
    const gstin = req.body?.gstin ?? req.body?.taxId;
    const registrationNumber = req.body?.registrationNumber;
    const documentFileId = req.body?.documentFileId ?? req.body?.documentUrl;

    if (!companyName || (!gstin && !registrationNumber)) {
      res.status(400).json({ success: false, message: 'Company name and GSTIN or registration number required' });
      return;
    }

    const doc = db.requestVerification(req.user.id, 'BUSINESS', {
      companyName,
      gstin,
      registrationNumber,
      documentFileId: documentFileId || null,
    });

    db.createAuditLog({
      userId: req.user.id,
      userEmail: req.user.email,
      action: 'BUSINESS_VERIFICATION_SUBMITTED',
      details: { companyName },
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      message: 'Business verification documents submitted for compliance review.',
      data: { verification: doc },
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to submit business verification' });
  }
}
