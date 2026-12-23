import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { env } from '../config/env.js';

/**
 * Razorpay integration (orders + subscriptions/autopay + webhooks).
 *
 * Security rules enforced here and in payment.routes.ts:
 * - Amounts are ALWAYS computed server-side from the MembershipPlan row in
 *   the DB. Any amount sent by the client is ignored.
 * - Checkout signatures and webhook signatures are verified with
 *   HMAC-SHA256 + crypto.timingSafeEqual.
 * - Webhook signatures are verified over the EXACT raw request bytes.
 *   That requires app.ts to stash the raw body (see payment.routes.ts
 *   webhook handler for the exact one-line app.ts change). Re-serialising
 *   parsed JSON is NOT a valid substitute and is never attempted.
 */

let client: Razorpay | null = null;

export function isPlaceholderCredential(value: string | undefined | null): boolean {
  if (!value) return true;
  const v = value.trim().toLowerCase();
  return (
    v.length === 0 ||
    v.includes('xxxx') ||
    v.includes('your_') ||
    v.includes('change_me') ||
    v.includes('replace_with') ||
    v.includes('placeholder')
  );
}

export function isRazorpayConfigured(): boolean {
  return !isPlaceholderCredential(env.razorpayKeyId) && !isPlaceholderCredential(env.razorpayKeySecret);
}

export function isWebhookConfigured(): boolean {
  return !isPlaceholderCredential(env.razorpayWebhookSecret);
}

export function getRazorpayClient(): Razorpay {
  if (!isRazorpayConfigured()) {
    throw new Error('Razorpay credentials are not configured in backend/.env.');
  }
  if (!client) {
    client = new Razorpay({
      key_id: env.razorpayKeyId,
      key_secret: env.razorpayKeySecret,
    });
  }
  return client;
}

/** Test hook: allow injecting a fake Razorpay client (unit tests / mocks). */
export function __setRazorpayClientForTests(fake: Razorpay | null): void {
  client = fake;
}

function timingSafeHexEqual(expectedHex: string, received: string): boolean {
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const receivedBuf = Buffer.from(received.trim().toLowerCase(), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

/**
 * Checkout signature for one-time orders:
 *   HMAC_SHA256(order_id + "|" + payment_id, key_secret)
 */
export function verifyRazorpaySignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  secretOverride?: string;
}): boolean {
  const secret = params.secretOverride ?? env.razorpayKeySecret;
  if (!secret || !params.orderId || !params.paymentId || !params.signature) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest('hex');
  return timingSafeHexEqual(expected, params.signature);
}

/**
 * Checkout signature for subscription (autopay) authorisation.
 * NOTE the reversed field order vs orders:
 *   HMAC_SHA256(payment_id + "|" + subscription_id, key_secret)
 */
export function verifySubscriptionSignature(params: {
  paymentId: string;
  subscriptionId: string;
  signature: string;
  secretOverride?: string;
}): boolean {
  const secret = params.secretOverride ?? env.razorpayKeySecret;
  if (!secret || !params.paymentId || !params.subscriptionId || !params.signature) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${params.paymentId}|${params.subscriptionId}`)
    .digest('hex');
  return timingSafeHexEqual(expected, params.signature);
}

/**
 * Webhook signature: HMAC_SHA256(raw_request_body_bytes, webhook_secret).
 * `rawBody` must be the exact bytes Razorpay sent — never JSON.stringify
 * of the parsed body (key order / whitespace / unicode escaping differ).
 */
export function verifyWebhookSignature(params: {
  rawBody: Buffer | string;
  signature: string | undefined | null;
  secretOverride?: string;
}): boolean {
  const secret = params.secretOverride ?? env.razorpayWebhookSecret;
  if (!secret || !params.signature) return false;
  const body = Buffer.isBuffer(params.rawBody) ? params.rawBody : Buffer.from(params.rawBody, 'utf8');
  if (body.length === 0) return false;
  const expected = crypto.createHmac('sha256', secret).update(body).digest('hex');
  return timingSafeHexEqual(expected, params.signature);
}

export function generateReceiptNumber(now: Date = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  // 6 hex chars = 16.7M possibilities/day; receiptNumber is @unique in DB,
  // and callers retry on collision. Well under Razorpay's 40-char receipt cap.
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `RG-${y}${m}${d}-${rand}`;
}

// ---------------------------------------------------------------------------
// Amount / order construction (pure, unit-tested)
// ---------------------------------------------------------------------------

export interface PlanPricing {
  id: string;
  label: string;
  priceInr: number;
  durationMonths: number;
  slug?: string;
}

export function assertValidPlanPrice(plan: PlanPricing): void {
  if (!Number.isInteger(plan.priceInr) || plan.priceInr <= 0) {
    throw new Error(`Membership plan ${plan.id} has an invalid price (${plan.priceInr}).`);
  }
  if (!Number.isInteger(plan.durationMonths) || plan.durationMonths <= 0) {
    throw new Error(`Membership plan ${plan.id} has an invalid duration (${plan.durationMonths}).`);
  }
}

/**
 * Build Razorpay order params from the DB plan ONLY. There is deliberately
 * no client-amount parameter: a tampered client cannot influence the price.
 * (Coupon/offer support does not exist yet — there is no coupon model in
 * the schema. When one is added, apply the discount here, server-side,
 * after validating the coupon row in the DB.)
 */
export function buildOrderParams(params: {
  plan: PlanPricing;
  userId: string;
  receiptNumber: string;
}) {
  assertValidPlanPrice(params.plan);
  return {
    amount: params.plan.priceInr * 100, // Razorpay expects paise
    currency: 'INR',
    receipt: params.receiptNumber.slice(0, 40),
    payment_capture: true as const,
    notes: {
      userId: params.userId,
      planId: params.plan.id,
      planLabel: params.plan.label,
      source: 'rudra-gym-checkout',
    },
  };
}

/** Razorpay subscription plan params: bill every `durationMonths` months. */
export function buildRazorpayPlanParams(plan: PlanPricing) {
  assertValidPlanPrice(plan);
  return {
    period: 'monthly' as const,
    interval: plan.durationMonths,
    item: {
      name: `Rudra Gym ${plan.label}`,
      amount: plan.priceInr * 100,
      currency: 'INR',
      description: `Rudra Gym ${plan.label} membership (autopay)`,
    },
    notes: {
      planId: plan.id,
      planLabel: plan.label,
      source: 'rudra-gym-autopay',
    },
  };
}

/** ~5 years of billing cycles, whatever the plan duration is. */
export function subscriptionTotalCount(durationMonths: number): number {
  if (!Number.isInteger(durationMonths) || durationMonths <= 0) return 1;
  return Math.max(1, Math.floor(60 / durationMonths));
}

export function buildSubscriptionParams(params: {
  razorpayPlanId: string;
  plan: PlanPricing;
  userId: string;
}) {
  return {
    plan_id: params.razorpayPlanId,
    total_count: subscriptionTotalCount(params.plan.durationMonths),
    quantity: 1,
    customer_notify: 1 as const,
    notes: {
      userId: params.userId,
      planId: params.plan.id,
      planLabel: params.plan.label,
      source: 'rudra-gym-autopay',
    },
  };
}

// ---------------------------------------------------------------------------
// Webhook / activation decisions (pure, unit-tested)
// ---------------------------------------------------------------------------

export type PaymentStatusLike = 'CREATED' | 'VERIFIED' | 'FAILED' | 'REFUNDED' | string;

/**
 * Idempotency core: a payment row may activate a membership exactly once.
 * - CREATED / FAILED (a failed attempt can be retried on the same order)
 *   -> may activate.
 * - VERIFIED -> already activated; duplicate verify/webhook is a no-op.
 * - REFUNDED -> never re-activate.
 * The route layer enforces this atomically with a conditional updateMany
 * claim inside the activation transaction; this function is the readable
 * specification of that rule.
 */
export function canActivatePayment(status: PaymentStatusLike): boolean {
  return status === 'CREATED' || status === 'FAILED';
}

/** Webhook amount (paise) must match the DB amount for the order. */
export function webhookAmountMatches(params: {
  expectedAmountInr: number;
  webhookAmountPaise: unknown;
  webhookCurrency: unknown;
}): boolean {
  return (
    typeof params.webhookAmountPaise === 'number' &&
    params.webhookAmountPaise === params.expectedAmountInr * 100 &&
    params.webhookCurrency === 'INR'
  );
}

export type SubscriptionEventAction =
  | 'activate_membership' // subscription.charged — money received
  | 'notify_activated' // mandate authorised; first charge follows
  | 'notify_halted' // retries exhausted — member must update payment method
  | 'notify_cancelled'
  | 'notify_completed'
  | 'notify_pending' // charge failed, Razorpay will retry
  | 'notify_paused'
  | 'notify_resumed'
  | 'ignore';

export function subscriptionEventAction(eventType: string): SubscriptionEventAction {
  switch (eventType) {
    case 'subscription.charged':
      return 'activate_membership';
    case 'subscription.activated':
      return 'notify_activated';
    case 'subscription.halted':
      return 'notify_halted';
    case 'subscription.cancelled':
      return 'notify_cancelled';
    case 'subscription.completed':
      return 'notify_completed';
    case 'subscription.pending':
      return 'notify_pending';
    case 'subscription.paused':
      return 'notify_paused';
    case 'subscription.resumed':
      return 'notify_resumed';
    default:
      return 'ignore';
  }
}

// ---------------------------------------------------------------------------
// Razorpay Subscriptions (autopay) — plan resolution
// ---------------------------------------------------------------------------

/**
 * There is no razorpayPlanId column in the schema (yet), so Razorpay plans
 * are resolved as:
 *   1. RAZORPAY_PLAN_ID_MAP env JSON, e.g. {"1-month":"plan_xxx",...}
 *      keyed by MembershipPlan.slug — operator-pinned, survives restarts.
 *      (Read from process.env directly because config/env.ts is outside
 *      this change's scope; formalising it there is a noted follow-up.)
 *   2. In-memory cache keyed by plan id + price + duration.
 *   3. Create a new Razorpay plan via API and cache it. Razorpay plans are
 *      immutable, so a price change naturally creates a fresh plan; the
 *      only downside is extra plans in the dashboard after restarts.
 */
const razorpayPlanCache = new Map<string, string>();

export function pinnedRazorpayPlanId(slug: string | undefined): string | null {
  if (!slug) return null;
  try {
    const raw = process.env.RAZORPAY_PLAN_ID_MAP;
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, unknown>;
    const value = map[slug];
    return typeof value === 'string' && value.startsWith('plan_') ? value : null;
  } catch {
    console.error('[razorpay] RAZORPAY_PLAN_ID_MAP is not valid JSON; ignoring it.');
    return null;
  }
}

export async function ensureRazorpayPlan(plan: PlanPricing): Promise<string> {
  const pinned = pinnedRazorpayPlanId(plan.slug);
  if (pinned) return pinned;

  const cacheKey = `${plan.id}:${plan.priceInr}:${plan.durationMonths}`;
  const cached = razorpayPlanCache.get(cacheKey);
  if (cached) return cached;

  const rzp = getRazorpayClient();
  const created = await rzp.plans.create(buildRazorpayPlanParams(plan));
  razorpayPlanCache.set(cacheKey, created.id);
  return created.id;
}
