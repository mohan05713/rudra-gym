import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';

/**
 * Amazon SES email abstraction.
 *
 * Guarantees:
 * - NEVER throws. Email is a side-effect; a broken SES config, a missing
 *   DB template row, or a DB hiccup must not fail registration, password
 *   reset, or (especially) a verified payment. Callers get
 *   { sent, mode } and can record sentViaSes on notifications.
 * - SES_ENABLED=false (dev default) => log-only dry-run, no network call.
 *   In non-production the rendered text body is also logged so flows like
 *   password reset are testable locally; in production bodies (which can
 *   contain reset links) are never logged.
 * - Template resolution: DB EmailTemplate row (admin-editable) wins;
 *   otherwise a built-in default below is used. This matters: without
 *   built-ins, an unseeded DB would send a password-reset email with no
 *   reset link in it.
 * - Variables are HTML-escaped when interpolated into htmlBody/subject
 *   contexts that render as HTML; text bodies are interpolated raw.
 */

let sesClient: SESClient | null = null;

function getSesClient(): SESClient {
  if (!sesClient) {
    const hasStaticCreds =
      env.awsAccessKeyId &&
      env.awsSecretAccessKey &&
      !env.awsAccessKeyId.startsWith('YOUR_') &&
      !env.awsAccessKeyId.includes('xxxx');
    sesClient = new SESClient({
      region: env.awsRegion,
      // No static keys => SDK default chain (EC2 IAM role in production,
      // which is the preferred setup — no keys on disk).
      ...(hasStaticCreds
        ? {
            credentials: {
              accessKeyId: env.awsAccessKeyId,
              secretAccessKey: env.awsSecretAccessKey,
            },
          }
        : {}),
    });
  }
  return sesClient;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function interpolate(
  template: string,
  variables: Record<string, string>,
  opts: { escapeHtml?: boolean } = {},
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const value = variables[key] ?? '';
    return opts.escapeHtml ? escapeHtml(value) : value;
  });
}

export interface EmailTemplateDef {
  subject: string;
  htmlBody: string;
  textBody: string;
}

const wrap = (inner: string) =>
  `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#111">${inner}` +
  `<p style="color:#666;font-size:12px">Rudra Gym — this is an automated message, please do not reply.</p></div>`;

/**
 * Built-in fallbacks for every template key used in the codebase.
 * DB rows with the same key override these (seed.ts seeds most of them;
 * expiry_3d / subscription_* are new and rely on
 * these defaults until seeded — see report).
 */
export const BUILTIN_TEMPLATES: Record<string, EmailTemplateDef> = {
  welcome: {
    subject: 'Welcome to Rudra Gym, {{fullName}}!',
    htmlBody: wrap(
      '<h2>Welcome to Rudra Gym!</h2><p>Hi {{fullName}}, your member account is ready. ' +
        'Sign in to choose a membership plan and track your progress.</p>',
    ),
    textBody:
      'Welcome to Rudra Gym! Hi {{fullName}}, your member account is ready. ' +
      'Sign in to choose a membership plan and track your progress.',
  },
  email_verify: {
    subject: 'Verify your Rudra Gym email',
    htmlBody: wrap(
      '<h2>Verify your email</h2><p>Hi {{fullName}}, confirm this email address for your ' +
        'Rudra Gym account:</p><p><a href="{{verifyUrl}}">{{verifyUrl}}</a></p>' +
        '<p>This link expires soon. If you did not create this account, ignore this email.</p>',
    ),
    textBody:
      'Hi {{fullName}}, verify your Rudra Gym email: {{verifyUrl}} ' +
      '(expires soon; ignore if you did not create this account).',
  },
  password_reset: {
    subject: 'Reset Your Rudra Gym Password',
    htmlBody: wrap(
      '<h2>Password reset</h2><p>We received a request to reset your Rudra Gym password. ' +
        'Use this link within 30 minutes:</p><p><a href="{{resetUrl}}">{{resetUrl}}</a></p>' +
        '<p>If you did not request this, ignore this email — your password stays unchanged.</p>',
    ),
    textBody:
      'Reset your Rudra Gym password (link expires in 30 minutes): {{resetUrl}} ' +
      'If you did not request this, ignore this email.',
  },
  membership_confirmed: {
    subject: 'Your {{planLabel}} Membership is Active — Rudra Gym',
    htmlBody: wrap(
      '<h2>Membership active</h2><p>Hi {{fullName}}, your {{planLabel}} membership is active ' +
        'from {{startDate}} to {{expiryDate}}.</p>' +
        '<p>Amount paid: <b>₹{{amountInr}}</b> via {{paymentMethod}}. Receipt: <b>{{receiptNumber}}</b>.</p>' +
        '<p>See you at the gym!</p>',
    ),
    textBody:
      'Hi {{fullName}}, your {{planLabel}} membership is active from {{startDate}} to {{expiryDate}}. ' +
      'Amount paid: ₹{{amountInr}} via {{paymentMethod}}. Receipt: {{receiptNumber}}.',
  },
  renewal_confirmed: {
    subject: 'Membership Renewed — Rudra Gym',
    htmlBody: wrap(
      '<h2>Membership renewed</h2><p>Hi {{fullName}}, your {{planLabel}} membership is renewed ' +
        'from {{startDate}} until {{expiryDate}}. Thank you for staying with Rudra Gym!</p>' +
        '<p>Amount paid: <b>₹{{amountInr}}</b> via {{paymentMethod}}. Receipt: <b>{{receiptNumber}}</b>.</p>',
    ),
    textBody:
      'Hi {{fullName}}, your {{planLabel}} membership is renewed from {{startDate}} until {{expiryDate}}. ' +
      'Amount paid: ₹{{amountInr}} via {{paymentMethod}}. Receipt: {{receiptNumber}}.',
  },
  payment_receipt: {
    subject: 'Payment Receipt {{receiptNumber}} — Rudra Gym',
    htmlBody: wrap(
      '<h2>Payment receipt</h2><p>Hi {{fullName}},</p><p>Receipt <b>{{receiptNumber}}</b></p>' +
        '<p>Amount: <b>₹{{amountInr}}</b> for {{planLabel}}, paid via {{paymentMethod}}.</p>' +
        '<p>Membership valid from {{startDate}} to {{expiryDate}}. ' +
        'Keep this email as your payment proof.</p>',
    ),
    textBody:
      'Hi {{fullName}}, receipt {{receiptNumber}}: ₹{{amountInr}} received for {{planLabel}} ' +
      'via {{paymentMethod}}. Membership valid from {{startDate}} to {{expiryDate}}.',
  },
  payment_failed: {
    subject: 'Payment Failed — Rudra Gym',
    htmlBody: wrap(
      '<h2>Payment failed</h2><p>Hi {{fullName}}, your payment for {{planLabel}} did not go ' +
        'through and no membership was activated. You can retry anytime from your dashboard. ' +
        'If money was debited, your bank/Razorpay will auto-refund it.</p>',
    ),
    textBody:
      'Hi {{fullName}}, your payment for {{planLabel}} failed; no membership was activated. ' +
      'Retry from your dashboard. Any debit will be auto-refunded by your bank/Razorpay.',
  },
  expiry_7d: {
    subject: 'Your Rudra Gym Membership Expires in 7 Days',
    htmlBody: wrap(
      '<h2>Membership expiring soon</h2><p>Hi {{fullName}}, your {{planLabel}} membership ' +
        'expires on {{expiryDate}} (7 days left). Renew from your dashboard to keep training ' +
        'without a break.</p>',
    ),
    textBody:
      'Hi {{fullName}}, your {{planLabel}} membership expires on {{expiryDate}} (7 days left). ' +
      'Renew from your dashboard.',
  },
  expiry_3d: {
    subject: 'Your Rudra Gym Membership Expires in 3 Days',
    htmlBody: wrap(
      '<h2>3 days left</h2><p>Hi {{fullName}}, your {{planLabel}} membership expires on ' +
        '{{expiryDate}} (3 days left). Renew online via Razorpay in under a minute.</p>',
    ),
    textBody:
      'Hi {{fullName}}, your {{planLabel}} membership expires on {{expiryDate}} (3 days left). ' +
      'Renew online via Razorpay.',
  },
  expiry_1d: {
    subject: 'Final Reminder: Membership Expires Tomorrow — Rudra Gym',
    htmlBody: wrap(
      '<h2>Expires tomorrow</h2><p>Hi {{fullName}}, your {{planLabel}} membership expires on ' +
        '{{expiryDate}}. Renew online via Razorpay today to continue uninterrupted.</p>',
    ),
    textBody:
      'Hi {{fullName}}, your {{planLabel}} membership expires tomorrow ({{expiryDate}}). ' +
      'Renew online via Razorpay today.',
  },
  subscription_activated: {
    subject: 'Autopay Set Up — Rudra Gym',
    htmlBody: wrap(
      '<h2>Autopay is on</h2><p>Hi {{fullName}}, autopay for your {{planLabel}} membership is ' +
        'set up. Each renewal will be charged automatically and you will get a receipt email. ' +
        'You can cancel autopay anytime from your dashboard.</p>',
    ),
    textBody:
      'Hi {{fullName}}, autopay for your {{planLabel}} membership is set up. ' +
      'Renewals will be charged automatically with a receipt email each time.',
  },
  subscription_halted: {
    subject: 'Action Needed: Autopay Failed — Rudra Gym',
    htmlBody: wrap(
      '<h2>Autopay payment failed</h2><p>Hi {{fullName}}, we could not charge your payment ' +
        'method for your {{planLabel}} renewal after several retries, so autopay is paused. ' +
        'Please update your payment method or renew manually from your dashboard.</p>',
    ),
    textBody:
      'Hi {{fullName}}, autopay for your {{planLabel}} renewal failed after retries and is ' +
      'paused. Please update your payment method or renew manually.',
  },
  subscription_cancelled: {
    subject: 'Autopay Cancelled — Rudra Gym',
    htmlBody: wrap(
      '<h2>Autopay cancelled</h2><p>Hi {{fullName}}, autopay for your {{planLabel}} membership ' +
        'has been cancelled. Your current paid period stays active until {{expiryDate}}.</p>',
    ),
    textBody:
      'Hi {{fullName}}, autopay for your {{planLabel}} membership is cancelled. ' +
      'Your paid period remains active until {{expiryDate}}.',
  },
  announcement: {
    subject: '{{title}} — Rudra Gym',
    htmlBody: wrap('<h2>{{title}}</h2><p>{{message}}</p>'),
    textBody: '{{title}}\n\n{{message}}',
  },
};

// Alias: earlier code/docs referred to the verification template by the
// longer name; auth routes + seed use `email_verify`.
BUILTIN_TEMPLATES.email_verification = BUILTIN_TEMPLATES.email_verify;

export function renderTemplate(
  templateKey: string,
  variables: Record<string, string>,
  dbTemplate?: EmailTemplateDef | null,
): EmailTemplateDef {
  const def: EmailTemplateDef =
    dbTemplate ??
    BUILTIN_TEMPLATES[templateKey] ?? {
      subject: `Notification from ${env.sesFromName}`,
      htmlBody: wrap('<p>{{message}}</p>'),
      textBody: '{{message}}',
    };
  return {
    subject: interpolate(def.subject, variables),
    htmlBody: interpolate(def.htmlBody, variables, { escapeHtml: true }),
    textBody: interpolate(def.textBody, variables),
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function sendTemplateEmail(params: {
  templateKey: string;
  toEmail: string;
  variables: Record<string, string>;
}): Promise<{ sent: boolean; mode: 'SES' | 'LOGGED_ONLY' | 'FAILED' }> {
  try {
    if (!EMAIL_RE.test(params.toEmail ?? '')) {
      console.warn(`[SES] Skipping email with invalid address for template ${params.templateKey}.`);
      return { sent: false, mode: 'FAILED' };
    }

    let dbTemplate: EmailTemplateDef | null = null;
    try {
      const tpl = await prisma.emailTemplate.findUnique({ where: { key: params.templateKey } });
      if (tpl) dbTemplate = { subject: tpl.subject, htmlBody: tpl.htmlBody, textBody: tpl.textBody };
    } catch (err) {
      // Template lookup failure must not block email — use built-in default.
      console.error('[SES] EmailTemplate lookup failed, using built-in template:', err instanceof Error ? err.message : err);
    }

    const { subject, htmlBody, textBody } = renderTemplate(
      params.templateKey,
      params.variables,
      dbTemplate,
    );

    if (!env.sesEnabled) {
      console.info(
        `[SES dry-run] To: ${params.toEmail} | Template: ${params.templateKey} | Subject: ${subject}`,
      );
      if (!env.isProd) {
        // Dev only: makes password-reset / verification flows testable
        // without SES. Never log bodies in production (reset links!).
        console.info(`[SES dry-run body] ${textBody}`);
      }
      return { sent: false, mode: 'LOGGED_ONLY' };
    }

    const ses = getSesClient();
    await ses.send(
      new SendEmailCommand({
        Source: `${env.sesFromName} <${env.sesFromEmail}>`,
        Destination: { ToAddresses: [params.toEmail] },
        Message: {
          Subject: { Data: subject, Charset: 'UTF-8' },
          Body: {
            Html: { Data: htmlBody, Charset: 'UTF-8' },
            Text: { Data: textBody, Charset: 'UTF-8' },
          },
        },
      }),
    );
    return { sent: true, mode: 'SES' };
  } catch (err) {
    console.error('[SES] Send failed (email dropped, request unaffected):', err);
    // FAILED (vs LOGGED_ONLY dry-run) lets callers such as the purchase
    // confirmation dedupe tell "intentionally not sending" apart from
    // "tried and failed, a retry may succeed".
    return { sent: false, mode: 'FAILED' };
  }
}

// ---------------------------------------------------------------------------
// Typed convenience wrappers (preferred for new call sites)
// ---------------------------------------------------------------------------

export const sendWelcomeEmail = (toEmail: string, fullName: string) =>
  sendTemplateEmail({ templateKey: 'welcome', toEmail, variables: { fullName } });

export const sendEmailVerificationEmail = (toEmail: string, fullName: string, verifyUrl: string) =>
  sendTemplateEmail({
    templateKey: 'email_verify',
    toEmail,
    variables: { fullName, verifyUrl },
  });

export const sendPasswordResetEmail = (toEmail: string, resetUrl: string) =>
  sendTemplateEmail({ templateKey: 'password_reset', toEmail, variables: { resetUrl } });

export const sendPaymentReceiptEmail = (params: {
  toEmail: string;
  fullName: string;
  receiptNumber: string;
  amountInr: number;
  planLabel: string;
  expiryDate: string;
  startDate?: string;
  paymentMethod?: string;
}) =>
  sendTemplateEmail({
    templateKey: 'payment_receipt',
    toEmail: params.toEmail,
    variables: {
      fullName: params.fullName,
      receiptNumber: params.receiptNumber,
      amountInr: String(params.amountInr),
      planLabel: params.planLabel,
      expiryDate: params.expiryDate,
      startDate: params.startDate ?? '',
      paymentMethod: params.paymentMethod ?? 'Razorpay (online)',
    },
  });

export const sendExpiryReminderEmail = (params: {
  toEmail: string;
  fullName: string;
  planLabel: string;
  expiryDate: string;
  daysLeft: 7 | 3 | 1;
}) =>
  sendTemplateEmail({
    templateKey: `expiry_${params.daysLeft}d`,
    toEmail: params.toEmail,
    variables: {
      fullName: params.fullName,
      planLabel: params.planLabel,
      expiryDate: params.expiryDate,
    },
  });
