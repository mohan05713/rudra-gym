import type { Prisma } from '@prisma/client';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import {
  buildOrderParams,
  buildSubscriptionParams,
  canActivatePayment,
  ensureRazorpayPlan,
  generateReceiptNumber,
  getRazorpayClient,
  isRazorpayConfigured,
  isWebhookConfigured,
  subscriptionEventAction,
  verifyRazorpaySignature,
  verifySubscriptionSignature,
  verifyWebhookSignature,
  webhookAmountMatches,
} from '../services/razorpay.js';
import { sendPurchaseConfirmation } from '../services/notifications.js';
import { sendTemplateEmail } from '../services/ses.js';
import { logAudit } from '../utils/audit.js';
import { addMonthsClamped } from '../utils/dates.js';

export const paymentRouter = Router();

/**
 * Payments + Razorpay Subscriptions (autopay) + webhook.
 *
 * Idempotency model (duplicate verify calls, webhook retries, and
 * verify-vs-webhook races must never double-activate a membership):
 * - Activation claims the Payment row with a conditional updateMany
 *   (status CREATED|FAILED -> VERIFIED) inside the same DB transaction
 *   that creates the MembershipSubscription. Exactly one caller wins.
 * - Payment.razorpayPaymentId is @unique, so one Razorpay payment can
 *   never fund two memberships.
 * - Confirmation email/WhatsApp/in-app go through
 *   services/notifications.ts, deduped by Payment.confirmationSentAt.
 * - Webhook event ids (x-razorpay-event-id) are recorded in AuditLog
 *   after successful processing; redeliveries short-circuit. (A
 *   dedicated WebhookEvent table is the cleaner long-term home — see
 *   handoff notes.)
 */

function isUniqueViolation(err: unknown): boolean {
  return (err as { code?: string })?.code === 'P2002';
}

function dateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

type PaymentWithRelations = Prisma.PaymentGetPayload<{
  include: { plan: true; user: { select: { id: true; fullName: true; email: true; phone: true } }; subscription: true };
}>;
type SubscriptionWithPlan = Prisma.MembershipSubscriptionGetPayload<{
  include: { plan: true };
}>;

interface ActivationResult {
  alreadyProcessed: boolean;
  payment: PaymentWithRelations;
  subscription: SubscriptionWithPlan | null;
  isRenewal: boolean;
  startDate: Date | null;
  expiryDate: Date | null;
}

/**
 * Whitelisted response DTOs. Prisma rows must never be returned verbatim:
 * a full User row carries passwordHash and live reset/verify/OTP token
 * hashes (QA C-1), and a full Payment row carries razorpaySignature and
 * internal notes. Only the fields below may leave the server.
 */
export function paymentDto(payment: {
  id: string;
  userId: string;
  planId: string;
  subscriptionId: string | null;
  amountInr: number;
  currency: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  status: string;
  paymentMethod: string;
  receiptNumber: string;
  paidAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  plan?: { id: string; label: string; durationMonths: number } | null;
  user?: { id: string; fullName: string; email: string; phone: string } | null;
}) {
  return {
    id: payment.id,
    userId: payment.userId,
    planId: payment.planId,
    subscriptionId: payment.subscriptionId,
    amountInr: payment.amountInr,
    currency: payment.currency,
    razorpayOrderId: payment.razorpayOrderId,
    razorpayPaymentId: payment.razorpayPaymentId,
    status: payment.status,
    paymentMethod: payment.paymentMethod,
    receiptNumber: payment.receiptNumber,
    paidAt: payment.paidAt,
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt,
    ...(payment.plan
      ? {
          plan: {
            id: payment.plan.id,
            label: payment.plan.label,
            durationMonths: payment.plan.durationMonths,
          },
        }
      : {}),
    ...(payment.user
      ? {
          user: {
            id: payment.user.id,
            fullName: payment.user.fullName,
            email: payment.user.email,
            phone: payment.user.phone,
          },
        }
      : {}),
  };
}

export function subscriptionDto(
  subscription: {
    id: string;
    userId: string;
    planId: string;
    status: string;
    startDate: Date;
    expiryDate: Date;
    source: string;
    createdAt: Date;
    updatedAt: Date;
    plan?: { id: string; label: string; durationMonths: number } | null;
  } | null,
) {
  if (!subscription) return null;
  return {
    id: subscription.id,
    userId: subscription.userId,
    planId: subscription.planId,
    status: subscription.status,
    startDate: subscription.startDate,
    expiryDate: subscription.expiryDate,
    source: subscription.source,
    createdAt: subscription.createdAt,
    updatedAt: subscription.updatedAt,
    ...(subscription.plan
      ? {
          plan: {
            id: subscription.plan.id,
            label: subscription.plan.label,
            durationMonths: subscription.plan.durationMonths,
          },
        }
      : {}),
  };
}

/**
 * Activate/extend membership for a paid Payment row, exactly once.
 * Safe to call concurrently from /verify and the webhook.
 */
async function activatePayment(params: {
  paymentId: string;
  razorpayPaymentId: string;
  razorpaySignature?: string;
  source: 'ONLINE' | 'RAZORPAY_AUTOPAY';
  actorId?: string | null;
  ipAddress?: string | null;
}): Promise<ActivationResult | null> {
  const now = new Date();

  // Serializable isolation + retry: two concurrent payments for the same
  // member (e.g. autopay charge racing a manual renewal) must not both
  // stack from the same base expiry and overlap (QA H-3). Postgres
  // aborts one with a serialization failure (Prisma P2034); the retry
  // then stacks on top of the winner's period.
  const runTransaction = () =>
    prisma.$transaction(
      async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { id: params.paymentId },
      include: { plan: true, user: { select: { id: true, fullName: true, email: true, phone: true } }, subscription: true },
    });
    if (!payment) return null;

    if (!canActivatePayment(payment.status)) {
      const subscription = payment.subscriptionId
        ? await tx.membershipSubscription.findUnique({
            where: { id: payment.subscriptionId },
            include: { plan: true },
          })
        : null;
      return {
        alreadyProcessed: true,
        payment,
        subscription,
        isRenewal: false,
        startDate: subscription?.startDate ?? null,
        expiryDate: subscription?.expiryDate ?? null,
      };
    }

    // Atomic claim: only one concurrent caller flips CREATED|FAILED ->
    // VERIFIED. The loser sees count=0 (or a P2002 if the same
    // razorpayPaymentId was claimed by another row) and must not create
    // a second membership.
    const claim = await tx.payment.updateMany({
      where: { id: payment.id, status: { in: ['CREATED', 'FAILED'] } },
      data: {
        status: 'VERIFIED',
        razorpayPaymentId: params.razorpayPaymentId,
        ...(params.razorpaySignature ? { razorpaySignature: params.razorpaySignature } : {}),
        verifiedByServer: true,
        paidAt: now,
      },
    });
    if (claim.count === 0) {
      const fresh = await tx.payment.findUniqueOrThrow({
        where: { id: payment.id },
        include: { plan: true, user: { select: { id: true, fullName: true, email: true, phone: true } }, subscription: true },
      });
      const subscription = fresh.subscriptionId
        ? await tx.membershipSubscription.findUnique({
            where: { id: fresh.subscriptionId },
            include: { plan: true },
          })
        : null;
      return {
        alreadyProcessed: true,
        payment: fresh,
        subscription,
        isRenewal: false,
        startDate: subscription?.startDate ?? null,
        expiryDate: subscription?.expiryDate ?? null,
      };
    }

    // Stack on top of a still-active membership (renewal), else start now.
    const existingActive = await tx.membershipSubscription.findFirst({
      where: { userId: payment.userId, status: 'ACTIVE', expiryDate: { gt: now } },
      orderBy: { expiryDate: 'desc' },
    });
    const baseStart = existingActive ? existingActive.expiryDate : now;
    const expiryDate = addMonthsClamped(baseStart, payment.plan.durationMonths);

    const subscription = await tx.membershipSubscription.create({
      data: {
        userId: payment.userId,
        planId: payment.planId,
        status: 'ACTIVE',
        startDate: baseStart,
        expiryDate,
        source: params.source,
      },
      include: { plan: true },
    });

    const updatedPayment = await tx.payment.update({
      where: { id: payment.id },
      data: { subscriptionId: subscription.id },
      include: { plan: true, user: { select: { id: true, fullName: true, email: true, phone: true } }, subscription: true },
    });

    return {
      alreadyProcessed: false,
      payment: updatedPayment,
      subscription,
      isRenewal: Boolean(existingActive),
      startDate: baseStart,
      expiryDate,
    };
      },
      { isolationLevel: 'Serializable' },
    );

  let result: ActivationResult | null = null;
  for (let attempt = 0; ; attempt += 1) {
    try {
      result = await runTransaction();
      break;
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code !== 'P2034' || attempt >= 2) throw err;
    }
  }

  if (!result) return result;

  const { payment, isRenewal } = result;
  // Central confirmation (email + WhatsApp + in-app), deduped by the
  // Payment.confirmationSentAt claim inside sendPurchaseConfirmation.
  // Called for already-processed payments too: if the first attempt
  // failed on every channel its claim was released, so a duplicate
  // verify/webhook delivery becomes the retry; if it succeeded, the
  // claim check is a cheap no-op. Never throws.
  await sendPurchaseConfirmation(payment.id, {
    isRenewal: result.alreadyProcessed ? undefined : isRenewal,
  });
  if (result.alreadyProcessed) return result;
  await logAudit({
    actorId: params.actorId ?? null,
    action: isRenewal ? 'MEMBERSHIP_RENEWED' : 'MEMBERSHIP_ACTIVATED',
    entityType: 'Payment',
    entityId: payment.id,
    metadata: {
      amountInr: payment.amountInr,
      receiptNumber: payment.receiptNumber,
      source: params.source,
      razorpayPaymentId: params.razorpayPaymentId,
    },
    ipAddress: params.ipAddress ?? null,
  });

  return result;
}

/** Mark an order FAILED exactly once; notify the member on that transition. */
async function markPaymentFailed(params: {
  paymentId: string;
  reason: string;
  notify: boolean;
}): Promise<boolean> {
  const claim = await prisma.payment.updateMany({
    where: { id: params.paymentId, status: 'CREATED' },
    data: { status: 'FAILED', notes: params.reason.slice(0, 500) },
  });
  if (claim.count === 0) return false;
  if (params.notify) {
    try {
      const payment = await prisma.payment.findUnique({
        where: { id: params.paymentId },
        include: { plan: true, user: { select: { id: true, fullName: true, email: true, phone: true } } },
      });
      if (payment) {
        await sendTemplateEmail({
          templateKey: 'payment_failed',
          toEmail: payment.user.email,
          variables: { fullName: payment.user.fullName, planLabel: payment.plan.label },
        });
        await prisma.notification.create({
          data: {
            userId: payment.userId,
            title: 'Payment Failed',
            message:
              `Your payment for ${payment.plan.label} did not go through. ` +
              'No membership was activated; you can retry from your dashboard.',
            type: 'PAYMENT_FAILED',
            channel: 'BOTH',
          },
        });
      }
    } catch (err) {
      console.error('[payments] Payment-failed notification failed:', err);
    }
  }
  return true;
}

async function getActivePlanOr404(planId: string) {
  const plan = await prisma.membershipPlan.findUnique({ where: { id: planId } });
  if (!plan || !plan.active) {
    throw new HttpError(404, 'Selected membership plan is unavailable.');
  }
  return plan;
}

function assertRazorpayConfigured() {
  if (!isRazorpayConfigured()) {
    throw new HttpError(
      503,
      'Razorpay keys are not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.',
    );
  }
}

// ---------------------------------------------------------------------------
// One-time orders
// ---------------------------------------------------------------------------

// Amount is computed on the backend from MembershipPlan in DB.
// The schema deliberately accepts ONLY planId: any client-sent amount /
// price fields are stripped by zod and never read.
paymentRouter.post('/create-order', requireAuth, async (req, res, next) => {
  try {
    const { planId } = z.object({ planId: z.string().min(1) }).parse(req.body);
    const plan = await getActivePlanOr404(planId);
    assertRazorpayConfigured();

    const receiptNumber = generateReceiptNumber();
    let order;
    try {
      order = await getRazorpayClient().orders.create(
        buildOrderParams({ plan, userId: req.user!.id, receiptNumber }),
      );
    } catch (err) {
      console.error('[payments] Razorpay order creation failed:', err);
      throw new HttpError(502, 'Could not create a payment order. Please try again shortly.');
    }

    // Persist our record of the order. Retry only on receipt-number
    // collision (astronomically unlikely); razorpayOrderId is unique.
    let payment = null;
    for (let attempt = 0; attempt < 3 && !payment; attempt += 1) {
      try {
        payment = await prisma.payment.create({
          data: {
            userId: req.user!.id,
            planId: plan.id,
            amountInr: plan.priceInr,
            currency: 'INR',
            razorpayOrderId: order.id,
            status: 'CREATED',
            verifiedByServer: false,
            receiptNumber: attempt === 0 ? receiptNumber : generateReceiptNumber(),
          },
        });
      } catch (err) {
        if (!isUniqueViolation(err) || attempt === 2) throw err;
      }
    }

    res.status(201).json({
      orderId: order.id,
      amount: order.amount, // paise, as Razorpay Checkout expects
      amountInr: plan.priceInr,
      currency: order.currency,
      keyId: env.razorpayKeyId,
      receiptNumber: payment!.receiptNumber,
      paymentId: payment!.id,
      planId: plan.id,
      planLabel: plan.label,
      durationMonths: plan.durationMonths,
    });
  } catch (err) {
    next(err);
  }
});

const verifySchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

paymentRouter.post('/verify', requireAuth, async (req, res, next) => {
  try {
    const data = verifySchema.parse(req.body);
    const payment = await prisma.payment.findUnique({
      where: { razorpayOrderId: data.razorpay_order_id },
      include: { plan: true, user: { select: { id: true, fullName: true, email: true, phone: true } } },
    });
    if (!payment || payment.userId !== req.user!.id) {
      throw new HttpError(404, 'Payment order not found.');
    }
    if (payment.status === 'REFUNDED') {
      throw new HttpError(409, 'This payment was refunded and cannot activate a membership.');
    }

    // Signature is checked even for already-verified payments, so a
    // duplicate call must still prove it came from Razorpay Checkout.
    const isValid = verifyRazorpaySignature({
      orderId: data.razorpay_order_id,
      paymentId: data.razorpay_payment_id,
      signature: data.razorpay_signature,
    });
    if (!isValid) {
      // Only a still-pending order transitions to FAILED; a verified
      // payment is never downgraded by a bad duplicate call.
      await markPaymentFailed({
        paymentId: payment.id,
        reason: 'Invalid Razorpay signature on /verify',
        notify: false,
      });
      throw new HttpError(400, 'Payment signature verification failed. Membership not activated.');
    }

    let result: ActivationResult | null;
    try {
      result = await activatePayment({
        paymentId: payment.id,
        razorpayPaymentId: data.razorpay_payment_id,
        razorpaySignature: data.razorpay_signature,
        source: 'ONLINE',
        actorId: req.user!.id,
        ipAddress: req.ip,
      });
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new HttpError(409, 'This Razorpay payment has already been used for another order.');
      }
      throw err;
    }
    if (!result) throw new HttpError(404, 'Payment order not found.');

    res.json({
      message: result.alreadyProcessed
        ? 'Payment already verified. Membership is active.'
        : 'Payment verified and membership activated!',
      alreadyVerified: result.alreadyProcessed,
      payment: paymentDto(result.payment),
      subscription: subscriptionDto(result.subscription),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Frontend reports a Checkout payment.failed event here so the order is
 * marked FAILED promptly (the webhook does the same; whichever lands
 * first wins, the member is notified once). Do NOT call this on modal
 * dismiss — the member may still complete payment via UPI collect etc.,
 * and the webhook remains the source of truth.
 */
paymentRouter.post('/failure', requireAuth, async (req, res, next) => {
  try {
    const data = z
      .object({
        razorpay_order_id: z.string().min(1),
        reason: z.string().max(300).optional(),
      })
      .parse(req.body);
    const payment = await prisma.payment.findUnique({
      where: { razorpayOrderId: data.razorpay_order_id },
      select: { id: true, userId: true, status: true },
    });
    if (!payment || payment.userId !== req.user!.id) {
      throw new HttpError(404, 'Payment order not found.');
    }
    const transitioned = await markPaymentFailed({
      paymentId: payment.id,
      reason: data.reason ? `Checkout failed: ${data.reason}` : 'Checkout payment failed',
      notify: true,
    });
    res.json({ ok: true, transitioned });
  } catch (err) {
    next(err);
  }
});

paymentRouter.get('/order/:orderId/status', requireAuth, async (req, res, next) => {
  try {
    const payment = await prisma.payment.findUnique({
      where: { razorpayOrderId: String(req.params.orderId) },
      include: { plan: { select: { label: true } } },
    });
    if (!payment || payment.userId !== req.user!.id) {
      throw new HttpError(404, 'Payment order not found.');
    }
    res.json({
      orderId: payment.razorpayOrderId,
      status: payment.status,
      amountInr: payment.amountInr,
      currency: payment.currency,
      receiptNumber: payment.receiptNumber,
      planLabel: payment.plan.label,
      subscriptionId: payment.subscriptionId,
      paidAt: payment.paidAt,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Razorpay Subscriptions (autopay)
// ---------------------------------------------------------------------------

/** Razorpay statuses that mean a mandate can still charge the member. */
export const BLOCKING_AUTOPAY_STATUSES = ['authenticated', 'active', 'pending', 'halted', 'paused'];
export const TERMINAL_AUTOPAY_STATUSES = ['cancelled', 'completed', 'expired'];

interface RazorpaySubscriptionShape {
  id: string;
  status: string;
  plan_id?: string;
  short_url?: string | null;
  current_start?: number | null;
  current_end?: number | null;
  charge_at?: number | null;
  paid_count?: number | string;
  remaining_count?: number | string;
  notes?: Record<string, string | number | null> | null;
}

const epochToDate = (v?: number | null) => (v ? new Date(v * 1000) : null);

/** Persist/refresh the local AutopaySubscription row. Never throws:
 *  Razorpay is the billing source of truth and the webhook re-syncs. */
async function syncAutopayRecord(params: {
  userId: string;
  planId: string;
  sub: RazorpaySubscriptionShape;
}): Promise<void> {
  const { sub } = params;
  try {
    await prisma.autopaySubscription.upsert({
      where: { razorpaySubscriptionId: sub.id },
      create: {
        userId: params.userId,
        planId: params.planId,
        razorpaySubscriptionId: sub.id,
        razorpayPlanId: sub.plan_id ?? null,
        status: sub.status,
        shortUrl: sub.short_url ?? null,
        currentStart: epochToDate(sub.current_start),
        currentEnd: epochToDate(sub.current_end),
        chargeAt: epochToDate(sub.charge_at),
        paidCount: sub.paid_count != null ? Number(sub.paid_count) : 0,
        remainingCount: sub.remaining_count != null ? Number(sub.remaining_count) : null,
      },
      update: {
        status: sub.status,
        razorpayPlanId: sub.plan_id ?? undefined,
        shortUrl: sub.short_url ?? undefined,
        currentStart: epochToDate(sub.current_start),
        currentEnd: epochToDate(sub.current_end),
        chargeAt: epochToDate(sub.charge_at),
        paidCount: sub.paid_count != null ? Number(sub.paid_count) : undefined,
        remainingCount: sub.remaining_count != null ? Number(sub.remaining_count) : undefined,
      },
    });
  } catch (err) {
    console.error('[payments] Failed to persist autopay record:', err);
  }
}

/** Status-only sync for webhook events (row may not exist for legacy mandates). */
async function syncAutopayStatus(razorpaySubscriptionId: string, status: string): Promise<void> {
  try {
    await prisma.autopaySubscription.updateMany({
      where: { razorpaySubscriptionId },
      data: { status },
    });
  } catch (err) {
    console.error('[payments] Failed to sync autopay status:', err);
  }
}

export function autopayPayload(row: {
  id: string;
  razorpaySubscriptionId: string;
  status: string;
  planId: string;
  shortUrl: string | null;
  currentStart: Date | null;
  currentEnd: Date | null;
  chargeAt: Date | null;
  paidCount: number;
  remainingCount: number | null;
  createdAt: Date;
  updatedAt: Date;
  plan?: { label: string } | null;
}) {
  return {
    // id === subscriptionId === Razorpay subscription id (the value the
    // cancel endpoint accepts); localId is our DB row id.
    id: row.razorpaySubscriptionId,
    subscriptionId: row.razorpaySubscriptionId,
    localId: row.id,
    status: row.status,
    planId: row.planId,
    planLabel: row.plan?.label ?? null,
    shortUrl: row.shortUrl,
    currentStart: row.currentStart ? row.currentStart.toISOString() : null,
    currentEnd: row.currentEnd ? row.currentEnd.toISOString() : null,
    chargeAt: row.chargeAt ? row.chargeAt.toISOString() : null,
    paidCount: row.paidCount,
    remainingCount: row.remainingCount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function fetchOwnedSubscription(userId: string, subscriptionId: string) {
  // Local record first: a mandate recorded for someone else is a 404
  // without ever asking Razorpay about it.
  const local = await prisma.autopaySubscription.findUnique({
    where: { razorpaySubscriptionId: subscriptionId },
    select: { userId: true },
  });
  if (local && local.userId !== userId) {
    throw new HttpError(404, 'Subscription not found.');
  }
  let sub;
  try {
    sub = await getRazorpayClient().subscriptions.fetch(subscriptionId);
  } catch (err) {
    console.error('[payments] Razorpay subscription fetch failed:', err);
    throw new HttpError(502, 'Could not reach Razorpay to load this subscription.');
  }
  // Legacy mandates (pre-AutopaySubscription table) prove ownership via
  // the notes set at creation.
  const notes = (sub.notes ?? {}) as Record<string, string>;
  if (!local && notes.userId !== userId) {
    throw new HttpError(404, 'Subscription not found.');
  }
  return sub;
}

paymentRouter.post('/subscriptions/create', requireAuth, async (req, res, next) => {
  try {
    const { planId } = z.object({ planId: z.string().min(1) }).parse(req.body);
    const plan = await getActivePlanOr404(planId);
    assertRazorpayConfigured();

    // One live mandate per member+plan: a second concurrent mandate
    // would double-charge. A merely-'created' (never authorised)
    // mandate only blocks for 24h so an abandoned checkout cannot
    // lock the member out forever.
    const existingMandate = await prisma.autopaySubscription.findFirst({
      where: {
        userId: req.user!.id,
        planId: plan.id,
        OR: [
          { status: { in: BLOCKING_AUTOPAY_STATUSES } },
          { status: 'created', createdAt: { gt: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });
    if (existingMandate) {
      res.status(409).json({
        error: 'Autopay is already set up for this plan. Cancel the existing mandate before creating a new one.',
        subscription: autopayPayload(existingMandate),
      });
      return;
    }

    let subscription;
    try {
      const razorpayPlanId = await ensureRazorpayPlan(plan);
      subscription = await getRazorpayClient().subscriptions.create(
        buildSubscriptionParams({ razorpayPlanId, plan, userId: req.user!.id }),
      );
    } catch (err) {
      console.error('[payments] Razorpay subscription creation failed:', err);
      throw new HttpError(
        502,
        'Could not set up autopay. Subscriptions must be enabled on the Razorpay account.',
      );
    }

    await syncAutopayRecord({ userId: req.user!.id, planId: plan.id, sub: subscription });

    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'AUTOPAY_SUBSCRIPTION_CREATED',
      entityType: 'RazorpaySubscription',
      entityId: subscription.id,
      metadata: { planId: plan.id, planLabel: plan.label, amountInr: plan.priceInr },
      ipAddress: req.ip,
    });

    // Frontend: open Razorpay Checkout with { key, subscription_id } OR
    // redirect the member to shortUrl to authorise the mandate.
    res.status(201).json({
      subscriptionId: subscription.id,
      shortUrl: subscription.short_url,
      keyId: env.razorpayKeyId,
      status: subscription.status,
      planId: plan.id,
      planLabel: plan.label,
      amountInr: plan.priceInr,
      durationMonths: plan.durationMonths,
      totalCount: subscription.total_count,
    });
  } catch (err) {
    next(err);
  }
});

paymentRouter.post('/subscriptions/verify', requireAuth, async (req, res, next) => {
  try {
    const data = z
      .object({
        razorpay_payment_id: z.string().min(1),
        razorpay_subscription_id: z.string().min(1),
        razorpay_signature: z.string().min(1),
      })
      .parse(req.body);

    const isValid = verifySubscriptionSignature({
      paymentId: data.razorpay_payment_id,
      subscriptionId: data.razorpay_subscription_id,
      signature: data.razorpay_signature,
    });
    if (!isValid) {
      throw new HttpError(400, 'Autopay authorisation signature verification failed.');
    }

    const sub = await fetchOwnedSubscription(req.user!.id, data.razorpay_subscription_id);
    const notes = (sub.notes ?? {}) as Record<string, string>;
    if (notes.planId) {
      await syncAutopayRecord({ userId: req.user!.id, planId: notes.planId, sub });
    } else {
      await syncAutopayStatus(sub.id, sub.status);
    }
    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'AUTOPAY_AUTHORISED',
      entityType: 'RazorpaySubscription',
      entityId: sub.id,
      metadata: { status: sub.status },
      ipAddress: req.ip,
    });

    // Membership activation happens on subscription.charged (money
    // received), not on mandate authorisation. Frontend should poll
    // GET /subscriptions/:id or the member payments list briefly.
    res.json({
      message: 'Autopay authorised. Membership activates when the first charge is confirmed.',
      subscriptionId: sub.id,
      status: sub.status,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/payments/subscriptions — my latest/live autopay mandate,
 * from the DB (cross-device; no localStorage id needed). Legacy
 * mandates created before the AutopaySubscription table are discovered
 * from audit/payment records, ownership-checked against Razorpay
 * notes, and backfilled. Response: { subscription: <payload>|null }
 * where payload matches GET /subscriptions/:id plus id/localId.
 */
paymentRouter.get('/subscriptions', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    let row = await prisma.autopaySubscription.findFirst({
      where: { userId, status: { notIn: TERMINAL_AUTOPAY_STATUSES } },
      include: { plan: { select: { label: true } } },
      orderBy: { createdAt: 'desc' },
    });
    if (!row) {
      row = await prisma.autopaySubscription.findFirst({
        where: { userId },
        include: { plan: { select: { label: true } } },
        orderBy: { createdAt: 'desc' },
      });
    }

    if (!row && isRazorpayConfigured()) {
      // Legacy backfill: candidate ids from our own audit trail and
      // autopay payment notes, newest first.
      const [audits, payments] = await Promise.all([
        prisma.auditLog.findMany({
          where: {
            actorId: userId,
            entityType: 'RazorpaySubscription',
            action: { in: ['AUTOPAY_SUBSCRIPTION_CREATED', 'AUTOPAY_AUTHORISED'] },
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: { entityId: true },
        }),
        prisma.payment.findMany({
          where: { userId, notes: { contains: 'Autopay charge for Razorpay subscription ' } },
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: { notes: true },
        }),
      ]);
      const candidates: string[] = [];
      for (const a of audits) if (a.entityId && !candidates.includes(a.entityId)) candidates.push(a.entityId);
      for (const p of payments) {
        const m = p.notes?.match(/Autopay charge for Razorpay subscription (\S+?)(?:,|$)/);
        if (m && !candidates.includes(m[1])) candidates.push(m[1]);
      }
      for (const candidateId of candidates.slice(0, 5)) {
        try {
          const sub = await fetchOwnedSubscription(userId, candidateId);
          const notes = (sub.notes ?? {}) as Record<string, string>;
          if (!notes.planId) continue;
          await syncAutopayRecord({ userId, planId: notes.planId, sub });
          row = await prisma.autopaySubscription.findUnique({
            where: { razorpaySubscriptionId: sub.id },
            include: { plan: { select: { label: true } } },
          });
          if (row) break;
        } catch {
          // Stale/foreign candidate: try the next one.
        }
      }
    }

    if (!row) {
      res.json({ subscription: null });
      return;
    }

    // Best-effort refresh from Razorpay so status is current even if a
    // webhook was missed; DB row is returned if Razorpay is unreachable.
    if (isRazorpayConfigured() && !TERMINAL_AUTOPAY_STATUSES.includes(row.status)) {
      try {
        const sub = await fetchOwnedSubscription(userId, row.razorpaySubscriptionId);
        await syncAutopayRecord({ userId, planId: row.planId, sub });
        row =
          (await prisma.autopaySubscription.findUnique({
            where: { id: row.id },
            include: { plan: { select: { label: true } } },
          })) ?? row;
      } catch {
        /* return the DB snapshot */
      }
    }

    res.json({ subscription: autopayPayload(row) });
  } catch (err) {
    next(err);
  }
});

paymentRouter.get('/subscriptions/:subscriptionId', requireAuth, async (req, res, next) => {
  try {
    assertRazorpayConfigured();
    const sub = await fetchOwnedSubscription(req.user!.id, String(req.params.subscriptionId));
    const notes = (sub.notes ?? {}) as Record<string, string>;
    if (notes.planId) {
      await syncAutopayRecord({ userId: req.user!.id, planId: notes.planId, sub });
    }
    const row = await prisma.autopaySubscription.findUnique({
      where: { razorpaySubscriptionId: sub.id },
      include: { plan: { select: { label: true } } },
    });
    if (row) {
      res.json(autopayPayload(row));
      return;
    }
    // No local row and no planId in notes (should not happen): answer
    // from Razorpay directly, same shape.
    res.json({
      id: sub.id,
      subscriptionId: sub.id,
      localId: null,
      status: sub.status,
      planId: notes.planId ?? null,
      planLabel: notes.planLabel ?? null,
      shortUrl: sub.short_url,
      currentStart: sub.current_start ? new Date(sub.current_start * 1000).toISOString() : null,
      currentEnd: sub.current_end ? new Date(sub.current_end * 1000).toISOString() : null,
      chargeAt: sub.charge_at ? new Date(sub.charge_at * 1000).toISOString() : null,
      paidCount: sub.paid_count != null ? Number(sub.paid_count) : 0,
      remainingCount: sub.remaining_count != null ? Number(sub.remaining_count) : null,
    });
  } catch (err) {
    next(err);
  }
});

paymentRouter.post('/subscriptions/cancel', requireAuth, async (req, res, next) => {
  try {
    const data = z
      .object({
        subscriptionId: z.string().min(1),
        cancelAtCycleEnd: z.boolean().default(true),
      })
      .parse(req.body);
    assertRazorpayConfigured();
    const sub = await fetchOwnedSubscription(req.user!.id, data.subscriptionId);

    if (sub.status === 'cancelled' || sub.status === 'completed' || sub.status === 'expired') {
      await syncAutopayStatus(sub.id, sub.status);
      res.json({ message: 'Autopay is already inactive.', subscriptionId: sub.id, status: sub.status });
      return;
    }

    let cancelled;
    try {
      cancelled = await getRazorpayClient().subscriptions.cancel(
        sub.id,
        data.cancelAtCycleEnd ? 1 : 0,
      );
    } catch (err) {
      console.error('[payments] Razorpay subscription cancel failed:', err);
      throw new HttpError(502, 'Could not cancel autopay with Razorpay. Please try again.');
    }

    await syncAutopayStatus(sub.id, cancelled.status);

    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'AUTOPAY_CANCELLED_BY_MEMBER',
      entityType: 'RazorpaySubscription',
      entityId: sub.id,
      metadata: { cancelAtCycleEnd: data.cancelAtCycleEnd },
      ipAddress: req.ip,
    });
    try {
      await prisma.notification.create({
        data: {
          userId: req.user!.id,
          title: 'Autopay Cancelled',
          message:
            'Autopay has been cancelled. Your current paid membership period remains active ' +
            'until its expiry date.',
          type: 'AUTOPAY_CANCELLED',
          channel: 'IN_APP',
        },
      });
    } catch (err) {
      console.error('[payments] Autopay-cancel notification failed:', err);
    }

    res.json({
      message: 'Autopay cancelled. Your paid period remains active until expiry.',
      subscriptionId: cancelled.id,
      status: cancelled.status,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Webhook
// ---------------------------------------------------------------------------

interface WebhookPayload {
  event?: string;
  payload?: Record<string, { entity?: Record<string, unknown> } | undefined>;
}

function entity(payload: WebhookPayload, key: string): Record<string, unknown> | null {
  const e = payload.payload?.[key]?.entity;
  return e && typeof e === 'object' ? e : null;
}

function str(v: unknown): string | null {
  return typeof v === 'string' && v.length > 0 ? v : null;
}

async function handleCapturedPayment(payload: WebhookPayload): Promise<void> {
  const pay = entity(payload, 'payment');
  if (!pay) return;
  const orderId = str(pay.order_id);
  const razorpayPaymentId = str(pay.id);
  if (!razorpayPaymentId) return;
  if (!orderId) {
    // Subscription charges also emit payment.captured (no order_id);
    // subscription.charged owns those. Nothing to do here.
    return;
  }
  const payment = await prisma.payment.findUnique({ where: { razorpayOrderId: orderId } });
  if (!payment) {
    console.warn(`[webhook] payment.captured for unknown order ${orderId}; ignoring.`);
    return;
  }
  if (
    !webhookAmountMatches({
      expectedAmountInr: payment.amountInr,
      webhookAmountPaise: pay.amount,
      webhookCurrency: pay.currency,
    })
  ) {
    // Never activate on an amount mismatch. 200 (not 500) so Razorpay
    // does not retry a permanently-mismatched event; audit for review.
    console.error(
      `[webhook] Amount mismatch for order ${orderId}: expected ₹${payment.amountInr}, ` +
        `got ${String(pay.amount)} ${String(pay.currency)}. Membership NOT activated.`,
    );
    await logAudit({
      action: 'PAYMENT_AMOUNT_MISMATCH',
      entityType: 'Payment',
      entityId: payment.id,
      metadata: { orderId, razorpayPaymentId, amount: pay.amount, currency: pay.currency },
    });
    return;
  }
  await activatePayment({
    paymentId: payment.id,
    razorpayPaymentId,
    source: 'ONLINE',
  });
}

async function handleFailedPayment(payload: WebhookPayload): Promise<void> {
  const pay = entity(payload, 'payment');
  const orderId = pay ? str(pay.order_id) : null;
  if (!orderId) return;
  const payment = await prisma.payment.findUnique({
    where: { razorpayOrderId: orderId },
    select: { id: true },
  });
  if (!payment) return;
  const description = str(pay?.error_description) ?? str(pay?.error_code) ?? 'unknown error';
  await markPaymentFailed({
    paymentId: payment.id,
    reason: `Razorpay payment.failed: ${description}`,
    notify: true,
  });
}

async function handleSubscriptionCharged(payload: WebhookPayload): Promise<void> {
  const sub = entity(payload, 'subscription');
  const pay = entity(payload, 'payment');
  if (!sub || !pay) return;
  const razorpayPaymentId = str(pay.id);
  const subscriptionId = str(sub.id);
  const notes = (sub.notes ?? {}) as Record<string, string>;
  if (!razorpayPaymentId || !subscriptionId || !notes.userId || !notes.planId) {
    console.warn('[webhook] subscription.charged missing ids/notes; ignoring.', {
      subscriptionId,
      razorpayPaymentId,
    });
    return;
  }

  const [user, plan] = await Promise.all([
    prisma.user.findUnique({ where: { id: notes.userId }, select: { id: true } }),
    prisma.membershipPlan.findUnique({ where: { id: notes.planId } }),
  ]);
  if (!user || !plan) {
    console.error('[webhook] subscription.charged for unknown user/plan; ignoring.', notes);
    return;
  }

  const amountPaise = typeof pay.amount === 'number' ? pay.amount : plan.priceInr * 100;
  const amountInr = Math.round(amountPaise / 100);
  // Note: amount may differ from the plan's CURRENT price if the admin
  // changed pricing after the subscription was created — the member is
  // charged the agreed subscription amount, so we activate and record
  // what was actually paid rather than blocking the renewal.

  let paymentId: string;
  try {
    const created = await prisma.payment.create({
      data: {
        userId: user.id,
        planId: plan.id,
        amountInr,
        currency: str(pay.currency) ?? 'INR',
        razorpayPaymentId,
        status: 'CREATED',
        verifiedByServer: false,
        receiptNumber: generateReceiptNumber(),
        notes:
          `Autopay charge for Razorpay subscription ${subscriptionId}` +
          (str(pay.invoice_id) ? `, invoice ${str(pay.invoice_id)}` : ''),
      },
    });
    paymentId = created.id;
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    // Duplicate delivery (or receipt collision): reuse the row already
    // created for this Razorpay payment; activation below is idempotent.
    const existing = await prisma.payment.findUnique({ where: { razorpayPaymentId } });
    if (!existing) throw err;
    paymentId = existing.id;
  }

  // Keep the local mandate record current (also backfills legacy rows).
  await syncAutopayRecord({
    userId: user.id,
    planId: plan.id,
    sub: {
      id: subscriptionId,
      status: str(sub.status) ?? 'active',
      plan_id: str(sub.plan_id) ?? undefined,
      short_url: str(sub.short_url),
      current_start: typeof sub.current_start === 'number' ? sub.current_start : null,
      current_end: typeof sub.current_end === 'number' ? sub.current_end : null,
      charge_at: typeof sub.charge_at === 'number' ? sub.charge_at : null,
      paid_count: typeof sub.paid_count === 'number' ? sub.paid_count : undefined,
      remaining_count: typeof sub.remaining_count === 'number' ? sub.remaining_count : undefined,
    },
  });

  await activatePayment({
    paymentId,
    razorpayPaymentId,
    source: 'RAZORPAY_AUTOPAY',
  });
}

const SUBSCRIPTION_NOTIFY: Record<
  string,
  { title: string; message: (planLabel: string) => string; templateKey?: string }
> = {
  notify_activated: {
    title: 'Autopay Activated',
    message: (p) => `Autopay for your ${p} membership is active. Renewals will be charged automatically.`,
    templateKey: 'subscription_activated',
  },
  notify_halted: {
    title: 'Autopay Paused — Action Needed',
    message: (p) =>
      `We could not charge your payment method for your ${p} renewal. ` +
      'Please update your payment method or renew manually to avoid a break.',
    templateKey: 'subscription_halted',
  },
  notify_cancelled: {
    title: 'Autopay Cancelled',
    message: (p) => `Autopay for your ${p} membership has been cancelled. Your paid period remains active until expiry.`,
    templateKey: 'subscription_cancelled',
  },
  notify_completed: {
    title: 'Autopay Completed',
    message: (p) => `Autopay for your ${p} membership has completed its billing cycles. Renew anytime from your dashboard.`,
  },
  notify_pending: {
    title: 'Autopay Charge Retrying',
    message: (p) => `Your ${p} autopay charge did not go through; Razorpay will retry automatically. Please keep sufficient balance.`,
  },
  notify_paused: {
    title: 'Autopay Paused',
    message: (p) => `Autopay for your ${p} membership has been paused.`,
  },
  notify_resumed: {
    title: 'Autopay Resumed',
    message: (p) => `Autopay for your ${p} membership has resumed.`,
  },
};

async function handleSubscriptionLifecycle(
  payload: WebhookPayload,
  action: string,
): Promise<void> {
  const sub = entity(payload, 'subscription');
  if (!sub) return;
  const notes = (sub.notes ?? {}) as Record<string, string>;
  if (!notes.userId) return;
  const user = await prisma.user.findUnique({ where: { id: notes.userId } });
  if (!user) return;
  // Sync local mandate status from the webhook entity (backfill if the
  // row is missing and we know the plan).
  const subId = str(sub.id);
  const subStatus = str(sub.status);
  if (subId && subStatus) {
    if (notes.planId) {
      await syncAutopayRecord({
        userId: user.id,
        planId: notes.planId,
        sub: {
          id: subId,
          status: subStatus,
          plan_id: str(sub.plan_id) ?? undefined,
          short_url: str(sub.short_url),
          current_start: typeof sub.current_start === 'number' ? sub.current_start : null,
          current_end: typeof sub.current_end === 'number' ? sub.current_end : null,
          charge_at: typeof sub.charge_at === 'number' ? sub.charge_at : null,
          paid_count: typeof sub.paid_count === 'number' ? sub.paid_count : undefined,
          remaining_count: typeof sub.remaining_count === 'number' ? sub.remaining_count : undefined,
        },
      });
    } else {
      await syncAutopayStatus(subId, subStatus);
    }
  }
  const planLabel = notes.planLabel ?? 'membership';
  const copy = SUBSCRIPTION_NOTIFY[action];
  if (!copy) return;

  if (copy.templateKey) {
    let expiryDate = 'the end of your current paid period';
    if (action === 'notify_cancelled') {
      const active = await prisma.membershipSubscription.findFirst({
        where: { userId: user.id, status: 'ACTIVE' },
        orderBy: { expiryDate: 'desc' },
        select: { expiryDate: true },
      });
      if (active) expiryDate = dateStr(active.expiryDate);
    }
    await sendTemplateEmail({
      templateKey: copy.templateKey,
      toEmail: user.email,
      variables: { fullName: user.fullName, planLabel, expiryDate },
    });
  }
  await prisma.notification.create({
    data: {
      userId: user.id,
      title: copy.title,
      message: copy.message(planLabel),
      type: 'AUTOPAY_STATUS',
      channel: 'BOTH',
    },
  });
  await logAudit({
    action: `AUTOPAY_${action.replace('notify_', '').toUpperCase()}`,
    entityType: 'RazorpaySubscription',
    entityId: str(sub.id),
    metadata: { userId: user.id, planId: notes.planId ?? null, status: str(sub.status) },
  });
}

async function handleRefundProcessed(payload: WebhookPayload): Promise<void> {
  const refund = entity(payload, 'refund');
  const razorpayPaymentId = refund ? str(refund.payment_id) : null;
  if (!razorpayPaymentId) return;
  const payment = await prisma.payment.findUnique({ where: { razorpayPaymentId } });
  if (!payment) return;
  const claim = await prisma.payment.updateMany({
    where: { id: payment.id, status: 'VERIFIED' },
    data: { status: 'REFUNDED', notes: `Refund processed (${str(refund?.id) ?? 'unknown id'})` },
  });
  if (claim.count === 0) return;
  // Membership is NOT auto-revoked on refund — that is an admin decision
  // (partial refunds, goodwill, chargeback disputes differ). Flag loudly.
  console.warn(
    `[webhook] Payment ${payment.id} refunded. Membership ${payment.subscriptionId ?? '(none)'} ` +
      'left ACTIVE pending admin review.',
  );
  await logAudit({
    action: 'PAYMENT_REFUNDED',
    entityType: 'Payment',
    entityId: payment.id,
    metadata: { razorpayPaymentId, refundId: str(refund?.id), subscriptionId: payment.subscriptionId },
  });
  try {
    await prisma.notification.create({
      data: {
        userId: payment.userId,
        title: 'Refund Processed',
        message: `A refund for receipt ${payment.receiptNumber} has been processed to your original payment method.`,
        type: 'PAYMENT_REFUNDED',
        channel: 'BOTH',
      },
    });
  } catch (err) {
    console.error('[webhook] Refund notification failed:', err);
  }
}

async function processWebhookEvent(payload: WebhookPayload): Promise<void> {
  const eventType = payload.event ?? '';
  switch (eventType) {
    case 'payment.captured':
    case 'order.paid':
      await handleCapturedPayment(payload);
      return;
    case 'payment.failed':
      await handleFailedPayment(payload);
      return;
    case 'refund.processed':
      await handleRefundProcessed(payload);
      return;
    default: {
      const action = subscriptionEventAction(eventType);
      if (action === 'activate_membership') {
        await handleSubscriptionCharged(payload);
      } else if (action !== 'ignore') {
        await handleSubscriptionLifecycle(payload, action);
      }
      // Unknown/irrelevant events (payment.authorized, refund.created,
      // invoice.*, ...) are acknowledged with 200 and ignored.
    }
  }
}

/**
 * POST /api/payments/webhook
 *
 * Requires the EXACT raw body for signature verification. app.ts
 * currently mounts express.json() globally, which consumes the body
 * before this router runs. Required one-line app.ts change:
 *
 *   app.use(express.json({
 *     limit: '2mb',
 *     verify: (req, _res, buf) => { (req as any).rawBody = buf; },
 *   }));
 *
 * Until that lands, this handler fails closed (500, so Razorpay retries
 * for up to ~24h) rather than verifying against re-serialised JSON.
 */
paymentRouter.post('/webhook', async (req: Request, res) => {
  try {
    if (!isWebhookConfigured()) {
      console.error('[webhook] RAZORPAY_WEBHOOK_SECRET is not configured; rejecting webhook.');
      res.status(503).json({ error: 'Webhook secret not configured.' });
      return;
    }

    const rawBody: Buffer | undefined =
      (req as Request & { rawBody?: Buffer }).rawBody ??
      (Buffer.isBuffer(req.body) ? (req.body as Buffer) : undefined);
    if (!rawBody || rawBody.length === 0) {
      console.error(
        '[webhook] Raw body unavailable. Add the express.json verify hook in app.ts ' +
          '(see payment.routes.ts webhook comment) so signatures can be verified.',
      );
      res.status(500).json({ error: 'Webhook raw body unavailable (server misconfiguration).' });
      return;
    }

    const signature = req.headers['x-razorpay-signature'];
    const valid = verifyWebhookSignature({
      rawBody,
      signature: typeof signature === 'string' ? signature : null,
    });
    if (!valid) {
      console.warn('[webhook] Invalid Razorpay webhook signature; rejecting.');
      res.status(400).json({ error: 'Invalid webhook signature.' });
      return;
    }

    let payload: WebhookPayload;
    try {
      payload = JSON.parse(rawBody.toString('utf8')) as WebhookPayload;
    } catch {
      res.status(400).json({ error: 'Invalid JSON payload.' });
      return;
    }

    const eventIdHeader = req.headers['x-razorpay-event-id'];
    const eventId = typeof eventIdHeader === 'string' ? eventIdHeader : null;

    if (eventId) {
      const seen = await prisma.auditLog.findFirst({
        where: { action: 'RAZORPAY_WEBHOOK', entityType: 'RazorpayWebhookEvent', entityId: eventId },
        select: { id: true },
      });
      if (seen) {
        res.json({ received: true, duplicate: true, event: payload.event ?? null });
        return;
      }
    }

    await processWebhookEvent(payload);

    if (eventId) {
      // Record AFTER successful processing: if processing throws we
      // return 500 and Razorpay's retry must be allowed to re-run.
      try {
        await prisma.auditLog.create({
          data: {
            action: 'RAZORPAY_WEBHOOK',
            entityType: 'RazorpayWebhookEvent',
            entityId: eventId,
            metadata: { event: payload.event ?? null },
          },
        });
      } catch (err) {
        console.error('[webhook] Failed to record processed event id:', err);
      }
    }

    res.json({ received: true, event: payload.event ?? null });
  } catch (err) {
    // 500 => Razorpay retries with backoff. All handlers are idempotent.
    console.error('[webhook] Processing error:', err);
    res.status(500).json({ error: 'Webhook processing failed; please retry.' });
  }
});
