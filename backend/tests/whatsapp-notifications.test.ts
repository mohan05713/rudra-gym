import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shouldResendEmailVerification } from '../src/routes/auth.routes.js';
import { paymentDto, subscriptionDto } from '../src/routes/payment.routes.js';
import {
  deriveIsRenewal,
  formatInr,
  humanizePaymentMethod,
  sendPurchaseConfirmation,
  type PurchaseConfirmationData,
  type PurchaseConfirmationDeps,
} from '../src/services/notifications.js';
import {
  buildTemplatePayload,
  buildTextPayload,
  sendWhatsAppOtp,
  sendWhatsAppPaymentConfirmation,
} from '../src/services/whatsapp.js';
import { addMonthsClamped } from '../src/utils/dates.js';
import {
  maskPhone,
  normalizePhoneForStorage,
  normalizePhoneToE164,
  normalizedPhoneSchema,
  phoneLookupVariants,
} from '../src/utils/phone.js';
import {
  OTP_HOURLY_SEND_CAP,
  evaluateOtpSend,
  evaluateOtpVerify,
  generateOtpCode,
  hashOtp,
  otpHashMatches,
} from '../src/utils/whatsappOtp.js';

// ---------------------------------------------------------------------------
// Phone normalisation (QA M-1)
// ---------------------------------------------------------------------------

test('Indian phone formats all normalise to the same E.164 number', () => {
  for (const input of [
    '9384722040',
    '09384722040',
    '919384722040',
    '+919384722040',
    '+91 93847 22040',
    '+91-93847-22040',
    '(+91) 9384722040',
    ' 93847 22040 ',
  ]) {
    assert.equal(normalizePhoneToE164(input), '919384722040', input);
    assert.equal(normalizePhoneForStorage(input), '+919384722040', input);
  }
});

test('invalid phones are rejected; explicit foreign numbers pass through', () => {
  for (const input of ['', '12345', '1234567890', 'abcdefghij', '+91 1234567890', '93847220401']) {
    assert.equal(normalizePhoneToE164(input), null, input);
  }
  assert.equal(normalizePhoneToE164('+1 415 555 0132'), '14155550132');
  assert.equal(normalizePhoneToE164(null), null);
  assert.equal(normalizePhoneToE164(undefined), null);
});

test('login lookup variants cover canonical + legacy stored formats', () => {
  const variants = phoneLookupVariants('93847 22040');
  for (const expected of ['+919384722040', '919384722040', '9384722040', '09384722040']) {
    assert.ok(variants.includes(expected), expected);
  }
  assert.deepEqual(phoneLookupVariants('member@example.com'), []);
});

test('normalizedPhoneSchema stores +E.164 and rejects garbage', () => {
  assert.equal(normalizedPhoneSchema.parse('+91 93847 22040'), '+919384722040');
  assert.equal(normalizedPhoneSchema.parse('09384722040'), '+919384722040');
  assert.throws(() => normalizedPhoneSchema.parse('12345'));
});

test('maskPhone never reveals the full number', () => {
  const masked = maskPhone('919384722040');
  assert.ok(masked.endsWith('2040'));
  assert.ok(!masked.includes('93847'));
});

// ---------------------------------------------------------------------------
// OTP policy
// ---------------------------------------------------------------------------

test('OTP codes are 6 digits; hash is bound to user + phone + secret', () => {
  for (let i = 0; i < 200; i += 1) assert.match(generateOtpCode(), /^\d{6}$/);
  const base = { userId: 'u1', phoneE164: '919384722040', code: '123456', secretOverride: 's3cret' };
  const hash = hashOtp(base);
  assert.equal(hash, hashOtp(base)); // deterministic
  assert.notEqual(hash, hashOtp({ ...base, userId: 'u2' }));
  assert.notEqual(hash, hashOtp({ ...base, phoneE164: '919999999999' }));
  assert.notEqual(hash, hashOtp({ ...base, code: '123457' }));
  assert.notEqual(hash, hashOtp({ ...base, secretOverride: 'other' }));
  assert.ok(!hash.includes('123456'));
});

test('otpHashMatches is exact and safe on malformed stored hashes', () => {
  const params = { userId: 'u1', phoneE164: '919384722040', secretOverride: 's3cret' };
  const storedHash = hashOtp({ ...params, code: '654321' });
  assert.equal(otpHashMatches({ ...params, code: '654321', storedHash }), true);
  assert.equal(otpHashMatches({ ...params, code: '654322', storedHash }), false);
  assert.equal(otpHashMatches({ ...params, code: '654321', storedHash: null }), false);
  assert.equal(otpHashMatches({ ...params, code: '654321', storedHash: 'short' }), false);
});

test('OTP send policy: 60s cooldown, hourly cap, window reset', () => {
  const now = new Date('2026-12-23T10:00:00Z');
  const fresh = evaluateOtpSend({ now, lastSentAt: null, windowStartAt: null, sendCount: 0 });
  assert.equal(fresh.allowed, true);
  assert.equal(fresh.nextSendCount, 1);

  const cooling = evaluateOtpSend({
    now,
    lastSentAt: new Date(now.getTime() - 30_000),
    windowStartAt: now,
    sendCount: 1,
  });
  assert.equal(cooling.allowed, false);
  assert.equal(cooling.reason, 'cooldown');
  assert.equal(cooling.retryAfterSeconds, 30);

  const afterCooldown = evaluateOtpSend({
    now,
    lastSentAt: new Date(now.getTime() - 61_000),
    windowStartAt: new Date(now.getTime() - 61_000),
    sendCount: 1,
  });
  assert.equal(afterCooldown.allowed, true);
  assert.equal(afterCooldown.nextSendCount, 2);

  const capped = evaluateOtpSend({
    now,
    lastSentAt: new Date(now.getTime() - 120_000),
    windowStartAt: new Date(now.getTime() - 10 * 60_000),
    sendCount: OTP_HOURLY_SEND_CAP,
  });
  assert.equal(capped.allowed, false);
  assert.equal(capped.reason, 'hourly_cap');
  assert.ok((capped.retryAfterSeconds ?? 0) > 0);

  const windowReset = evaluateOtpSend({
    now,
    lastSentAt: new Date(now.getTime() - 2 * 60 * 60_000),
    windowStartAt: new Date(now.getTime() - 2 * 60 * 60_000),
    sendCount: OTP_HOURLY_SEND_CAP,
  });
  assert.equal(windowReset.allowed, true);
  assert.equal(windowReset.nextSendCount, 1);
});

test('OTP verify policy: expiry, attempt lock, mismatch budget', () => {
  const now = new Date('2026-12-23T10:00:00Z');
  const future = new Date(now.getTime() + 5 * 60_000);
  const past = new Date(now.getTime() - 1000);
  const base = { now, storedHash: 'h', expiresAt: future, attempts: 0, hashMatches: true };

  assert.equal(evaluateOtpVerify(base).ok, true);
  assert.equal(evaluateOtpVerify({ ...base, storedHash: null }).reason, 'no_otp');
  assert.equal(evaluateOtpVerify({ ...base, expiresAt: past }).reason, 'expired');
  assert.equal(evaluateOtpVerify({ ...base, attempts: 5 }).reason, 'locked');
  const mismatch = evaluateOtpVerify({ ...base, hashMatches: false, attempts: 3 });
  assert.equal(mismatch.reason, 'mismatch');
  assert.equal(mismatch.attemptsRemaining, 1);
  assert.equal(
    evaluateOtpVerify({ ...base, hashMatches: false, attempts: 4 }).attemptsRemaining,
    0,
  );
});

// ---------------------------------------------------------------------------
// WhatsApp provider payloads / dry-run / failure handling
// ---------------------------------------------------------------------------

test('template payload carries body params in order + OTP button param', () => {
  const payload = buildTemplatePayload({
    to: '919384722040',
    templateName: 'rudra_otp',
    language: 'en',
    bodyParams: ['123456'],
    buttonParam: '123456',
  }) as { template: { name: string; components: Array<Record<string, unknown>> } };
  assert.equal(payload.template.name, 'rudra_otp');
  assert.deepEqual(payload.template.components[0], {
    type: 'body',
    parameters: [{ type: 'text', text: '123456' }],
  });
  assert.deepEqual(payload.template.components[1], {
    type: 'button',
    sub_type: 'url',
    index: '0',
    parameters: [{ type: 'text', text: '123456' }],
  });

  const text = buildTextPayload({ to: '919384722040', text: 'hi' }) as { type: string };
  assert.equal(text.type, 'text');
});

test('WhatsApp dry-runs when disabled and never throws on API failure', async () => {
  const dry = await sendWhatsAppOtp(
    { phone: '9384722040', code: '123456' },
    { configOverride: { enabled: false, isProd: true } },
  );
  assert.deepEqual(dry, { sent: false, mode: 'DRY_RUN' });

  const failingFetch = (async () =>
    new Response(JSON.stringify({ error: { code: 131030, message: 'not allowed' } }), {
      status: 400,
    })) as typeof fetch;
  const failed = await sendWhatsAppPaymentConfirmation(
    {
      phone: '9384722040',
      fullName: 'Mohan',
      planLabel: '3 Months',
      amount: '₹4,500',
      startDate: '2026-12-23',
      expiryDate: '2027-03-23',
      receiptNumber: 'RG-1',
      paymentMethod: 'UPI (at gym)',
    },
    {
      configOverride: { enabled: true, accessToken: 'token', phoneNumberId: '12345' },
      fetchImpl: failingFetch,
    },
  );
  assert.equal(failed.sent, false);
  assert.equal(failed.mode, 'FAILED');

  const okFetch = (async (_url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as {
      to: string;
      template: { components: Array<{ parameters: Array<{ text: string }> }> };
    };
    assert.equal(body.to, '919384722040');
    assert.deepEqual(
      body.template.components[0].parameters.map((p) => p.text),
      ['Mohan', '3 Months', '₹4,500', '2026-12-23', '2027-03-23', 'RG-1', 'UPI (at gym)'],
    );
    return new Response(JSON.stringify({ messages: [{ id: 'wamid.1' }] }), { status: 200 });
  }) as typeof fetch;
  const ok = await sendWhatsAppPaymentConfirmation(
    {
      phone: '+91 93847 22040',
      fullName: 'Mohan',
      planLabel: '3 Months',
      amount: '₹4,500',
      startDate: '2026-12-23',
      expiryDate: '2027-03-23',
      receiptNumber: 'RG-1',
      paymentMethod: 'UPI (at gym)',
    },
    {
      configOverride: { enabled: true, accessToken: 'token', phoneNumberId: '12345' },
      fetchImpl: okFetch,
    },
  );
  assert.deepEqual(ok, { sent: true, mode: 'WHATSAPP', messageId: 'wamid.1' });

  const invalid = await sendWhatsAppOtp(
    { phone: '123', code: '123456' },
    { configOverride: { enabled: true, accessToken: 'token', phoneNumberId: '12345' } },
  );
  assert.equal(invalid.mode, 'FAILED');
});

// ---------------------------------------------------------------------------
// Purchase confirmation dedupe (fake deps, no DB)
// ---------------------------------------------------------------------------

const confirmationData: PurchaseConfirmationData = {
  paymentId: 'pay1',
  userId: 'u1',
  fullName: 'Mohan',
  email: 'mohan@example.com',
  phone: '+919384722040',
  planLabel: '3 Months',
  amountInr: 4500,
  receiptNumber: 'RG-1',
  paymentMethod: 'UPI',
  subscriptionSource: 'MANUAL',
  startDate: new Date('2026-12-23T00:00:00Z'),
  expiryDate: new Date('2027-03-23T00:00:00Z'),
  paidAt: new Date('2026-12-23T00:00:00Z'),
};

function fakeDeps(overrides: Partial<PurchaseConfirmationDeps> = {}) {
  const calls = { claim: 0, release: 0, email: 0, receipt: 0, whatsapp: 0, inApp: 0 };
  const deps: PurchaseConfirmationDeps = {
    claim: async () => {
      calls.claim += 1;
      return true;
    },
    releaseClaim: async () => {
      calls.release += 1;
    },
    load: async () => confirmationData,
    sendConfirmationEmail: async () => {
      calls.email += 1;
      return true;
    },
    sendReceiptEmail: async () => {
      calls.receipt += 1;
      return true;
    },
    sendWhatsApp: async () => {
      calls.whatsapp += 1;
      return { sent: true, mode: 'WHATSAPP' as const };
    },
    createInAppNotification: async () => {
      calls.inApp += 1;
    },
    ...overrides,
  };
  return { deps, calls };
}

test('confirmation claim loser sends nothing (verify+webhook dedupe)', async () => {
  const { deps, calls } = fakeDeps({ claim: async () => false });
  const res = await sendPurchaseConfirmation('pay1', { deps });
  assert.equal(res.claimed, false);
  assert.deepEqual(
    { email: calls.email, whatsapp: calls.whatsapp, inApp: calls.inApp },
    { email: 0, whatsapp: 0, inApp: 0 },
  );
});

test('confirmation winner sends email + WhatsApp + in-app exactly once', async () => {
  const { deps, calls } = fakeDeps();
  const res = await sendPurchaseConfirmation('pay1', { deps });
  assert.equal(res.claimed, true);
  assert.equal(res.delivered, true);
  assert.equal(res.claimReleased, false);
  assert.deepEqual(
    { email: calls.email, receipt: calls.receipt, whatsapp: calls.whatsapp, inApp: calls.inApp },
    { email: 1, receipt: 1, whatsapp: 1, inApp: 1 },
  );
});

test('confirmation claim is released only when every channel fails', async () => {
  const allFail = fakeDeps({
    sendConfirmationEmail: async () => false,
    sendReceiptEmail: async () => false,
    sendWhatsApp: async () => ({ sent: false, mode: 'FAILED' as const }),
  });
  const res = await sendPurchaseConfirmation('pay1', { deps: allFail.deps });
  assert.equal(res.delivered, false);
  assert.equal(res.claimReleased, true);
  assert.equal(allFail.calls.release, 1);
  assert.equal(allFail.calls.inApp, 0);

  const partial = fakeDeps({
    sendConfirmationEmail: async () => false,
    sendReceiptEmail: async () => false,
    // WhatsApp dry-run counts as handled, not failed.
    sendWhatsApp: async () => ({ sent: false, mode: 'DRY_RUN' as const }),
  });
  const res2 = await sendPurchaseConfirmation('pay1', { deps: partial.deps });
  assert.equal(res2.delivered, true);
  assert.equal(res2.claimReleased, false);
  assert.equal(partial.calls.release, 0);
});

test('confirmation helpers: method labels, INR format, renewal derivation', () => {
  assert.equal(humanizePaymentMethod('RAZORPAY', 'ONLINE'), 'Razorpay (online)');
  assert.equal(humanizePaymentMethod('RAZORPAY', 'RAZORPAY_AUTOPAY'), 'Razorpay autopay');
  assert.equal(humanizePaymentMethod('CASH', 'MANUAL'), 'Cash (at gym)');
  assert.equal(formatInr(4500), '₹4,500');
  assert.equal(deriveIsRenewal(confirmationData), false);
  assert.equal(
    deriveIsRenewal({
      ...confirmationData,
      startDate: new Date('2027-01-23T00:00:00Z'),
    }),
    true,
  );
});

// ---------------------------------------------------------------------------
// QA C-1: response DTOs must never leak secrets
// ---------------------------------------------------------------------------

test('payment/subscription DTOs strip password + token hashes', () => {
  const dirty = {
    id: 'pay1',
    userId: 'u1',
    planId: 'plan1',
    subscriptionId: 'sub1',
    amountInr: 4500,
    currency: 'INR',
    razorpayOrderId: 'order_1',
    razorpayPaymentId: 'pay_1',
    razorpaySignature: 'sig-secret',
    status: 'VERIFIED',
    verifiedByServer: true,
    paymentMethod: 'RAZORPAY',
    receiptNumber: 'RG-1',
    paidAt: new Date(),
    notes: 'internal',
    confirmationSentAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    plan: { id: 'plan1', label: '3 Months', durationMonths: 3, priceInr: 4500 },
    user: {
      id: 'u1',
      fullName: 'Mohan',
      email: 'mohan@example.com',
      phone: '+919384722040',
      passwordHash: '$2a$12$leaked',
      resetTokenHash: 'leaked',
      verifyTokenHash: 'leaked',
      whatsappOtpHash: 'leaked',
      tokenVersion: 3,
    },
  };
  const dto = paymentDto(dirty as never);
  const json = JSON.stringify(dto);
  for (const secret of ['passwordHash', 'resetTokenHash', 'verifyTokenHash', 'whatsappOtpHash', 'tokenVersion', 'razorpaySignature', 'leaked', 'sig-secret']) {
    assert.ok(!json.includes(secret), `DTO leaked ${secret}`);
  }
  assert.equal(dto.receiptNumber, 'RG-1');
  assert.equal(dto.user?.email, 'mohan@example.com');

  const subDto = subscriptionDto({
    id: 'sub1',
    userId: 'u1',
    planId: 'plan1',
    status: 'ACTIVE',
    startDate: new Date(),
    expiryDate: new Date(),
    source: 'ONLINE',
    reminded7d: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    plan: { id: 'plan1', label: '3 Months', durationMonths: 3 },
  } as never);
  assert.ok(!JSON.stringify(subDto).includes('reminded7d'));
  assert.equal(subscriptionDto(null), null);
});

// ---------------------------------------------------------------------------
// QA H-2: month-end clamped expiry
// ---------------------------------------------------------------------------

test('addMonthsClamped clamps month-end instead of overflowing', () => {
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  assert.equal(iso(addMonthsClamped(new Date('2026-01-31T00:00:00Z'), 1)), '2026-02-28');
  assert.equal(iso(addMonthsClamped(new Date('2024-01-31T00:00:00Z'), 1)), '2024-02-29'); // leap
  assert.equal(iso(addMonthsClamped(new Date('2026-08-31T00:00:00Z'), 6)), '2027-02-28');
  assert.equal(iso(addMonthsClamped(new Date('2026-03-31T00:00:00Z'), 1)), '2026-04-30');
  assert.equal(iso(addMonthsClamped(new Date('2026-12-23T00:00:00Z'), 3)), '2027-03-23');
  assert.equal(iso(addMonthsClamped(new Date('2026-01-15T00:00:00Z'), 12)), '2027-01-15');
});

// ---------------------------------------------------------------------------
// Email verification resend guard
// ---------------------------------------------------------------------------

test('email verification resend: verified/cooldown skip, stale resends', () => {
  const now = new Date('2026-12-23T10:00:00Z');
  const ttl = 24 * 60 * 60 * 1000;
  assert.equal(
    shouldResendEmailVerification({
      now,
      emailVerifiedAt: now,
      verifyTokenHash: null,
      verifyTokenExp: null,
    }),
    false,
  );
  // Issued 30s ago -> cooldown.
  assert.equal(
    shouldResendEmailVerification({
      now,
      emailVerifiedAt: null,
      verifyTokenHash: 'h',
      verifyTokenExp: new Date(now.getTime() - 30_000 + ttl),
    }),
    false,
  );
  // Issued 5 minutes ago -> resend allowed.
  assert.equal(
    shouldResendEmailVerification({
      now,
      emailVerifiedAt: null,
      verifyTokenHash: 'h',
      verifyTokenExp: new Date(now.getTime() - 5 * 60_000 + ttl),
    }),
    true,
  );
  // Never issued -> send.
  assert.equal(
    shouldResendEmailVerification({
      now,
      emailVerifiedAt: null,
      verifyTokenHash: null,
      verifyTokenExp: null,
    }),
    true,
  );
});
