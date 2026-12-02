import crypto from 'crypto';
import { Request, Response } from 'express';
import { config } from '../config';
import { db } from '../models/db';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { getPaymentProvider, MockPaymentProvider } from '../services/paymentProvider';

export async function getPaymentConfig(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const paymentsDisabled = config.paymentProvider === 'DISABLED';
  const demoActive = config.integrations.payments.demoActive;
  const razorpayConfigured = config.integrations.payments.razorpay.configured;
  const realPaymentsEnabled = config.paymentProvider === 'RAZORPAY' && razorpayConfigured;
  const paymentsEnabled = !paymentsDisabled && (demoActive || realPaymentsEnabled);

  res.json({
    success: true,
    data: {
      providerMode: config.paymentProvider,
      paymentsDisabled,
      demoModeActive: demoActive,
      mockModeActive: demoActive,
      realPaymentsEnabled,
      paymentsEnabled,
      razorpayConfigured,
      environment: config.isProduction ? 'production' : 'development',
      notice: paymentsDisabled
        ? 'Payment integration is currently being configured. You can continue exploring and using all other DDS Expo AI features.'
        : demoActive
        ? 'Development Demo Payment mode is active (PAYMENT_PROVIDER=DEMO). Test transactions only; real Razorpay charges are disabled.'
        : razorpayConfigured
        ? 'Live Razorpay checkout gateway is configured.'
        : 'Real Razorpay credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured; payment operations are disabled.',
    },
  });
}

export async function createPaymentOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (config.paymentProvider === 'DISABLED') {
      res.status(503).json({
        success: false,
        code: 'PAYMENTS_DISABLED',
        message: 'Payment integration is currently being configured. Payment orders and escrow funding are disabled.',
      });
      return;
    }

    if (!req.user || (req.user.role !== 'SELLER' && req.user.role !== 'ADMIN')) {
      res.status(403).json({ success: false, message: 'Only clients or admins can fund milestones', code: 'FORBIDDEN' });
      return;
    }

    const { milestoneId } = req.body;
    if (!milestoneId) {
      res.status(400).json({ success: false, message: 'Milestone ID is required', code: 'VALIDATION_ERROR' });
      return;
    }

    const milestone = db.findMilestoneById(milestoneId);
    if (!milestone) {
      res.status(404).json({ success: false, message: 'Milestone not found', code: 'NOT_FOUND' });
      return;
    }

    if (milestone.paymentStatus === 'FUNDED' || milestone.paymentStatus === 'RELEASED') {
      res.status(400).json({
        success: false,
        message: `Milestone is already ${milestone.paymentStatus.toLowerCase()}`,
        code: 'ALREADY_FUNDED',
      });
      return;
    }

    const contract = db.findContractById(milestone.contractId);
    if (!contract) {
      res.status(404).json({ success: false, message: 'Associated contract not found', code: 'NOT_FOUND' });
      return;
    }

    if (contract.sellerId !== req.user.id && req.user.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'You do not own this project milestone', code: 'FORBIDDEN' });
      return;
    }

    const settings = db.getPlatformSettings();
    const feeRate = settings.sellerFeeRate || 0;
    const platformFee = Math.round(milestone.amount * feeRate);
    const taxRate = settings.taxRate || 0;
    const taxAmount = Math.round(platformFee * taxRate);
    const totalAmount = milestone.amount + platformFee + taxAmount;
    const totalMinorUnits = Math.round(totalAmount * 100);

    // Always enforce the server's validated payment mode (DEMO in dev or RAZORPAY)
    const provider = getPaymentProvider(config.paymentProvider);
    const isDemoOrder = provider.name === 'DEMO' || provider.name === 'MOCK';
    const receiptId = `${isDemoOrder ? 'demo_rcpt' : 'rcpt'}_${milestone.id.slice(0, 8)}_${Date.now().toString(36)}`;

    const orderResult = await provider.createOrder({
      amount: totalAmount,
      minorUnits: totalMinorUnits,
      currency: milestone.currency,
      receiptId,
      notes: {
        milestoneId: milestone.id,
        contractId: contract.id,
        sellerId: req.user.id,
        freelancerId: contract.freelancerUserId,
      },
    });

    const payment = db.createPayment({
      projectId: milestone.projectId,
      contractId: contract.id,
      milestoneId: milestone.id,
      sellerId: req.user.id,
      freelancerId: contract.freelancerUserId,
      amount: milestone.amount,
      minorUnits: milestone.minorUnits,
      currency: milestone.currency,
      platformFee,
      platformFeeMinorUnits: platformFee * 100,
      platformFeeRate: settings.defaultPlatformFeeRate,
      taxAmount,
      taxRate,
      totalAmount,
      totalAmountMinorUnits: totalMinorUnits,
      provider: provider.name as any,
      providerOrderId: orderResult.providerOrderId,
      status: 'CHECKOUT_PENDING',
      paymentType: 'MILESTONE_FUNDING',
      metadata: {
        receiptId,
        checkoutKeyId: orderResult.checkoutKeyId,
        milestoneTitle: milestone.title,
        isTestTransaction: isDemoOrder || Boolean(orderResult.metadata?.isTestTransaction),
        demoMode: isDemoOrder,
        mockMode: isDemoOrder,
        providerMode: provider.name,
        ...(isDemoOrder ? { notice: 'DEV DEMO TEST TRANSACTION — No real funds charged' } : {}),
      },
    });

    res.status(201).json({
      success: true,
      data: {
        payment,
        order: {
          id: orderResult.providerOrderId,
          amount: totalAmount,
          minorUnits: totalMinorUnits,
          currency: milestone.currency,
          keyId: orderResult.checkoutKeyId,
          milestoneTitle: milestone.title,
          subtotal: milestone.amount,
          platformFee,
          taxAmount,
          totalAmount,
          providerMode: provider.name,
          isTestMode: isDemoOrder || Boolean(orderResult.metadata?.isTestTransaction),
          demoMode: isDemoOrder,
          mockMode: isDemoOrder,
        },
      },
    });
  } catch (err: any) {
    console.error('createPaymentOrder error:', err);
    const msg = err?.message || 'Payment initiation failed';
    if (msg.includes('PAYMENTS_DISABLED')) {
      res.status(503).json({ success: false, message: msg, code: 'PAYMENTS_DISABLED' });
      return;
    }
    if (msg.includes('PAYMENT_PROVIDER_UNCONFIGURED')) {
      res.status(503).json({ success: false, message: msg, code: 'PAYMENT_PROVIDER_UNCONFIGURED' });
      return;
    }
    res.status(500).json({ success: false, message: msg, code: 'SERVER_ERROR' });
  }
}

export async function confirmMockPayment(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (config.paymentProvider === 'DISABLED') {
      res.status(503).json({
        success: false,
        code: 'PAYMENTS_DISABLED',
        message: 'Payment integration is currently being configured. Demo and real payments are disabled.',
      });
      return;
    }

    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized', code: 'UNAUTHORIZED' });
      return;
    }

    if (config.isProduction || config.paymentProvider !== 'DEMO') {
      res.status(403).json({
        success: false,
        code: 'DEMO_PAYMENT_DISABLED',
        message: 'Demo payment confirmation is only permitted in development when PAYMENT_PROVIDER=DEMO.',
      });
      return;
    }

    const { providerOrderId, simulateFailure } = req.body || {};
    if (!providerOrderId) {
      res.status(400).json({ success: false, message: 'providerOrderId is required', code: 'VALIDATION_ERROR' });
      return;
    }

    const payment = db.findPaymentByOrderId(providerOrderId);
    if (!payment) {
      res.status(404).json({ success: false, message: 'Matching mock order not found', code: 'NOT_FOUND' });
      return;
    }

    if (payment.sellerId !== req.user.id && req.user.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Unauthorized for this payment', code: 'FORBIDDEN' });
      return;
    }

    if (payment.provider !== 'DEMO' && payment.provider !== 'MOCK') {
      res.status(400).json({
        success: false,
        code: 'NOT_A_DEMO_ORDER',
        message: 'Only development DEMO orders can be confirmed via the demo test endpoint.',
      });
      return;
    }

    if (simulateFailure) {
      db.updatePayment(payment.id, {
        status: 'FAILED',
        failedAt: new Date().toISOString(),
        metadata: {
          ...payment.metadata,
          isTestTransaction: true,
          demoMode: true,
          mockMode: true,
          simulatedOutcome: 'DECLINED',
        },
      });
      res.status(400).json({
        success: false,
        code: 'DEMO_PAYMENT_DECLINED',
        message: 'Simulated test payment failure recorded (Dev Demo Mode).',
      });
      return;
    }

    const provider = getPaymentProvider('DEMO') as MockPaymentProvider;
    const demoPaymentId = `demo_pay_${crypto.randomBytes(6).toString('hex')}`;
    const demoSignature = provider.generateSignature(providerOrderId, demoPaymentId);

    const verification = await provider.verifyPayment({
      providerOrderId,
      providerPaymentId: demoPaymentId,
      providerSignature: demoSignature,
      expectedMinorUnits: payment.totalAmountMinorUnits,
      expectedCurrency: payment.currency,
    });

    if (!verification.verified) {
      res.status(400).json({
        success: false,
        message: 'Demo payment HMAC verification failed.',
        code: 'PAYMENT_VERIFICATION_FAILED',
      });
      return;
    }

    payment.providerPaymentId = demoPaymentId;
    payment.providerSignature = demoSignature;
    payment.metadata = {
      ...payment.metadata,
      isTestTransaction: true,
      demoMode: true,
      mockMode: true,
      environment: 'DEVELOPMENT_DEMO',
      notice: 'DEV DEMO TEST TRANSACTION — No real money processed',
    };
    const result = db.completeMilestoneFunding(payment.milestoneId, payment.id);

    db.createAuditLog({
      userId: req.user.id,
      userEmail: req.user.email,
      action: 'DEMO_PAYMENT_CONFIRMED',
      details: {
        paymentId: payment.id,
        milestoneId: payment.milestoneId,
        providerOrderId,
        demoPaymentId,
        amount: payment.totalAmount,
        currency: payment.currency,
        isTestTransaction: true,
      },
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      isTestTransaction: true,
      message: '[DEV DEMO] Test milestone payment confirmed. No real money was charged.',
      data: {
        payment: result.payment,
        milestone: result.milestone,
        invoice: result.invoice,
        isTestTransaction: true,
      },
    });
  } catch (err: any) {
    console.error('confirmMockPayment error:', err);
    res.status(500).json({ success: false, message: err?.message || 'Demo confirmation failed', code: 'SERVER_ERROR' });
  }
}

export async function verifyPayment(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (config.paymentProvider === 'DISABLED') {
      res.status(503).json({
        success: false,
        code: 'PAYMENTS_DISABLED',
        message: 'Payment integration is currently being configured. Payment verification is disabled.',
      });
      return;
    }

    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized', code: 'UNAUTHORIZED' });
      return;
    }

    const { providerOrderId, providerPaymentId, providerSignature } = req.body;
    if (!providerOrderId || !providerPaymentId) {
      res.status(400).json({
        success: false,
        message: 'Order ID and Payment ID are required for verification',
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const payment = db.findPaymentByOrderId(providerOrderId);
    if (!payment) {
      res.status(404).json({ success: false, message: 'Matching payment order not found', code: 'NOT_FOUND' });
      return;
    }

    if (payment.sellerId !== req.user.id && req.user.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Unauthorized for this payment', code: 'FORBIDDEN' });
      return;
    }

    const isDemo = payment.provider === 'DEMO' || payment.provider === 'MOCK';
    if (isDemo && config.isProduction) {
      res.status(403).json({
        success: false,
        message: 'Demo payments cannot be verified in production.',
        code: 'PAYMENTS_DISABLED',
      });
      return;
    }

    const provider = getPaymentProvider(payment.provider);
    const verification = await provider.verifyPayment({
      providerOrderId,
      providerPaymentId,
      providerSignature: providerSignature || '',
      expectedMinorUnits: payment.totalAmountMinorUnits,
      expectedCurrency: payment.currency,
    });

    if (!verification.verified) {
      db.updatePayment(payment.id, {
        status: 'FAILED',
        failedAt: new Date().toISOString(),
      });
      res.status(400).json({
        success: false,
        message: 'Payment verification failed. Invalid gateway signature or payment was declined.',
        code: 'PAYMENT_VERIFICATION_FAILED',
      });
      return;
    }

    payment.providerPaymentId = providerPaymentId;
    payment.providerSignature = providerSignature;
    const result = db.completeMilestoneFunding(payment.milestoneId, payment.id);

    res.json({
      success: true,
      message: isDemo
        ? '[DEV DEMO] Test payment verified! Milestone marked funded in development mode.'
        : 'Payment verified successfully! Milestone funds are now secured in escrow.',
      data: {
        payment: result.payment,
        milestone: result.milestone,
        invoice: result.invoice,
        isTestTransaction: isDemo,
      },
    });
  } catch (err: any) {
    console.error('verifyPayment error:', err);
    const msg = err?.message || 'Payment verification failed';
    if (msg.includes('PAYMENTS_DISABLED')) {
      res.status(503).json({ success: false, message: msg, code: 'PAYMENTS_DISABLED' });
      return;
    }
    if (msg.includes('PAYMENT_PROVIDER_UNCONFIGURED')) {
      res.status(503).json({ success: false, message: msg, code: 'PAYMENT_PROVIDER_UNCONFIGURED' });
      return;
    }
    res.status(500).json({ success: false, message: msg, code: 'SERVER_ERROR' });
  }
}

export async function getPaymentById(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const { id } = req.params;
    const payment = db.findPaymentById(id);
    if (!payment) {
      res.status(404).json({ success: false, message: 'Payment not found', code: 'NOT_FOUND' });
      return;
    }

    if (payment.sellerId !== req.user.id && payment.freelancerId !== req.user.id && req.user.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Unauthorized', code: 'FORBIDDEN' });
      return;
    }

    const invoice = db.findInvoiceByPaymentId(payment.id);
    res.json({
      success: true,
      data: { payment, invoice },
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch payment', code: 'SERVER_ERROR' });
  }
}

export async function getMyPayments(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const payments =
      req.user.role === 'SELLER'
        ? db.listPayments({ sellerId: req.user.id })
        : db.listPayments({ freelancerId: req.user.id });

    const detailed = payments.map((p) => {
      const ms = db.findMilestoneById(p.milestoneId);
      const inv = db.findInvoiceByPaymentId(p.id);
      return {
        ...p,
        milestoneTitle: ms?.title || 'Project Milestone',
        invoiceNumber: inv?.invoiceNumber,
        isTestTransaction: p.provider === 'DEMO' || p.provider === 'MOCK' || Boolean(p.metadata?.isTestTransaction),
      };
    });

    res.json({
      success: true,
      data: { payments: detailed },
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch payments', code: 'SERVER_ERROR' });
  }
}

export async function handleWebhook(req: Request, res: Response): Promise<void> {
  try {
    if (config.paymentProvider === 'DISABLED') {
      res.status(503).json({
        success: false,
        code: 'PAYMENTS_DISABLED',
        message: 'Payment integration is currently being configured. Payment webhooks are disabled.',
      });
      return;
    }

    const signature = (req.headers['x-razorpay-signature'] || req.headers['stripe-signature'] || '') as string;
    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);

    const provider = getPaymentProvider('RAZORPAY');
    const verification = await provider.verifyWebhook(rawBody, signature, req.headers as Record<string, string>);

    if (!verification.isValid) {
      res.status(400).json({ success: false, message: 'Invalid webhook signature' });
      return;
    }

    if (db.hasWebhookBeenProcessed(verification.providerEventId)) {
      res.json({ success: true, message: 'Webhook already processed (idempotent)' });
      return;
    }

    db.recordProcessedWebhook(verification.providerEventId, provider.name, verification.eventType);

    if (verification.eventType === 'payment.captured' && verification.data.providerOrderId) {
      const payment = db.findPaymentByOrderId(verification.data.providerOrderId);
      if (payment && payment.status !== 'PAID') {
        payment.providerPaymentId = verification.data.providerPaymentId || payment.providerPaymentId;
        db.completeMilestoneFunding(payment.milestoneId, payment.id);
      }
    }

    res.json({ success: true, received: true });
  } catch (err: any) {
    console.error('Webhook processing error:', err);
    const msg = err?.message || 'Webhook handler error';
    if (msg.includes('UNCONFIGURED') || msg.includes('PAYMENTS_DISABLED')) {
      res.status(503).json({ success: false, message: msg, code: 'PAYMENTS_DISABLED' });
      return;
    }
    res.status(500).json({ success: false, message: msg });
  }
}
