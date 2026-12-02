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

const DISABLED_ERROR =
  'PAYMENTS_DISABLED: Payment integration is currently being configured. Real payments, orders, escrow releases, payouts, and refunds are disabled.';

/**
 * Explicit DISABLED payment provider.
 * Ensures no external gateway calls, orders, captures, payouts, or fake financial records are ever produced.
 */
export class DisabledPaymentProvider implements PaymentProvider {
  public readonly name = 'DISABLED';

  public async createOrder(_params: CreateOrderParams): Promise<ProviderOrderResult> {
    throw new Error(DISABLED_ERROR);
  }

  public async verifyPayment(_params: VerifyPaymentParams): Promise<VerifyPaymentResult> {
    throw new Error(DISABLED_ERROR);
  }

  public async refundPayment(_params: CreateRefundParams): Promise<RefundResult> {
    throw new Error(DISABLED_ERROR);
  }

  public async getPaymentStatus(_providerPaymentId: string): Promise<{ status: string; amount: number; currency: string }> {
    throw new Error(DISABLED_ERROR);
  }

  public async createPayout(_params: CreatePayoutParams): Promise<PayoutResult> {
    throw new Error(DISABLED_ERROR);
  }

  public async verifyWebhook(
    _rawBody: string,
    _signature: string,
    _headers?: Record<string, string>
  ): Promise<WebhookVerificationResult> {
    throw new Error(DISABLED_ERROR);
  }
}
