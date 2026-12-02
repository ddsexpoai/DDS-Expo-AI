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

/**
 * Development-only Demo Payment Provider.
 * Strictly disabled in production and when PAYMENT_PROVIDER !== 'DEMO'.
 * Uses an ephemeral per-process HMAC secret and labels all orders/payments/refunds as DEMO test transactions.
 */
export class MockPaymentProvider implements PaymentProvider {
  public readonly name = 'DEMO';
  private readonly ephemeralSecret: string;
  private readonly mockKeyId = 'DEMO_DEV_ONLY';

  constructor() {
    this.ephemeralSecret = crypto.randomBytes(32).toString('hex');
  }

  private assertDevOnly(): void {
    if (config.isProduction || config.paymentProvider !== 'DEMO') {
      throw new Error(
        'PAYMENTS_DISABLED: Demo payment provider is restricted to development when PAYMENT_PROVIDER=DEMO.'
      );
    }
  }

  public generateSignature(orderId: string, paymentId: string): string {
    this.assertDevOnly();
    return crypto
      .createHmac('sha256', this.ephemeralSecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
  }

  public async createOrder(params: CreateOrderParams): Promise<ProviderOrderResult> {
    this.assertDevOnly();
    const randomHex = crypto.randomBytes(8).toString('hex');
    const providerOrderId = `mock_order_${randomHex}`;

    return {
      providerOrderId,
      amount: params.amount,
      minorUnits: params.minorUnits,
      currency: params.currency,
      status: 'created',
      checkoutKeyId: this.mockKeyId,
      metadata: {
        receiptId: params.receiptId,
        isTestTransaction: true,
        demoMode: true,
        providerMode: 'DEMO',
        providerLabel: 'DEMO (Development Test Provider)',
        notice: 'Development demo order — no real funds charged or held by any live gateway.',
      },
    };
  }

  public async verifyPayment(params: VerifyPaymentParams): Promise<VerifyPaymentResult> {
    this.assertDevOnly();
    const expectedSig = this.generateSignature(params.providerOrderId, params.providerPaymentId);

    const sigBuffer = Buffer.from(params.providerSignature || '', 'utf8');
    const expectedBuffer = Buffer.from(expectedSig, 'utf8');
    const isValidSignature =
      sigBuffer.length === expectedBuffer.length &&
      crypto.timingSafeEqual(sigBuffer, expectedBuffer);

    if (!isValidSignature) {
      return {
        verified: false,
        providerPaymentId: params.providerPaymentId,
        providerOrderId: params.providerOrderId,
        amount: params.expectedMinorUnits / 100,
        minorUnits: params.expectedMinorUnits,
        currency: params.expectedCurrency,
        status: 'failed',
        failureReason: 'INVALID_MOCK_SIGNATURE',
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
      method: 'MOCK_DEV_TEST',
      rawResponse: {
        captured: true,
        isTestTransaction: true,
        mockMode: true,
        gateway: 'MOCK (Development Only — Test Transaction)',
      },
    };
  }

  public async refundPayment(params: CreateRefundParams): Promise<RefundResult> {
    this.assertDevOnly();
    const refundHex = crypto.randomBytes(6).toString('hex');
    const providerRefundId = `mock_rfnd_${refundHex}`;

    return {
      providerRefundId,
      providerPaymentId: params.providerPaymentId,
      amount: params.amount,
      minorUnits: params.minorUnits,
      currency: params.currency,
      status: 'processed',
      rawResponse: {
        isTestTransaction: true,
        mockMode: true,
        reason: params.reason || 'Development mock refund',
        processedAt: new Date().toISOString(),
      },
    };
  }

  public async getPaymentStatus(_providerPaymentId: string): Promise<{ status: string; amount: number; currency: string }> {
    this.assertDevOnly();
    return {
      status: 'mock_captured_dev',
      amount: 0,
      currency: 'INR',
    };
  }

  public async createPayout(params: CreatePayoutParams): Promise<PayoutResult> {
    this.assertDevOnly();
    const payoutHex = crypto.randomBytes(6).toString('hex');
    const providerPayoutId = `mock_pout_${payoutHex}`;

    return {
      providerPayoutId,
      amount: params.amount,
      minorUnits: params.minorUnits,
      currency: params.currency,
      status: 'COMPLETED',
      rawResponse: {
        isTestTransaction: true,
        mockMode: true,
        method: params.method,
        beneficiary: params.accountDetailsReference,
        processedAt: new Date().toISOString(),
      },
    };
  }

  public async verifyWebhook(
    rawBody: string,
    signature: string,
    _headers?: Record<string, string>
  ): Promise<WebhookVerificationResult> {
    this.assertDevOnly();
    const expected = crypto.createHmac('sha256', this.ephemeralSecret).update(rawBody).digest('hex');
    const sigBuf = Buffer.from(signature || '', 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    const isValid = sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

    let parsed: any = {};
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      // ignore
    }

    return {
      isValid,
      eventType: parsed.event || 'mock.payment.captured',
      providerEventId: parsed.id || `mock_evt_${Date.now()}`,
      data: {
        providerPaymentId: parsed.paymentId,
        providerOrderId: parsed.orderId,
        amount: parsed.amount,
        minorUnits: parsed.minorUnits,
        currency: parsed.currency || 'INR',
        status: 'mock_captured_dev',
      },
    };
  }
}

export const DemoPaymentProvider = MockPaymentProvider;
export const MockSandboxProvider = MockPaymentProvider;
