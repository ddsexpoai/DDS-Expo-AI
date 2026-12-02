import crypto from 'crypto';
import { config } from '../../config';
import {
  PaymentProvider,
  CreateOrderParams,
  ProviderOrderResult,
  VerifyPaymentParams,
  VerifyPaymentResult,
  CreateRefundParams,
  RefundResult,
  CreatePayoutParams,
  PayoutResult,
  WebhookVerificationResult,
} from './types';

export class RazorpayProvider implements PaymentProvider {
  public readonly name = 'RAZORPAY';
  private keyId: string;
  private keySecret: string;
  private webhookSecret: string;
  private payoutAccountNumber: string;

  constructor() {
    this.keyId = config.integrations.payments.razorpay.keyId;
    this.keySecret = config.integrations.payments.razorpay.keySecret;
    this.webhookSecret = config.integrations.payments.razorpay.webhookSecret;
    this.payoutAccountNumber = config.integrations.payments.razorpay.payoutAccountNumber;
  }

  public isConfigured(): boolean {
    return Boolean(config.integrations.payments.razorpay.configured && this.keyId && this.keySecret);
  }

  private assertConfigured(): void {
    if (!this.isConfigured()) {
      throw new Error(
        'PAYMENT_PROVIDER_UNCONFIGURED: Valid RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be configured on the server; real payment operations are disabled.'
      );
    }
  }

  public async createOrder(params: CreateOrderParams): Promise<ProviderOrderResult> {
    this.assertConfigured();
    const basicAuth = Buffer.from(`${this.keyId}:${this.keySecret}`).toString('base64');
    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: params.minorUnits,
        currency: params.currency,
        receipt: params.receiptId,
        notes: params.notes,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.description || 'Razorpay order creation failed');
    }

    return {
      providerOrderId: data.id,
      amount: data.amount / 100,
      minorUnits: data.amount,
      currency: data.currency,
      status: data.status,
      checkoutKeyId: this.keyId,
      metadata: {
        ...data,
        isTestTransaction: this.keyId.startsWith('rzp_test_'),
        providerMode: 'RAZORPAY',
      },
    };
  }

  public async verifyPayment(params: VerifyPaymentParams): Promise<VerifyPaymentResult> {
    this.assertConfigured();
    const generated = crypto
      .createHmac('sha256', this.keySecret)
      .update(`${params.providerOrderId}|${params.providerPaymentId}`)
      .digest('hex');

    const sigBuffer = Buffer.from(params.providerSignature || '', 'utf8');
    const expectedBuffer = Buffer.from(generated, 'utf8');
    const isValid =
      sigBuffer.length === expectedBuffer.length &&
      crypto.timingSafeEqual(sigBuffer, expectedBuffer);

    if (!isValid) {
      return {
        verified: false,
        providerPaymentId: params.providerPaymentId,
        providerOrderId: params.providerOrderId,
        amount: params.expectedMinorUnits / 100,
        minorUnits: params.expectedMinorUnits,
        currency: params.expectedCurrency,
        status: 'failed',
        failureReason: 'INVALID_SIGNATURE',
      };
    }

    return {
      verified: true,
      providerPaymentId: params.providerPaymentId,
      providerOrderId: params.providerOrderId,
      amount: params.expectedMinorUnits / 100,
      minorUnits: params.expectedMinorUnits,
      currency: params.expectedCurrency,
      status: 'captured',
      method: params.expectedCurrency === 'INR' ? 'Razorpay' : 'Card',
    };
  }

  public async refundPayment(params: CreateRefundParams): Promise<RefundResult> {
    this.assertConfigured();
    const basicAuth = Buffer.from(`${this.keyId}:${this.keySecret}`).toString('base64');
    const response = await fetch(`https://api.razorpay.com/v1/payments/${params.providerPaymentId}/refund`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: params.minorUnits,
        notes: { reason: params.reason || '' },
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.description || 'Razorpay refund failed');
    }

    return {
      providerRefundId: data.id,
      providerPaymentId: params.providerPaymentId,
      amount: data.amount / 100,
      minorUnits: data.amount,
      currency: data.currency,
      status: 'processed',
      rawResponse: data,
    };
  }

  public async getPaymentStatus(providerPaymentId: string): Promise<{ status: string; amount: number; currency: string }> {
    this.assertConfigured();
    const basicAuth = Buffer.from(`${this.keyId}:${this.keySecret}`).toString('base64');
    const response = await fetch(`https://api.razorpay.com/v1/payments/${providerPaymentId}`, {
      headers: { Authorization: `Basic ${basicAuth}` },
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.description || 'Failed to fetch payment status');
    }
    return {
      status: data.status,
      amount: (data.amount || 0) / 100,
      currency: data.currency || 'INR',
    };
  }

  public async createPayout(_params: CreatePayoutParams): Promise<PayoutResult> {
    if (!this.payoutAccountNumber) {
      throw new Error(
        'PAYOUT_PROVIDER_UNCONFIGURED: Configure RAZORPAYX_ACCOUNT_NUMBER to dispatch automated RazorpayX bank payouts.'
      );
    }
    throw new Error(
      'PAYOUT_PROVIDER_UNCONFIGURED: Automated RazorpayX beneficiary transfer API integration requires verified RazorpayX onboarding.'
    );
  }

  public async verifyWebhook(
    rawBody: string,
    signature: string,
    _headers?: Record<string, string>
  ): Promise<WebhookVerificationResult> {
    if (!this.webhookSecret) {
      throw new Error('WEBHOOK_SECRET_UNCONFIGURED: PAYMENT_WEBHOOK_SECRET is required.');
    }

    const expected = crypto.createHmac('sha256', this.webhookSecret).update(rawBody).digest('hex');
    const sigBuf = Buffer.from(signature || '', 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    const isValid = sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

    let parsed: any = {};
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      // ignore malformed JSON
    }

    return {
      isValid,
      eventType: parsed.event || 'unknown',
      providerEventId: parsed.id || '',
      data: {
        providerPaymentId: parsed.payload?.payment?.entity?.id,
        providerOrderId: parsed.payload?.payment?.entity?.order_id,
        amount: parsed.payload?.payment?.entity?.amount ? parsed.payload?.payment?.entity?.amount / 100 : undefined,
        minorUnits: parsed.payload?.payment?.entity?.amount,
        currency: parsed.payload?.payment?.entity?.currency,
        status: parsed.payload?.payment?.entity?.status,
      },
    };
  }
}
