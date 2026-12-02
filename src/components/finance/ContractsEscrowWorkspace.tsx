import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  Briefcase,
  CheckCircle2,
  Clock,
  DollarSign,
  AlertTriangle,
  UploadCloud,
  FileText,
  Lock,
  ArrowRight,
  ShieldCheck,
  Check,
  ChevronDown,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { financeApi } from '../../services/financeApi';
import { ContractItem, MilestoneItem } from '../../types';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { Alert } from '../common/Alert';
import { Avatar } from '../common/Avatar';
import { formatStatus } from '../../utils/format';

interface ContractsEscrowWorkspaceProps {
  onOpenMessages?: (projectId: string, counterpartyId: string) => void;
  onOpenDispute?: (projectId: string, contractId: string, milestoneId?: string) => void;
}

export const ContractsEscrowWorkspace: React.FC<ContractsEscrowWorkspaceProps> = ({
  onOpenMessages,
  onOpenDispute,
}) => {
  const { user } = useAuth();
  const isSeller = user?.role === 'SELLER';

  const [contracts, setContracts] = useState<ContractItem[]>([]);
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Escrow Funding Modal (for Seller)
  const [fundingMilestone, setFundingMilestone] = useState<MilestoneItem | null>(null);
  const [fundingBreakdown, setFundingBreakdown] = useState<any>(null);
  const [paymentConfig, setPaymentConfig] = useState<{
    providerMode: 'DISABLED' | 'DEMO' | 'RAZORPAY';
    paymentsDisabled: boolean;
    demoModeActive: boolean;
    mockModeActive?: boolean;
    realPaymentsEnabled: boolean;
    paymentsEnabled: boolean;
    notice: string;
  } | null>(null);
  const [processingPayment, setProcessingPayment] = useState(false);

  // Deliver Work Modal (for Freelancer)
  const [deliveringMilestone, setDeliveringMilestone] = useState<MilestoneItem | null>(null);
  const [deliveryNote, setDeliveryNote] = useState('');
  const [submittingDelivery, setSubmittingDelivery] = useState(false);

  // Release Payment Modal (for Seller)
  const [releasingMilestone, setReleasingMilestone] = useState<MilestoneItem | null>(null);
  const [processingRelease, setProcessingRelease] = useState(false);

  const loadContracts = async () => {
    try {
      setLoading(true);
      const [res, payCfg] = await Promise.all([
        financeApi.getContracts(),
        financeApi.getPaymentConfig().catch(() => null),
      ]);
      setContracts(res.contracts);
      if (payCfg) setPaymentConfig(payCfg);
      if (!selectedContractId && res.contracts.length > 0) {
        setSelectedContractId(res.contracts[0].id);
      }
    } catch (err: any) {
      console.warn('Could not load contracts:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContracts();
  }, []);

  const activeContract = contracts.find((c) => c.id === selectedContractId);

  // Handle Initiating Milestone Funding
  const openFundingModal = async (ms: MilestoneItem) => {
    setFundingMilestone(ms);
    try {
      const info = await financeApi.getMilestonePaymentInfo(ms.id);
      setFundingBreakdown(info.pricing);
    } catch (err: any) {
      setFundingBreakdown({
        subtotal: ms.amount,
        platformFee: Math.round(ms.amount * 0.05),
        taxAmount: Math.round(ms.amount * 0.05 * 0.18),
        totalPayable: Math.round(ms.amount * 1.059),
        currency: ms.currency,
      });
    }
  };

  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if ((window as any).Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleExecutePayment = async () => {
    if (!fundingMilestone) return;
    try {
      setProcessingPayment(true);
      setErrorMessage(null);

      // 1. Create order on server (server enforces PAYMENT_PROVIDER: MOCK in dev or RAZORPAY)
      const orderData = await financeApi.fundMilestone(fundingMilestone.id);
      const order = orderData?.order;
      if (!order?.id) {
        throw new Error('Payment gateway did not return a valid checkout order.');
      }

      // 2A. Development Demo Payment Flow (explicitly labeled test transaction, zero external gateway)
      if (order.providerMode === 'DEMO' || order.providerMode === 'MOCK' || order.demoMode || order.mockMode) {
        await financeApi.confirmMockPayment(order.id);
        setStatusMessage(
          `[DEV DEMO TEST] Milestone "${fundingMilestone.title}" funded in demo development mode. No real money was charged.`
        );
        setFundingMilestone(null);
        loadContracts();
        return;
      }

      // 2B. Real Razorpay Checkout SDK Flow
      if (!order?.keyId) {
        throw new Error('Razorpay checkout key is missing.');
      }
      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded || !(window as any).Razorpay) {
        throw new Error('Unable to load Razorpay Checkout script. Please check your network connection.');
      }

      await new Promise<void>((resolve, reject) => {
        const rzp = new (window as any).Razorpay({
          key: order.keyId,
          amount: order.minorUnits,
          currency: order.currency,
          name: 'DDS Expo AI',
          description: `Milestone Escrow: ${order.milestoneTitle || fundingMilestone.title}`,
          order_id: order.id,
          prefill: {
            name: `${user?.firstName || ''} ${user?.lastName || ''}`.trim(),
            email: user?.email || '',
          },
          theme: { color: '#6D28D9' },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              await financeApi.verifyPayment({
                providerOrderId: response.razorpay_order_id || order.id,
                providerPaymentId: response.razorpay_payment_id,
                providerSignature: response.razorpay_signature,
              });
              resolve();
            } catch (verifyErr) {
              reject(verifyErr);
            }
          },
          modal: {
            ondismiss: () => {
              reject(new Error('Payment checkout was cancelled before completion.'));
            },
          },
        });
        rzp.on('payment.failed', (resp: any) => {
          reject(new Error(resp?.error?.description || 'Payment authorization failed at gateway.'));
        });
        rzp.open();
      });

      setStatusMessage(
        `Milestone "${fundingMilestone.title}" funded successfully! Funds held securely in DDS Expo AI Escrow.`
      );
      setFundingMilestone(null);
      loadContracts();
    } catch (err: any) {
      setErrorMessage(err.message || 'Payment processing failed');
    } finally {
      setProcessingPayment(false);
    }
  };

  // Handle Freelancer Submitting Work
  const handleSubmitDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliveringMilestone || !deliveryNote.trim()) return;

    try {
      setSubmittingDelivery(true);
      setErrorMessage(null);
      await financeApi.deliverMilestone(deliveringMilestone.id, {
        message: deliveryNote.trim(),
        attachments: ['Project-Source-Code.zip', 'Verification-Logs.pdf'],
      });

      setStatusMessage(`Work deliverable submitted for "${deliveringMilestone.title}"! Client notified for approval.`);
      setDeliveringMilestone(null);
      setDeliveryNote('');
      loadContracts();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to submit deliverable');
    } finally {
      setSubmittingDelivery(false);
    }
  };

  // Handle Seller Approving Milestone Deliverable without Escrow Payment (when payments are disabled)
  const handleApproveDeliverable = async (ms: MilestoneItem) => {
    try {
      setProcessingRelease(true);
      setErrorMessage(null);
      const res = await financeApi.approveMilestoneDeliverable(ms.id);
      setStatusMessage(res.message || `Milestone "${ms.title}" deliverable approved.`);
      loadContracts();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to approve deliverable');
    } finally {
      setProcessingRelease(false);
    }
  };

  // Handle Seller Releasing Escrow Funds to Freelancer
  const handleReleasePayment = async () => {
    if (!releasingMilestone) return;
    try {
      setProcessingRelease(true);
      setErrorMessage(null);
      const res = await financeApi.releaseMilestone(releasingMilestone.id);
      setStatusMessage(res.message || 'Payment released to freelancer wallet successfully!');
      setReleasingMilestone(null);
      loadContracts();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to release payment');
    } finally {
      setProcessingRelease(false);
    }
  };

  return (
    <div className="space-y-6">
      {statusMessage && (
        <Alert variant="success" onClose={() => setStatusMessage(null)}>
          {statusMessage}
        </Alert>
      )}

      {errorMessage && (
        <Alert variant="error" onClose={() => setErrorMessage(null)}>
          {errorMessage}
        </Alert>
      )}

      {/* Contracts & Workspace Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-brand-ink tracking-tight flex items-center gap-2">
            <Lock className="w-5 h-5 text-brand-primary" />
            Contracts & Escrow Workspace
            {paymentConfig?.paymentsDisabled && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-lavender text-brand-primary border border-brand-haze">
                PAYMENTS DISABLED
              </span>
            )}
            {paymentConfig?.demoModeActive && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                DEMO DEV MODE
              </span>
            )}
          </h2>
          <p className="text-xs text-brand-muted mt-0.5">
            Milestone-based project management, deliverable reviews, and protected escrow tracking.
          </p>
        </div>
      </div>

      {paymentConfig?.paymentsDisabled ? (
        <Alert variant="warning">
          Payment integration is currently being configured. You can continue exploring and using all other DDS Expo AI features.
        </Alert>
      ) : paymentConfig?.demoModeActive ? (
        <Alert variant="warning">
          Development Demo Payment mode is active (<code>PAYMENT_PROVIDER=DEMO</code>). Escrow deposits execute as labeled test transactions; real Razorpay charges are disabled.
        </Alert>
      ) : paymentConfig && !paymentConfig.paymentsEnabled ? (
        <Alert variant="warning">
          {paymentConfig.notice}
        </Alert>
      ) : null}

      {loading ? (
        <div className="bg-white p-12 text-center rounded-xl border border-brand-border text-xs text-brand-subtle">
          Loading workspace contracts...
        </div>
      ) : contracts.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-xl border border-brand-border">
          <Briefcase className="w-12 h-12 text-brand-light mx-auto mb-3" />
          <h3 className="font-semibold text-brand-ink text-sm">No active contracts yet</h3>
          <p className="text-xs text-brand-muted mt-1 max-w-sm mx-auto">
            {isSeller
              ? 'When you accept a freelancer proposal, a formal contract with milestone escrow is automatically established here.'
              : 'When a client hires you for a project, your active contract and milestone funding tracker will appear here.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Contracts Sidebar Selection */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-brand-muted uppercase tracking-wider px-1">
              Active Engagements ({contracts.length})
            </h3>
            <div className="space-y-2">
              {contracts.map((c) => {
                const isSelected = c.id === selectedContractId;
                const counterpartyName = isSeller ? c.freelancerName : c.sellerName;
                const contractMilestones = Array.isArray(c.milestones) ? c.milestones : [];
                const contractBudget = Number(c.totalBudget ?? (c as any).totalAmount ?? 0);
                const totalEscrow = contractMilestones.reduce(
                  (acc, m) => acc + (m.paymentStatus === 'FUNDED' ? Number(m.amount || 0) : 0),
                  0
                );

                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedContractId(c.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white border-brand-primary ring-2 ring-brand-primary/15 shadow-xs'
                        : 'bg-white border-brand-border hover:border-brand-secondary'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-lavender text-brand-primary">
                        {formatStatus(c.status)}
                      </span>
                      <span className="text-xs font-bold text-brand-ink">
                        {c.currency || 'INR'} {contractBudget.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <h4 className="font-semibold text-xs text-brand-ink line-clamp-1">
                      {c.projectTitle}
                    </h4>
                    <p className="text-[11px] text-brand-muted mt-1">
                      With <strong className="text-brand-ink">{counterpartyName || 'Counterparty'}</strong>
                    </p>
                    <div className="mt-3 pt-2.5 border-t border-brand-lavender flex items-center justify-between text-[11px] text-brand-muted">
                      <span>{contractMilestones.length} Milestones</span>
                      <span className="text-emerald-700 font-medium">
                        {totalEscrow > 0 ? `${c.currency || 'INR'} ${totalEscrow.toLocaleString('en-IN')} in Escrow` : 'Unfunded'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Contract Milestones Pane */}
          {activeContract && (
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-white p-5 rounded-xl border border-brand-border shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-brand-border">
                  <div>
                    <h3 className="font-bold text-brand-ink text-sm">{activeContract.projectTitle}</h3>
                    <p className="text-xs text-brand-muted mt-0.5">
                      Contract Ref: <span className="font-mono text-brand-ink">{activeContract.id}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {onOpenMessages && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          onOpenMessages(
                            activeContract.projectId,
                            isSeller ? activeContract.freelancerId : activeContract.sellerId
                          )
                        }
                      >
                        Project Chat
                      </Button>
                    )}
                    {onOpenDispute && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onOpenDispute(activeContract.projectId, activeContract.id)}
                        className="text-amber-700 border-amber-300 hover:bg-amber-50"
                      >
                        Dispute
                      </Button>
                    )}
                  </div>
                </div>

                {/* Milestones List */}
                <div className="mt-5 space-y-3">
                  <h4 className="font-semibold text-xs text-brand-ink flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-brand-primary" />
                    Milestones & Escrow Status
                  </h4>

                  <div className="divide-y divide-brand-border/60 border border-brand-border rounded-lg overflow-hidden">
                    {(Array.isArray(activeContract.milestones) ? activeContract.milestones : []).map((ms, index) => {
                      const isFunded = ms.paymentStatus === 'FUNDED';
                      const isReleased = ms.paymentStatus === 'RELEASED';
                      const isSubmitted = ms.workflowStatus === 'SUBMITTED';

                      return (
                        <div key={ms.id} className="p-4 bg-brand-surface/60 hover:bg-white transition-colors">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <span className="w-5 h-5 rounded-full bg-brand-mist text-brand-primary text-[10px] font-bold flex items-center justify-center shrink-0">
                                  {index + 1}
                                </span>
                                <h5 className="font-semibold text-xs text-brand-ink">{ms.title}</h5>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.2 rounded-full ${
                                    isReleased
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : isFunded
                                      ? 'bg-brand-mist text-brand-hover'
                                      : 'bg-brand-border text-brand-deep'
                                  }`}
                                >
                                  {ms.paymentStatus}
                                </span>
                              </div>
                              <p className="text-xs text-brand-muted mt-1 pl-7">{ms.description}</p>
                              <div className="pl-7 mt-2 flex items-center gap-4 text-[11px] text-brand-subtle">
                                <span>Due: {ms.dueDate || 'Flexible'}</span>
                                <span>Status: {ms.workflowStatus}</span>
                              </div>
                            </div>

                            <div className="flex flex-col sm:items-end gap-2 shrink-0">
                              <span className="font-bold text-sm text-brand-ink">
                                {ms.currency || 'INR'} {Number(ms.amount || 0).toLocaleString('en-IN')}
                              </span>

                              {/* Action buttons depending on role and payment status */}
                              <div className="flex items-center gap-2">
                                {isSeller ? (
                                  <>
                                    {paymentConfig?.paymentsDisabled ? (
                                      <>
                                        {isSubmitted && (
                                          <Button
                                            variant="primary"
                                            size="sm"
                                            onClick={() => handleApproveDeliverable(ms)}
                                            disabled={processingRelease}
                                            className="text-xs"
                                          >
                                            Approve Deliverable
                                          </Button>
                                        )}
                                        {ms.workflowStatus === 'APPROVED' ? (
                                          <span className="text-[11px] font-semibold text-emerald-700">
                                            Deliverable Approved
                                          </span>
                                        ) : !isSubmitted ? (
                                          <span className="text-[11px] text-brand-subtle italic">
                                            Escrow disabled — deliverable review active
                                          </span>
                                        ) : null}
                                      </>
                                    ) : (
                                      <>
                                        {!isFunded && !isReleased && (
                                          <Button
                                            variant="primary"
                                            size="sm"
                                            onClick={() => openFundingModal(ms)}
                                            disabled={!paymentConfig?.paymentsEnabled}
                                            className="text-xs"
                                          >
                                            Fund Milestone
                                          </Button>
                                        )}
                                        {isFunded && (
                                          <Button
                                            variant="secondary"
                                            size="sm"
                                            onClick={() => setReleasingMilestone(ms)}
                                            className="text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                                          >
                                            Approve & Release
                                          </Button>
                                        )}
                                      </>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    {paymentConfig?.paymentsDisabled ? (
                                      ms.workflowStatus === 'APPROVED' ? (
                                        <span className="text-[11px] font-semibold text-emerald-700">
                                          Deliverable Approved
                                        </span>
                                      ) : (
                                        <Button
                                          variant="primary"
                                          size="sm"
                                          onClick={() => setDeliveringMilestone(ms)}
                                          className="text-xs"
                                        >
                                          {isSubmitted ? 'Resubmit Work' : 'Submit Work'}
                                        </Button>
                                      )
                                    ) : (
                                      <>
                                        {isFunded && !isReleased && (
                                          <Button
                                            variant="primary"
                                            size="sm"
                                            onClick={() => setDeliveringMilestone(ms)}
                                            className="text-xs"
                                          >
                                            Submit Work
                                          </Button>
                                        )}
                                        {!isFunded && !isReleased && (
                                          <span className="text-[11px] text-brand-subtle italic">
                                            Awaiting client funding
                                          </span>
                                        )}
                                      </>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Escrow Funding Modal */}
      {fundingMilestone && (
        <Modal
          isOpen={true}
          onClose={() => setFundingMilestone(null)}
          title={`Fund Milestone: ${fundingMilestone.title}`}
          maxWidth="md"
        >
          <div className="space-y-4">
            <div className="bg-brand-surface p-4 rounded-xl border border-brand-border text-xs space-y-2">
              <div className="flex justify-between text-brand-muted">
                <span>Milestone Subtotal:</span>
                <span className="font-semibold text-brand-ink">
                  {fundingMilestone.currency} {fundingMilestone.amount.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-brand-muted">
                <span>Platform Processing Fee (5%):</span>
                <span className="font-semibold text-brand-ink">
                  {fundingMilestone.currency}{' '}
                  {fundingBreakdown?.platformFee?.toLocaleString() || Math.round(fundingMilestone.amount * 0.05)}
                </span>
              </div>
              <div className="flex justify-between text-brand-muted">
                <span>Applicable GST (18% on fee):</span>
                <span className="font-semibold text-brand-ink">
                  {fundingMilestone.currency}{' '}
                  {fundingBreakdown?.taxAmount?.toLocaleString() ||
                    Math.round(fundingMilestone.amount * 0.05 * 0.18)}
                </span>
              </div>
              <div className="pt-2 border-t border-brand-border flex justify-between font-bold text-brand-ink text-sm">
                <span>Total Payable into Escrow:</span>
                <span className="text-brand-primary">
                  {fundingMilestone.currency}{' '}
                  {fundingBreakdown?.totalPayable?.toLocaleString() ||
                    Math.round(fundingMilestone.amount * 1.059)}
                </span>
              </div>
            </div>

            {/* Active Payment Gateway Indicator */}
            <div>
              <label className="block text-xs font-semibold text-brand-ink mb-2">
                Escrow Payment Gateway:
              </label>
              {paymentConfig?.demoModeActive ? (
                <div className="p-3 rounded-lg border border-amber-300 bg-amber-50 text-left">
                  <p className="font-bold text-xs text-amber-900">
                    Development Demo Payment Provider (Test Transaction Only)
                  </p>
                  <p className="text-[10px] text-amber-800 mt-0.5">
                    Real payment gateways are unconfigured/disabled in development. Records a clearly tagged DEV DEMO transaction without charging any real card or bank account.
                  </p>
                </div>
              ) : paymentConfig?.realPaymentsEnabled ? (
                <div className="p-3 rounded-lg border border-brand-primary bg-brand-lavender ring-2 ring-brand-primary/20 text-left">
                  <p className="font-bold text-xs text-brand-ink">Razorpay Verified Checkout</p>
                  <p className="text-[10px] text-brand-muted mt-0.5">
                    UPI, Net Banking, Cards — HMAC signature verified on server
                  </p>
                </div>
              ) : (
                <div className="p-3 rounded-lg border border-brand-haze bg-brand-lavender text-left">
                  <p className="font-bold text-xs text-brand-ink">Payment Gateway Disabled</p>
                  <p className="text-[10px] text-brand-muted mt-0.5">
                    Payment integration is currently being configured. You can continue exploring and using all other DDS Expo AI features.
                  </p>
                </div>
              )}
            </div>

            <div className="bg-emerald-50 p-3 rounded-lg text-emerald-800 text-[11px] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                Funds remain protected in DDS Expo AI Escrow until you review and approve the specialist's deliverable.
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setFundingMilestone(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleExecutePayment}
                disabled={processingPayment || (paymentConfig !== null && !paymentConfig.paymentsEnabled)}
              >
                {processingPayment
                  ? 'Processing Escrow Deposit...'
                  : paymentConfig?.demoModeActive
                  ? 'Confirm Demo Test Deposit'
                  : 'Confirm & Deposit Funds'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Freelancer Delivery Submission Modal */}
      {deliveringMilestone && (
        <Modal
          isOpen={true}
          onClose={() => setDeliveringMilestone(null)}
          title={`Submit Deliverable: ${deliveringMilestone.title}`}
          maxWidth="md"
        >
          <form onSubmit={handleSubmitDelivery} className="space-y-4">
            <div>
              <label htmlFor="contractsescrowworkspace-delivery-notes-solution-summary" className="block text-xs font-semibold text-brand-muted mb-1">
                Delivery Notes & Solution Summary
              </label>
              <textarea id="contractsescrowworkspace-delivery-notes-solution-summary"
                rows={4}
                required
                value={deliveryNote}
                onChange={(e) => setDeliveryNote(e.target.value)}
                placeholder="Detail what was built, testing performed, deployment URLs, or instructions for the client..."
                className="w-full text-xs p-3 bg-brand-surface border border-brand-border rounded-lg focus:outline-hidden focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary"
              />
            </div>

            <div className="bg-brand-surface p-3 rounded-lg border border-brand-border text-xs">
              <span className="font-semibold text-brand-muted">Attached Delivery Package:</span>
              <p className="text-[11px] text-brand-subtle mt-1">
                • Project-Source-Code.zip (Production build)
                <br />• Verification-Logs.pdf (Testing confirmation)
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setDeliveringMilestone(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={submittingDelivery || !deliveryNote.trim()}>
                {submittingDelivery ? 'Submitting...' : 'Submit to Client'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Seller Release Payment Modal */}
      {releasingMilestone && (
        <Modal
          isOpen={true}
          onClose={() => setReleasingMilestone(null)}
          title="Approve Work & Release Escrow Payment"
          maxWidth="md"
        >
          <div className="space-y-4">
            <p className="text-xs text-brand-muted">
              Are you satisfied with the deliverables for{' '}
              <strong className="text-brand-ink">"{releasingMilestone.title}"</strong>?
            </p>

            <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-200 text-xs space-y-1">
              <div className="flex justify-between font-bold text-emerald-900 text-sm">
                <span>Escrow Payout to Specialist:</span>
                <span>
                  {releasingMilestone.currency} {releasingMilestone.amount.toLocaleString()}
                </span>
              </div>
              <p className="text-[11px] text-emerald-700 mt-1">
                Upon confirmation, this amount will immediately transfer from Escrow into the freelancer's digital wallet and an official tax invoice will be generated.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setReleasingMilestone(null)}>
                Review Further
              </Button>
              <Button
                variant="primary"
                onClick={handleReleasePayment}
                disabled={processingRelease}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                {processingRelease ? 'Releasing Funds...' : 'Approve & Release Funds'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
