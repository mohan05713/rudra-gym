import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';
import {
  buildOrderParams,
  buildRazorpayPlanParams,
  buildSubscriptionParams,
  canActivatePayment,
  generateReceiptNumber,
  isPlaceholderCredential,
  pinnedRazorpayPlanId,
  subscriptionEventAction,
  subscriptionTotalCount,
  verifyRazorpaySignature,
  verifySubscriptionSignature,
  verifyWebhookSignature,
  webhookAmountMatches,
} from '../src/services/razorpay.js';
import { reminderTierFor } from '../src/services/scheduler.js';
import {
  BUILTIN_TEMPLATES,
  escapeHtml,
  renderTemplate,
  sendTemplateEmail,
} from '../src/services/ses.js';

const hmac = (secret: string, body: string) =>
  crypto.createHmac('sha256', secret).update(body).digest('hex');

// ---------------------------------------------------------------------------
// Checkout signatures
// ---------------------------------------------------------------------------

test('order checkout signature: valid passes, tampered/wrong-secret/empty fail', () => {
  const secret = 'test_key_secret';
  const sig = hmac(secret, 'order_123|pay_456');
  assert.equal(
    verifyRazorpaySignature({ orderId: 'order_123', paymentId: 'pay_456', signature: sig, secretOverride: secret }),
    true,
  );
  // Tampered payment id (attacker reusing a signature for another payment)
  assert.equal(
    verifyRazorpaySignature({ orderId: 'order_123', paymentId: 'pay_999', signature: sig, secretOverride: secret }),
    false,
  );
  assert.equal(
    verifyRazorpaySignature({ orderId: 'order_123', paymentId: 'pay_456', signature: sig, secretOverride: 'other' }),
    false,
  );
  assert.equal(
    verifyRazorpaySignature({ orderId: 'order_123', paymentId: 'pay_456', signature: '', secretOverride: secret }),
    false,
  );
  assert.equal(
    verifyRazorpaySignature({ orderId: 'order_123', paymentId: 'pay_456', signature: 'abcd', secretOverride: secret }),
    false,
  );
});

test('subscription signature uses payment|subscription order (reversed vs orders)', () => {
  const secret = 'test_key_secret';
  const correct = hmac(secret, 'pay_456|sub_789');
  const orderStyle = hmac(secret, 'sub_789|pay_456');
  assert.equal(
    verifySubscriptionSignature({ paymentId: 'pay_456', subscriptionId: 'sub_789', signature: correct, secretOverride: secret }),
    true,
  );
  assert.equal(
    verifySubscriptionSignature({ paymentId: 'pay_456', subscriptionId: 'sub_789', signature: orderStyle, secretOverride: secret }),
    false,
  );
});

// ---------------------------------------------------------------------------
// Webhook signatures (raw body)
// ---------------------------------------------------------------------------

test('webhook signature verifies over exact raw bytes only', () => {
  const secret = 'whsec_test';
  const raw = Buffer.from('{ "event": "payment.captured",  "payload": {"x": 1} }', 'utf8');
  const sig = crypto.createHmac('sha256', secret).update(raw).digest('hex');

  assert.equal(verifyWebhookSignature({ rawBody: raw, signature: sig, secretOverride: secret }), true);
  // Re-serialised JSON (different whitespace) must NOT verify — this is
  // why app.ts must preserve the raw body.
  const reserialised = JSON.stringify(JSON.parse(raw.toString('utf8')));
  assert.equal(
    verifyWebhookSignature({ rawBody: reserialised, signature: sig, secretOverride: secret }),
    false,
  );
  assert.equal(verifyWebhookSignature({ rawBody: raw, signature: sig, secretOverride: 'wrong' }), false);
  assert.equal(verifyWebhookSignature({ rawBody: raw, signature: null, secretOverride: secret }), false);
  assert.equal(verifyWebhookSignature({ rawBody: Buffer.alloc(0), signature: sig, secretOverride: secret }), false);
});

// ---------------------------------------------------------------------------
// Amount-from-DB order construction
// ---------------------------------------------------------------------------

const plan = { id: 'plan-db-1', label: '3 Months', priceInr: 4500, durationMonths: 3, slug: '3-month' };

test('order amount comes from DB plan price in paise, with receipt + notes', () => {
  const params = buildOrderParams({ plan, userId: 'user-1', receiptNumber: 'RG-20261223-ABC123' });
  assert.equal(params.amount, 450000);
  assert.equal(params.currency, 'INR');
  assert.equal(params.receipt, 'RG-20261223-ABC123');
  assert.equal(params.notes.userId, 'user-1');
  assert.equal(params.notes.planId, 'plan-db-1');
  // A different DB price produces a different amount — there is no
  // client-amount input to this function at all.
  const cheaper = buildOrderParams({
    plan: { ...plan, priceInr: 1 },
    userId: 'user-1',
    receiptNumber: 'RG-20261223-ABC123',
  });
  assert.equal(cheaper.amount, 100);
});

test('invalid plan pricing is rejected before any Razorpay call', () => {
  assert.throws(() => buildOrderParams({ plan: { ...plan, priceInr: 0 }, userId: 'u', receiptNumber: 'r' }));
  assert.throws(() => buildOrderParams({ plan: { ...plan, priceInr: -100 }, userId: 'u', receiptNumber: 'r' }));
  assert.throws(() => buildRazorpayPlanParams({ ...plan, durationMonths: 0 }));
});

test('autopay plan/subscription params bill per plan duration', () => {
  const rzpPlan = buildRazorpayPlanParams(plan);
  assert.equal(rzpPlan.period, 'monthly');
  assert.equal(rzpPlan.interval, 3);
  assert.equal(rzpPlan.item.amount, 450000);
  assert.equal(rzpPlan.item.currency, 'INR');

  const sub = buildSubscriptionParams({ razorpayPlanId: 'plan_rzp1', plan, userId: 'user-1' });
  assert.equal(sub.plan_id, 'plan_rzp1');
  assert.equal(sub.notes.userId, 'user-1');
  assert.equal(sub.notes.planId, 'plan-db-1');
  assert.equal(subscriptionTotalCount(1), 60);
  assert.equal(subscriptionTotalCount(3), 20);
  assert.equal(subscriptionTotalCount(12), 5);
});

test('pinned Razorpay plan id map is honoured and malformed JSON is ignored', () => {
  const prev = process.env.RAZORPAY_PLAN_ID_MAP;
  try {
    process.env.RAZORPAY_PLAN_ID_MAP = JSON.stringify({ '3-month': 'plan_pinned123' });
    assert.equal(pinnedRazorpayPlanId('3-month'), 'plan_pinned123');
    assert.equal(pinnedRazorpayPlanId('1-month'), null);
    process.env.RAZORPAY_PLAN_ID_MAP = 'not-json';
    assert.equal(pinnedRazorpayPlanId('3-month'), null);
    delete process.env.RAZORPAY_PLAN_ID_MAP;
    assert.equal(pinnedRazorpayPlanId('3-month'), null);
  } finally {
    if (prev === undefined) delete process.env.RAZORPAY_PLAN_ID_MAP;
    else process.env.RAZORPAY_PLAN_ID_MAP = prev;
  }
});

test('placeholder credentials are treated as unconfigured', () => {
  assert.equal(isPlaceholderCredential('rzp_test_xxxxxxxxxxxx'), true);
  assert.equal(isPlaceholderCredential('REPLACE_WITH_RAZORPAY_KEY_SECRET'), true);
  assert.equal(isPlaceholderCredential(''), true);
  assert.equal(isPlaceholderCredential(undefined), true);
  assert.equal(isPlaceholderCredential('rzp_test_abc123'), false);
});

test('receipt numbers are Razorpay-safe (<=40 chars) and dated', () => {
  const r = generateReceiptNumber(new Date('2026-12-23T10:00:00Z'));
  assert.match(r, /^RG-20261223-[0-9A-F]{6}$/);
  assert.ok(r.length <= 40);
});

// ---------------------------------------------------------------------------
// Idempotency decisions
// ---------------------------------------------------------------------------

test('activation idempotency: only CREATED/FAILED may activate, exactly once', () => {
  assert.equal(canActivatePayment('CREATED'), true);
  assert.equal(canActivatePayment('FAILED'), true); // retry on same order can succeed
  assert.equal(canActivatePayment('VERIFIED'), false); // duplicate verify/webhook = no-op
  assert.equal(canActivatePayment('REFUNDED'), false);

  // Simulate verify-then-webhook and webhook-then-verify sequences:
  for (const sequence of [['CREATED'], ['CREATED', 'VERIFIED'], ['FAILED', 'VERIFIED', 'VERIFIED']]) {
    const activations = sequence.filter((s) => canActivatePayment(s)).length;
    assert.equal(activations, 1);
  }
});

test('webhook amount must match DB amount and INR currency', () => {
  assert.equal(
    webhookAmountMatches({ expectedAmountInr: 4500, webhookAmountPaise: 450000, webhookCurrency: 'INR' }),
    true,
  );
  assert.equal(
    webhookAmountMatches({ expectedAmountInr: 4500, webhookAmountPaise: 100, webhookCurrency: 'INR' }),
    false,
  );
  assert.equal(
    webhookAmountMatches({ expectedAmountInr: 4500, webhookAmountPaise: 450000, webhookCurrency: 'USD' }),
    false,
  );
  assert.equal(
    webhookAmountMatches({ expectedAmountInr: 4500, webhookAmountPaise: '450000', webhookCurrency: 'INR' }),
    false,
  );
});

test('subscription webhook events map to the right lifecycle action', () => {
  assert.equal(subscriptionEventAction('subscription.charged'), 'activate_membership');
  assert.equal(subscriptionEventAction('subscription.activated'), 'notify_activated');
  assert.equal(subscriptionEventAction('subscription.halted'), 'notify_halted');
  assert.equal(subscriptionEventAction('subscription.cancelled'), 'notify_cancelled');
  assert.equal(subscriptionEventAction('subscription.pending'), 'notify_pending');
  assert.equal(subscriptionEventAction('invoice.paid'), 'ignore');
  assert.equal(subscriptionEventAction('payment.captured'), 'ignore');
});

// ---------------------------------------------------------------------------
// Email templates / SES fallback
// ---------------------------------------------------------------------------

test('built-in templates cover every flow, incl. reset link and receipt', () => {
  for (const key of [
    'welcome',
    'email_verify',
    'password_reset',
    'membership_confirmed',
    'renewal_confirmed',
    'payment_receipt',
    'payment_failed',
    'expiry_7d',
    'expiry_3d',
    'expiry_1d',
    'subscription_activated',
    'subscription_halted',
    'subscription_cancelled',
    'announcement',
  ]) {
    assert.ok(BUILTIN_TEMPLATES[key], `missing built-in template: ${key}`);
  }

  // Unseeded DB must still produce a usable password-reset email.
  const reset = renderTemplate('password_reset', { resetUrl: 'https://gym.example/reset?t=abc' });
  assert.ok(reset.textBody.includes('https://gym.example/reset?t=abc'));
  assert.ok(reset.htmlBody.includes('https://gym.example/reset?t=abc'));

  const receipt = renderTemplate('payment_receipt', {
    receiptNumber: 'RG-1',
    amountInr: '4500',
    planLabel: '3 Months',
    expiryDate: '2027-03-23',
    fullName: 'Mohan',
  });
  assert.ok(receipt.subject.includes('RG-1'));
  assert.ok(receipt.textBody.includes('4500'));
});

test('template variables are HTML-escaped in HTML body, raw in text', () => {
  const evil = '<script>alert(1)</script>';
  const rendered = renderTemplate('welcome', { fullName: evil });
  assert.ok(!rendered.htmlBody.includes('<script>'));
  assert.ok(rendered.htmlBody.includes(escapeHtml(evil)));
  assert.ok(rendered.textBody.includes(evil));
});

test('DB template overrides built-in; unknown key falls back safely', () => {
  const custom = renderTemplate(
    'welcome',
    { fullName: 'Mohan' },
    { subject: 'Hi {{fullName}}', htmlBody: '<p>{{fullName}}</p>', textBody: '{{fullName}}' },
  );
  assert.equal(custom.subject, 'Hi Mohan');

  const unknown = renderTemplate('no_such_key', { message: 'hello' });
  assert.ok(unknown.textBody.includes('hello'));
});

test('sendTemplateEmail never throws and dry-runs when SES is disabled', async (t) => {
  if (process.env.SES_ENABLED === 'true') {
    t.skip('SES_ENABLED=true in this environment; not sending real mail in tests');
    return;
  }
  const res = await sendTemplateEmail({
    templateKey: 'password_reset',
    toEmail: 'member@example.com',
    variables: { resetUrl: 'https://gym.example/reset?t=xyz' },
  });
  assert.deepEqual(res, { sent: false, mode: 'LOGGED_ONLY' });

  const invalid = await sendTemplateEmail({
    templateKey: 'welcome',
    toEmail: 'not-an-email',
    variables: { fullName: 'Mohan' },
  });
  assert.equal(invalid.sent, false);
});

// ---------------------------------------------------------------------------
// Expiry reminder tiers (7/3/1, anti-spam windows)
// ---------------------------------------------------------------------------

test('expiry reminder tiers fire once per window, most urgent wins', () => {
  const now = new Date('2026-12-23T09:00:00Z');
  const inDays = (d: number) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);
  const fresh = { reminded7d: false, reminded1d: false, reminded3d: false };

  assert.equal(reminderTierFor({ expiryDate: inDays(10), now, ...fresh }), null);
  assert.equal(reminderTierFor({ expiryDate: inDays(7), now, ...fresh }), 7);
  assert.equal(reminderTierFor({ expiryDate: inDays(5), now, ...fresh }), 7);
  assert.equal(reminderTierFor({ expiryDate: inDays(3), now, ...fresh }), 3);
  assert.equal(reminderTierFor({ expiryDate: inDays(2), now, ...fresh }), 3);
  assert.equal(reminderTierFor({ expiryDate: inDays(1), now, ...fresh }), 1);
  assert.equal(reminderTierFor({ expiryDate: inDays(0), now, ...fresh }), null); // expired sweep

  // Already reminded at that tier -> no repeat (no daily spam).
  assert.equal(reminderTierFor({ expiryDate: inDays(5), now, ...fresh, reminded7d: true }), null);
  assert.equal(reminderTierFor({ expiryDate: inDays(2), now, ...fresh, reminded3d: true }), null);
  assert.equal(reminderTierFor({ expiryDate: inDays(1), now, ...fresh, reminded1d: true }), null);

  // Job was down: member at 2 days left gets only the 3d tier, not a
  // backlog 7d+3d; at 12h left only the 1d tier.
  assert.equal(reminderTierFor({ expiryDate: inDays(2), now, ...fresh }), 3);
  assert.equal(
    reminderTierFor({ expiryDate: new Date(now.getTime() + 12 * 60 * 60 * 1000), now, ...fresh }),
    1,
  );
});
