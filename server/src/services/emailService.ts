import { config } from '../config';
import { db } from '../models/db';

export interface EmailPayload {
  to: string;
  recipientName: string;
  subject: string;
  html: string;
  text?: string;
  eventType: string;
}

export interface EmailDispatchResult {
  success: boolean;
  status: 'SENT' | 'NOT_CONFIGURED' | 'FAILED';
  provider: 'RESEND' | 'SMTP_WEBHOOK' | 'NONE';
  messageId?: string;
  error?: string;
}

export interface EmailProvider {
  name: string;
  sendEmail(payload: EmailPayload): Promise<EmailDispatchResult>;
}

function recordEmailAudit(
  status: 'SENT' | 'NOT_CONFIGURED' | 'FAILED',
  provider: 'RESEND' | 'SMTP_WEBHOOK' | 'NONE',
  payload: EmailPayload,
  extra?: { messageId?: string; error?: string }
) {
  try {
    db.createAuditLog({
      action:
        status === 'SENT'
          ? 'EMAIL_DELIVERY_SENT'
          : status === 'NOT_CONFIGURED'
          ? 'EMAIL_DELIVERY_NOT_CONFIGURED'
          : 'EMAIL_DELIVERY_FAILED',
      details: {
        status,
        provider,
        eventType: payload.eventType,
        recipient: payload.to,
        subject: payload.subject,
        ...(extra?.messageId ? { messageId: extra.messageId } : {}),
        ...(extra?.error ? { reason: extra.error } : {}),
      },
    });
  } catch (err) {
    console.warn('Email audit log notice:', err);
  }
}

class ConfiguredEmailProvider implements EmailProvider {
  public name = 'ConfiguredEmailProvider';

  async sendEmail(payload: EmailPayload): Promise<EmailDispatchResult> {
    const emailCfg = config.integrations.email;
    const fromEmail = emailCfg.fromEmail;

    if (emailCfg.resendConfigured && emailCfg.resendApiKey) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${emailCfg.resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [payload.to],
            subject: payload.subject,
            html: payload.html,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          const error = data?.message || `Email provider returned HTTP ${res.status}`;
          recordEmailAudit('FAILED', 'RESEND', payload, { error });
          return {
            success: false,
            status: 'FAILED',
            provider: 'RESEND',
            error,
          };
        }
        recordEmailAudit('SENT', 'RESEND', payload, { messageId: data.id });
        return { success: true, status: 'SENT', provider: 'RESEND', messageId: data.id };
      } catch (err: any) {
        recordEmailAudit('FAILED', 'RESEND', payload, { error: err.message });
        return { success: false, status: 'FAILED', provider: 'RESEND', error: err.message };
      }
    }

    if (emailCfg.smtpWebhookConfigured && emailCfg.smtpWebhookUrl) {
      try {
        const res = await fetch(emailCfg.smtpWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: fromEmail, ...payload }),
        });
        if (!res.ok) {
          const error = `SMTP relay returned HTTP ${res.status}`;
          recordEmailAudit('FAILED', 'SMTP_WEBHOOK', payload, { error });
          return {
            success: false,
            status: 'FAILED',
            provider: 'SMTP_WEBHOOK',
            error,
          };
        }
        const messageId = `smtp-${Date.now().toString(36)}`;
        recordEmailAudit('SENT', 'SMTP_WEBHOOK', payload, { messageId });
        return {
          success: true,
          status: 'SENT',
          provider: 'SMTP_WEBHOOK',
          messageId,
        };
      } catch (err: any) {
        recordEmailAudit('FAILED', 'SMTP_WEBHOOK', payload, { error: err.message });
        return { success: false, status: 'FAILED', provider: 'SMTP_WEBHOOK', error: err.message };
      }
    }

    const notConfiguredError =
      'Email delivery not configured (optional RESEND_API_KEY and SMTP_WEBHOOK_URL are unset).';
    recordEmailAudit('NOT_CONFIGURED', 'NONE', payload, { error: notConfiguredError });
    return {
      success: false,
      status: 'NOT_CONFIGURED',
      provider: 'NONE',
      error: notConfiguredError,
    };
  }
}

export function escapeHtml(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export class EmailNotificationService {
  private provider: EmailProvider;

  constructor(provider?: EmailProvider) {
    this.provider = provider || new ConfiguredEmailProvider();
  }

  public setProvider(provider: EmailProvider): void {
    this.provider = provider;
  }

  public async sendRawEmail(payload: EmailPayload): Promise<EmailDispatchResult> {
    return this.provider.sendEmail(payload);
  }

  public async sendNewMessageNotification(
    to: string,
    name: string,
    senderName: string,
    projectTitle: string,
    snippet: string
  ) {
    const safeName = escapeHtml(name);
    const safeSenderName = escapeHtml(senderName);
    const safeProjectTitle = escapeHtml(projectTitle);
    const safeSnippet = escapeHtml(snippet);
    return this.provider.sendEmail({
      to,
      recipientName: name,
      subject: `New message from ${senderName} regarding ${projectTitle}`,
      html: `<div style="font-family:sans-serif;max-width:640px;margin:0 auto;color:#1F1635;background:#FFFFFF;border:1px solid #E9DDFB;border-radius:12px;padding:24px;">
        <h3 style="color:#4C1D95;margin-top:0;">DDS Expo AI</h3>
        <p>Hi ${safeName},</p>
        <p><strong>${safeSenderName}</strong> sent you a message regarding <strong>${safeProjectTitle}</strong>:</p>
        <blockquote style="margin:12px 0;padding:12px 16px;background:#FAF8FF;border-left:3px solid #6D28D9;color:#1F1635;">"${safeSnippet}"</blockquote>
        <p><a href="${escapeHtml(config.canonicalUrl)}/messages" style="display:inline-block;padding:10px 18px;background:#6D28D9;color:#FFFFFF;text-decoration:none;border-radius:8px;font-weight:600;">View Conversation in DDS Expo AI</a></p>
      </div>`,
      eventType: 'NEW_MESSAGE',
    });
  }

  public async sendContractAcceptedNotification(
    to: string,
    name: string,
    contractorName: string,
    projectTitle: string
  ) {
    const safeName = escapeHtml(name);
    const safeContractorName = escapeHtml(contractorName);
    const safeProjectTitle = escapeHtml(projectTitle);
    return this.provider.sendEmail({
      to,
      recipientName: name,
      subject: `Contract accepted for ${projectTitle}`,
      html: `<div style="font-family:sans-serif;max-width:640px;margin:0 auto;color:#1F1635;background:#FFFFFF;border:1px solid #E9DDFB;border-radius:12px;padding:24px;">
        <h3 style="color:#4C1D95;margin-top:0;">DDS Expo AI</h3>
        <p>Hi ${safeName},</p>
        <p><strong>${safeContractorName}</strong> accepted the contract terms for "${safeProjectTitle}" on DDS Expo AI.</p>
      </div>`,
      eventType: 'CONTRACT_ACCEPTED',
    });
  }

  public async sendDeliverySubmittedNotification(
    to: string,
    name: string,
    freelancerName: string,
    milestoneTitle: string
  ) {
    const safeName = escapeHtml(name);
    const safeFreelancerName = escapeHtml(freelancerName);
    const safeMilestoneTitle = escapeHtml(milestoneTitle);
    return this.provider.sendEmail({
      to,
      recipientName: name,
      subject: `Milestone delivery submitted: ${milestoneTitle}`,
      html: `<div style="font-family:sans-serif;max-width:640px;margin:0 auto;color:#1F1635;background:#FFFFFF;border:1px solid #E9DDFB;border-radius:12px;padding:24px;">
        <h3 style="color:#4C1D95;margin-top:0;">DDS Expo AI</h3>
        <p>Hi ${safeName},</p>
        <p><strong>${safeFreelancerName}</strong> has submitted deliverables for "${safeMilestoneTitle}". Please review them in your DDS Expo AI workspace.</p>
      </div>`,
      eventType: 'DELIVERY_SUBMITTED',
    });
  }

  public async sendPaymentSuccessNotification(
    to: string,
    name: string,
    amount: number,
    currency: string,
    milestoneTitle: string
  ) {
    const safeName = escapeHtml(name);
    const safeCurrency = escapeHtml(currency);
    const safeAmount = escapeHtml(Number(amount || 0).toLocaleString());
    const safeMilestoneTitle = escapeHtml(milestoneTitle);
    return this.provider.sendEmail({
      to,
      recipientName: name,
      subject: `Payment confirmed for ${milestoneTitle}`,
      html: `<div style="font-family:sans-serif;max-width:640px;margin:0 auto;color:#1F1635;background:#FFFFFF;border:1px solid #E9DDFB;border-radius:12px;padding:24px;">
        <h3 style="color:#4C1D95;margin-top:0;">DDS Expo AI</h3>
        <p>Hi ${safeName},</p>
        <p>Your payment of ${safeCurrency} ${safeAmount} has been recorded in DDS Expo AI escrow for "${safeMilestoneTitle}".</p>
      </div>`,
      eventType: 'PAYMENT_SUCCESS',
    });
  }

  public async sendPayoutCompletedNotification(to: string, name: string, amount: number, currency: string) {
    const safeName = escapeHtml(name);
    const safeCurrency = escapeHtml(currency);
    const safeAmount = escapeHtml(Number(amount || 0).toLocaleString());
    return this.provider.sendEmail({
      to,
      recipientName: name,
      subject: `Withdrawal processed: ${currency} ${Number(amount || 0).toLocaleString()}`,
      html: `<div style="font-family:sans-serif;max-width:640px;margin:0 auto;color:#1F1635;background:#FFFFFF;border:1px solid #E9DDFB;border-radius:12px;padding:24px;">
        <h3 style="color:#4C1D95;margin-top:0;">DDS Expo AI</h3>
        <p>Hi ${safeName},</p>
        <p>Your payout of ${safeCurrency} ${safeAmount} has been processed.</p>
      </div>`,
      eventType: 'PAYOUT_COMPLETED',
    });
  }

  public async sendDisputeUpdateNotification(to: string, name: string, disputeId: string, status: string) {
    const safeName = escapeHtml(name);
    const safeDisputeId = escapeHtml(disputeId);
    const safeStatus = escapeHtml(status);
    return this.provider.sendEmail({
      to,
      recipientName: name,
      subject: `Dispute ${disputeId} status update: ${status}`,
      html: `<div style="font-family:sans-serif;max-width:640px;margin:0 auto;color:#1F1635;background:#FFFFFF;border:1px solid #E9DDFB;border-radius:12px;padding:24px;">
        <h3 style="color:#4C1D95;margin-top:0;">DDS Expo AI</h3>
        <p>Hi ${safeName},</p>
        <p>There is an administrative update on dispute case ${safeDisputeId}. Status: ${safeStatus}.</p>
      </div>`,
      eventType: 'DISPUTE_UPDATED',
    });
  }

  public async sendOfferLetterEmail(
    to: string,
    candidateName: string,
    designation: string,
    renderedContent: string
  ): Promise<EmailDispatchResult> {
    const safeCandidate = escapeHtml(candidateName);
    const safeDesignation = escapeHtml(designation);
    const safeRenderedContent = escapeHtml(renderedContent);
    return this.provider.sendEmail({
      to,
      recipientName: candidateName,
      subject: `DDS Expo AI — Official Offer Letter: ${designation}`,
      html: `<div style="font-family:sans-serif;max-width:680px;margin:0 auto;color:#1F1635;background:#FFFFFF;border:1px solid #E9DDFB;border-radius:12px;padding:24px;">
        <h2 style="color:#4C1D95;margin-top:0;border-bottom:2px solid #6D28D9;padding-bottom:10px;">DDS Expo AI — Employment Offer Letter</h2>
        <p>Dear ${safeCandidate} (${safeDesignation}),</p>
        <pre style="white-space:pre-wrap;font-family:inherit;background:#FAF8FF;padding:16px;border-radius:8px;border:1px solid #E9DDFB;color:#1F1635;">${safeRenderedContent}</pre>
        <p style="font-size:12px;color:#6B6480;margin-bottom:0;">DDS Expo AI · https://ddsexpoai.ai</p>
      </div>`,
      eventType: 'OFFER_LETTER_ISSUED',
    });
  }
}

export const emailService = new EmailNotificationService();
