import { prisma } from '../lib/prisma.js';
import { sendPaymentReceiptEmail, sendTemplateEmail } from './ses.js';
import { sendWhatsAppPaymentConfirmation, type WhatsAppSendResult } from './whatsapp.js';

/**
 * Central purchase-confirmation notifier.
 *
 * EVERY successful-payment path funnels through here — Razorpay /verify,
 * webhook payment.captured / order.paid, subscription.charged (autopay),
 * and offline/admin-recorded manual payments — so the member always gets
 * the same confirmation email(s) + WhatsApp + in-app notification with
 * plan, amount, start/expiry dates, receipt reference and payment method.
 *
 * Idempotency: Payment.confirmationSentAt is claimed with a conditional
 * updateMany (NULL -> now, only while status=VERIFIED) BEFORE anything
 * is sent. Verify-vs-webhook races and duplicate deliveries therefore
 * send exactly once; losers return { claimed: false } immediately.
 *
 * Failure handling: if BOTH email and WhatsApp hard-fail (SES/Meta
 * error — dry-run/disabled counts as handled, not failed), the claim is
 * released so a later duplicate verify/webhook delivery can retry. If
 * at least one channel succeeds, the claim is kept: re-sending would
 * duplicate the channel that worked. There is no background retry
 * queue; a payment whose confirmation failed on every channel and is
 * never re-delivered stays unconfirmed until an admin re-triggers by
 * clearing confirmationSentAt (flagged in the handoff report).
 *
 * Never throws.
 */

export interface PurchaseConfirmationData {
  paymentId: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  planLabel: string;
  amountInr: number;
  receiptNumber: string;
  /** Raw Payment.paymentMethod, e.g. RAZORPAY | CASH | UPI | BANK_TRANSFER. */
  paymentMethod: string;
  /** MembershipSubscription.source, e.g. ONLINE | RAZORPAY_AUTOPAY | MANUAL. */
  subscriptionSource: string | null;
  startDate: Date | null;
  expiryDate: Date | null;
  paidAt: Date | null;
}

export interface PurchaseConfirmationResult {
  /** True when this call won the dedupe claim (i.e. it did the sending). */
  claimed: boolean;
  /** True when at least one external channel accepted/handled the message. */
  delivered: boolean;
  emailSent: boolean;
  whatsappSent: boolean;
  /** True when every channel failed and the claim was released for retry. */
  claimReleased: boolean;
}

export interface PurchaseConfirmationDeps {
  claim: (paymentId: string, claimAt: Date) => Promise<boolean>;
  releaseClaim: (paymentId: string, claimAt: Date) => Promise<void>;
  load: (paymentId: string) => Promise<PurchaseConfirmationData | null>;
  sendConfirmationEmail: (data: PurchaseConfirmationData, isRenewal: boolean) => Promise<boolean>;
  sendReceiptEmail: (data: PurchaseConfirmationData) => Promise<boolean>;
  sendWhatsApp: (data: PurchaseConfirmationData) => Promise<WhatsAppSendResult>;
  createInAppNotification: (
    data: PurchaseConfirmationData,
    isRenewal: boolean,
    flags: { sentViaSes: boolean; sentViaWhatsapp: boolean },
  ) => Promise<void>;
}

export function humanizePaymentMethod(paymentMethod: string, subscriptionSource?: string | null): string {
  if (subscriptionSource === 'RAZORPAY_AUTOPAY') return 'Razorpay autopay';
  switch (paymentMethod.toUpperCase()) {
    case 'RAZORPAY':
      return 'Razorpay (online)';
    case 'CASH':
      return 'Cash (at gym)';
    case 'UPI':
      return 'UPI (at gym)';
    case 'BANK_TRANSFER':
      return 'Bank transfer';
    default:
      return paymentMethod;
  }
}

export function formatInr(amountInr: number): string {
  return `₹${amountInr.toLocaleString('en-IN')}`;
}

function dateStr(d: Date | null): string {
  return d ? d.toISOString().slice(0, 10) : '';
}

/** Renewal = the new period starts materially after the payment was made
 *  (stacked on a still-active membership) rather than immediately. */
export function deriveIsRenewal(data: PurchaseConfirmationData): boolean {
  if (!data.startDate || !data.paidAt) return false;
  return data.startDate.getTime() - data.paidAt.getTime() > 24 * 60 * 60 * 1000;
}

const defaultDeps: PurchaseConfirmationDeps = {
  async claim(paymentId, claimAt) {
    const res = await prisma.payment.updateMany({
      where: { id: paymentId, status: 'VERIFIED', confirmationSentAt: null },
      data: { confirmationSentAt: claimAt },
    });
    return res.count === 1;
  },
  async releaseClaim(paymentId, claimAt) {
    // Only release our own claim (matched by timestamp), never a newer one.
    await prisma.payment.updateMany({
      where: { id: paymentId, confirmationSentAt: claimAt },
      data: { confirmationSentAt: null },
    });
  },
  async load(paymentId) {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: { plan: true, user: { select: { id: true, fullName: true, email: true, phone: true } }, subscription: true },
    });
    if (!payment) return null;
    return {
      paymentId: payment.id,
      userId: payment.userId,
      fullName: payment.user.fullName,
      email: payment.user.email,
      phone: payment.user.phone,
      planLabel: payment.plan.label,
      amountInr: payment.amountInr,
      receiptNumber: payment.receiptNumber,
      paymentMethod: payment.paymentMethod,
      subscriptionSource: payment.subscription?.source ?? null,
      startDate: payment.subscription?.startDate ?? payment.paidAt,
      expiryDate: payment.subscription?.expiryDate ?? null,
      paidAt: payment.paidAt,
    };
  },
  async sendConfirmationEmail(data, isRenewal) {
    const res = await sendTemplateEmail({
      templateKey: isRenewal ? 'renewal_confirmed' : 'membership_confirmed',
      toEmail: data.email,
      variables: {
        fullName: data.fullName,
        planLabel: data.planLabel,
        startDate: dateStr(data.startDate),
        expiryDate: dateStr(data.expiryDate),
        amountInr: String(data.amountInr),
        receiptNumber: data.receiptNumber,
        paymentMethod: humanizePaymentMethod(data.paymentMethod, data.subscriptionSource),
      },
    });
    return res.mode !== 'FAILED';
  },
  async sendReceiptEmail(data) {
    const res = await sendPaymentReceiptEmail({
      toEmail: data.email,
      fullName: data.fullName,
      receiptNumber: data.receiptNumber,
      amountInr: data.amountInr,
      planLabel: data.planLabel,
      startDate: dateStr(data.startDate),
      expiryDate: dateStr(data.expiryDate),
      paymentMethod: humanizePaymentMethod(data.paymentMethod, data.subscriptionSource),
    });
    return res.mode !== 'FAILED';
  },
  sendWhatsApp(data) {
    return sendWhatsAppPaymentConfirmation({
      phone: data.phone,
      fullName: data.fullName,
      planLabel: data.planLabel,
      amount: formatInr(data.amountInr),
      startDate: dateStr(data.startDate),
      expiryDate: dateStr(data.expiryDate),
      receiptNumber: data.receiptNumber,
      paymentMethod: humanizePaymentMethod(data.paymentMethod, data.subscriptionSource),
    });
  },
  async createInAppNotification(data, isRenewal, flags) {
    await prisma.notification.create({
      data: {
        userId: data.userId,
        title: isRenewal ? 'Membership Renewed' : 'Membership Activated',
        message:
          `Your ${data.planLabel} plan is active from ${dateStr(data.startDate)} ` +
          `until ${dateStr(data.expiryDate)}. Amount: ${formatInr(data.amountInr)} ` +
          `via ${humanizePaymentMethod(data.paymentMethod, data.subscriptionSource)}. ` +
          `Receipt: ${data.receiptNumber}`,
        type: 'PAYMENT_VERIFIED',
        channel: 'BOTH',
        sentViaSes: flags.sentViaSes,
        sentViaWhatsapp: flags.sentViaWhatsapp,
      },
    });
  },
};

export async function sendPurchaseConfirmation(
  paymentId: string,
  opts: { isRenewal?: boolean; deps?: PurchaseConfirmationDeps } = {},
): Promise<PurchaseConfirmationResult> {
  const deps = opts.deps ?? defaultDeps;
  const result: PurchaseConfirmationResult = {
    claimed: false,
    delivered: false,
    emailSent: false,
    whatsappSent: false,
    claimReleased: false,
  };
  const claimAt = new Date();
  try {
    result.claimed = await deps.claim(paymentId, claimAt);
    if (!result.claimed) return result; // already confirmed (or not VERIFIED)

    const data = await deps.load(paymentId);
    if (!data) {
      await deps.releaseClaim(paymentId, claimAt).catch(() => undefined);
      result.claimReleased = true;
      return result;
    }
    const isRenewal = opts.isRenewal ?? deriveIsRenewal(data);

    const [confirmationOk, receiptOk, whatsappRes] = await Promise.all([
      deps.sendConfirmationEmail(data, isRenewal).catch((err) => {
        console.error('[notifications] Confirmation email failed:', err);
        return false;
      }),
      deps.sendReceiptEmail(data).catch((err) => {
        console.error('[notifications] Receipt email failed:', err);
        return false;
      }),
      deps.sendWhatsApp(data).catch((err): WhatsAppSendResult => {
        console.error('[notifications] WhatsApp confirmation failed:', err);
        return { sent: false, mode: 'FAILED', error: 'Unexpected error' };
      }),
    ]);

    result.emailSent = confirmationOk || receiptOk;
    result.whatsappSent = whatsappRes.mode !== 'FAILED';
    result.delivered = result.emailSent || result.whatsappSent;

    if (!result.delivered) {
      // Every channel hard-failed: release the claim so the next
      // duplicate verify/webhook delivery retries the whole send.
      await deps.releaseClaim(paymentId, claimAt).catch((err) =>
        console.error('[notifications] Failed to release confirmation claim:', err),
      );
      result.claimReleased = true;
      console.error(
        `[notifications] Purchase confirmation for payment ${paymentId} failed on email and WhatsApp; claim released for retry.`,
      );
      return result;
    }

    try {
      await deps.createInAppNotification(data, isRenewal, {
        sentViaSes: result.emailSent,
        sentViaWhatsapp: result.whatsappSent,
      });
    } catch (err) {
      // In-app failure does not release the claim — external messages
      // already went out and must not be duplicated.
      console.error('[notifications] In-app confirmation notification failed:', err);
    }
    return result;
  } catch (err) {
    console.error('[notifications] Purchase confirmation failed:', err);
    if (result.claimed && !result.delivered) {
      await deps.releaseClaim(paymentId, claimAt).catch(() => undefined);
      result.claimReleased = true;
    }
    return result;
  }
}
