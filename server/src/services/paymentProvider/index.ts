import { config } from '../../config';
import { PaymentProvider } from './types';
import { DisabledPaymentProvider } from './disabledProvider';
import { RazorpayProvider } from './razorpayProvider';
import { MockPaymentProvider, DemoPaymentProvider } from './mockSandboxProvider';

const disabledProvider = new DisabledPaymentProvider();
let demoProvider: PaymentProvider | null = null;
let razorpayProvider: PaymentProvider | null = null;

export function getPaymentProvider(providerName?: string): PaymentProvider {
  const chosen = (providerName || config.paymentProvider || 'DISABLED').toUpperCase();

  switch (chosen) {
    case 'DISABLED':
      return disabledProvider;

    case 'DEMO':
      if (config.isProduction) {
        throw new Error(
          'PAYMENTS_DISABLED: Demo payment provider is strictly prohibited in production.'
        );
      }
      if (!demoProvider) {
        demoProvider = new DemoPaymentProvider();
      }
      return demoProvider;

    case 'RAZORPAY':
      if (!razorpayProvider) {
        razorpayProvider = new RazorpayProvider();
      }
      return razorpayProvider;

    default:
      throw new Error(
        `UNSUPPORTED_PAYMENT_PROVIDER: "${chosen}" is not supported. Allowed values: DISABLED, DEMO, RAZORPAY.`
      );
  }
}

export * from './types';
export { DisabledPaymentProvider } from './disabledProvider';
export { RazorpayProvider } from './razorpayProvider';
export { MockPaymentProvider, DemoPaymentProvider, MockSandboxProvider } from './mockSandboxProvider';
