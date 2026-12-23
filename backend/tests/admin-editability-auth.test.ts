import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EMAIL_VERIFY_TOKEN_TTL_MS,
  PASSWORD_RESET_TOKEN_TTL_MS,
  passwordSchema,
  safeUser,
} from '../src/routes/auth.routes.js';
import { expiryReminderMessage, reminderTitle } from '../src/services/scheduler.js';
import { sendWhatsAppExpiryReminder } from '../src/services/whatsapp.js';
import { isOfferLive, parseWebsiteConfig } from '../src/utils/siteConfig.js';
import { createOneTimeToken, isOneTimeTokenUsable } from '../src/utils/tokens.js';

// ---------------------------------------------------------------------------
// Website Builder config validation (admin editability contract)
// ---------------------------------------------------------------------------

const validConfig = {
  brandName: 'Rudra Gym',
  contact: {
    address: 'Somarasampettai, Trichy',
    city: 'Trichy, Tamil Nadu',
    email: 'hello@example.com',
    phones: ['9384722040'],
    whatsappNumber: '919384722040',
    whatsappLabel: 'WhatsApp Coach',
    whatsappPrefill: 'Hello',
    coachName: 'Ajay',
    hours: {
      weekdays: 'Mon – Fri: 5:30 AM – 9:30 PM',
      saturday: 'Sat: 6 AM – 8 PM',
      sunday: 'Sunday: Closed',
      note: 'Closed on public holidays',
    },
    mapsQueryUrl: 'https://www.google.com/maps/search/?api=1&query=Trichy',
  },
  socialLinks: { instagram: 'https://instagram.com/example', twitter: '' },
  offers: [
    {
      id: 'offer-1',
      title: 'New Year Offer',
      description: '20% off annual plans',
      badge: '20% OFF',
      ctaLabel: 'Claim',
      ctaPath: '/register',
      active: true,
      validFrom: '2027-01-01',
      validUntil: '2027-01-31',
      displayOrder: 1,
    },
  ],
  policies: {
    terms: { title: 'Terms & Conditions', body: 'Para one.\n\nPara two.' },
    privacy: { title: 'Privacy Policy', body: 'We keep data private.' },
    refund: { title: 'Refund Policy', body: 'Contact the gym.' },
  },
};

test('website config: offers, policies, contact email and Saturday hours survive validation', () => {
  const parsed = parseWebsiteConfig(validConfig);
  assert.equal(parsed.contact?.email, 'hello@example.com');
  assert.equal(parsed.contact?.hours?.saturday, 'Sat: 6 AM – 8 PM');
  assert.equal(parsed.contact?.hours?.note, 'Closed on public holidays');
  assert.equal(parsed.offers?.[0].title, 'New Year Offer');
  assert.equal(parsed.policies?.refund?.title, 'Refund Policy');
  assert.equal(parsed.socialLinks?.instagram, 'https://instagram.com/example');
});

test('website config: unknown keys are stripped, not published', () => {
  const parsed = parseWebsiteConfig({
    ...validConfig,
    plans: [{ id: 'fake', priceInr: 1 }],
    evil: '<script>alert(1)</script>',
    contact: { ...validConfig.contact, secretField: 'x' },
  }) as Record<string, unknown>;
  assert.equal('plans' in parsed, false);
  assert.equal('evil' in parsed, false);
  assert.equal('secretField' in (parsed.contact as Record<string, unknown>), false);
});

test('website config: javascript:/data: URLs are rejected everywhere', () => {
  for (const bad of [
    { socialLinks: { instagram: 'javascript:alert(1)' } },
    { hero: { heroImageUrl: 'data:text/html;base64,PHNjcmlwdD4=' } },
    { offers: [{ ...validConfig.offers[0], ctaPath: 'javascript:alert(1)' }] },
    { navigation: [{ label: 'X', path: 'javascript:alert(1)', visible: true }] },
    { logoImageUrl: 'http://insecure.example/logo.png' },
  ]) {
    assert.throws(() => parseWebsiteConfig(bad), undefined, JSON.stringify(bad));
  }
});

test('website config: invalid email, inverted offer window and giant policy are rejected', () => {
  assert.throws(() =>
    parseWebsiteConfig({ contact: { ...validConfig.contact, email: 'not-an-email' } }),
  );
  assert.throws(() =>
    parseWebsiteConfig({
      offers: [{ ...validConfig.offers[0], validFrom: '2027-02-01', validUntil: '2027-01-01' }],
    }),
  );
  assert.throws(() =>
    parseWebsiteConfig({
      policies: { terms: { title: 'T', body: 'x'.repeat(20001) } },
    }),
  );
  assert.throws(() => parseWebsiteConfig({ theme: { primary: 'red; background:url(x)' } }));
  assert.throws(() =>
    parseWebsiteConfig({ offers: Array.from({ length: 13 }, (_, i) => ({ ...validConfig.offers[0], id: `o${i}` })) }),
  );
});

test('offer live window: active flag and inclusive date bounds', () => {
  const offer = validConfig.offers[0];
  assert.equal(isOfferLive(offer, '2026-12-31'), false); // before start
  assert.equal(isOfferLive(offer, '2027-01-01'), true); // first day
  assert.equal(isOfferLive(offer, '2027-01-31'), true); // last day
  assert.equal(isOfferLive(offer, '2027-02-01'), false); // expired
  assert.equal(isOfferLive({ ...offer, active: false }, '2027-01-15'), false);
  assert.equal(isOfferLive({ ...offer, validFrom: '', validUntil: '' }, '2030-01-01'), true);
});

// ---------------------------------------------------------------------------
// Sign-in flows: email verification + password reset tokens
// ---------------------------------------------------------------------------

test('one-time token: valid token usable once; replay after clearing fails', () => {
  const { rawToken, tokenHash } = createOneTimeToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + EMAIL_VERIFY_TOKEN_TTL_MS);
  assert.equal(
    isOneTimeTokenUsable({ rawToken, storedHash: tokenHash, expiresAt, now }),
    true,
  );
  // Routes null the stored hash on success — a replayed link must fail.
  assert.equal(
    isOneTimeTokenUsable({ rawToken, storedHash: null, expiresAt: null, now }),
    false,
  );
});

test('one-time token: expired, wrong and malformed tokens fail closed', () => {
  const { rawToken, tokenHash } = createOneTimeToken();
  const now = new Date();
  assert.equal(
    isOneTimeTokenUsable({
      rawToken,
      storedHash: tokenHash,
      expiresAt: new Date(now.getTime() - 1000), // expired reset/verify link
      now,
    }),
    false,
  );
  assert.equal(
    isOneTimeTokenUsable({
      rawToken: createOneTimeToken().rawToken,
      storedHash: tokenHash,
      expiresAt: new Date(now.getTime() + 60000),
      now,
    }),
    false,
  );
  assert.equal(
    isOneTimeTokenUsable({
      rawToken,
      storedHash: 'not-hex',
      expiresAt: new Date(now.getTime() + 60000),
      now,
    }),
    false,
  );
});

test('reset links expire faster than verification links; password bounds enforced', () => {
  assert.equal(PASSWORD_RESET_TOKEN_TTL_MS, 30 * 60 * 1000);
  assert.ok(PASSWORD_RESET_TOKEN_TTL_MS < EMAIL_VERIFY_TOKEN_TTL_MS);
  assert.equal(passwordSchema.safeParse('short').success, false);
  assert.equal(passwordSchema.safeParse('long-enough-password').success, true);
  // bcrypt truncates past 72 bytes — longer passwords must be rejected.
  assert.equal(passwordSchema.safeParse('x'.repeat(73)).success, false);
});

test('safeUser never leaks password or token hashes to the client', () => {
  const dto = safeUser({
    id: 'u1',
    role: 'MEMBER',
    fullName: 'Mohan',
    email: 'mohan@example.com',
    phone: '+919384722040',
    dateOfBirth: new Date('2005-01-01'),
    address: null,
    profileImageUrl: null,
    isActive: true,
    emailVerifiedAt: null,
    phoneVerifiedAt: new Date(),
    createdAt: new Date(),
    // Extra fields a raw Prisma row would carry:
    ...({
      passwordHash: '$2b$12$secret',
      verifyTokenHash: 'abc',
      resetTokenHash: 'def',
      whatsappOtpHash: 'ghi',
      tokenVersion: 3,
    } as Record<string, unknown>),
  } as Parameters<typeof safeUser>[0]);
  const json = JSON.stringify(dto);
  for (const secret of ['passwordHash', 'verifyTokenHash', 'resetTokenHash', 'whatsappOtpHash', 'tokenVersion']) {
    assert.equal(json.includes(secret), false, secret);
  }
  assert.equal(dto.emailVerified, false);
  assert.equal(dto.phoneVerified, true);
});

// ---------------------------------------------------------------------------
// Package expiry notifications (email tier copy + WhatsApp)
// ---------------------------------------------------------------------------

test('expiry reminder copy: autopay members are not told to renew manually', () => {
  const autopay = expiryReminderMessage({
    tier: 3,
    planLabel: '3 Months',
    expiryDate: '2027-01-01',
    isAutopay: true,
  });
  assert.match(autopay, /renews automatically/);
  assert.doesNotMatch(autopay, /Renew online/);

  const final = expiryReminderMessage({
    tier: 1,
    planLabel: '3 Months',
    expiryDate: '2027-01-01',
    isAutopay: false,
  });
  assert.match(final, /expires on 2027-01-01/);
  assert.match(final, /Renew online via Razorpay/);
  assert.equal(reminderTitle(1), 'Final reminder: Membership expires tomorrow');
  assert.equal(reminderTitle(7), 'Membership expiring in 7 days');
});

test('WhatsApp expiry reminder dry-runs when disabled and sends template params in order', async () => {
  const dry = await sendWhatsAppExpiryReminder(
    {
      phone: '9384722040',
      fullName: 'Mohan',
      planLabel: '3 Months',
      expiryDate: '2027-01-01',
      daysLeft: 3,
    },
    { configOverride: { enabled: false, isProd: true } },
  );
  assert.deepEqual(dry, { sent: false, mode: 'DRY_RUN' });

  let sentParams: string[] = [];
  const okFetch = (async (_url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as {
      template: { name: string; components: Array<{ parameters: Array<{ text: string }> }> };
    };
    assert.equal(body.template.name, 'rudra_expiry_reminder');
    sentParams = body.template.components[0].parameters.map((p) => p.text);
    return new Response(JSON.stringify({ messages: [{ id: 'wamid.1' }] }), { status: 200 });
  }) as typeof fetch;
  const sent = await sendWhatsAppExpiryReminder(
    {
      phone: '9384722040',
      fullName: 'Mohan',
      planLabel: '3 Months',
      expiryDate: '2027-01-01',
      daysLeft: 3,
    },
    {
      configOverride: {
        enabled: true,
        accessToken: 'token',
        phoneNumberId: '12345',
        templateExpiryReminder: 'rudra_expiry_reminder',
      },
      fetchImpl: okFetch,
    },
  );
  assert.equal(sent.sent, true);
  assert.deepEqual(sentParams, ['Mohan', '3 Months', '2027-01-01', '3']);
});
