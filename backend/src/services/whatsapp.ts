import { env } from '../config/env.js';
import { maskPhone, normalizePhoneToE164 } from '../utils/phone.js';

export { maskPhone, normalizePhoneToE164 } from '../utils/phone.js';

/**
 * Meta WhatsApp Business Cloud API abstraction.
 *
 * Guarantees (mirrors services/ses.ts):
 * - NEVER throws. WhatsApp is a side-effect; a broken Meta config or an
 *   API outage must not fail registration, OTP verification bookkeeping,
 *   or (especially) a verified payment. Callers get a result object.
 * - WHATSAPP_ENABLED=false (default) => dry-run: log the masked phone
 *   number and template name, make no network call. The OTP code itself
 *   is logged ONLY in dry-run AND only when NODE_ENV != production, so
 *   the flow is testable locally and codes never reach production logs.
 * - Template messages are the default because business-initiated
 *   messages outside the 24-hour customer-service window REQUIRE an
 *   approved template. Plain text is only a fallback (used when a
 *   template name is configured empty) and will only deliver inside an
 *   open 24-hour session window.
 * - Access token and message parameters (which can contain OTP codes)
 *   are never logged.
 *
 * Template parameter order (must match the approved Meta templates):
 * - OTP (authentication): body {{1}} = code; copy-code URL button
 *   parameter = code.
 * - Payment confirmation: {{1}} name, {{2}} plan, {{3}} amount,
 *   {{4}} start date, {{5}} expiry date, {{6}} receipt number,
 *   {{7}} payment method.
 * - Expiry reminder: {{1}} name, {{2}} plan, {{3}} expiry date,
 *   {{4}} days left.
 */

export interface WhatsAppConfig {
  enabled: boolean;
  accessToken: string;
  phoneNumberId: string;
  templateOtp: string;
  templatePaymentConfirmation: string;
  templateExpiryReminder: string;
  templateLanguage: string;
  apiVersion: string;
  isProd: boolean;
}

export function whatsappConfigFromEnv(): WhatsAppConfig {
  return {
    enabled: env.whatsappEnabled,
    accessToken: env.whatsappAccessToken,
    phoneNumberId: env.whatsappPhoneNumberId,
    templateOtp: env.whatsappTemplateOtp,
    templatePaymentConfirmation: env.whatsappTemplatePaymentConfirmation,
    templateExpiryReminder: env.whatsappTemplateExpiryReminder,
    templateLanguage: env.whatsappTemplateLanguage,
    apiVersion: env.whatsappApiVersion,
    isProd: env.isProd,
  };
}

export interface WhatsAppSendResult {
  sent: boolean;
  /** WHATSAPP = accepted by Meta; DRY_RUN = disabled, logged only;
   *  FAILED = enabled but not delivered (config/network/API error). */
  mode: 'WHATSAPP' | 'DRY_RUN' | 'FAILED';
  messageId?: string;
  error?: string;
}

type FetchImpl = typeof fetch;

export interface WhatsAppSendOptions {
  configOverride?: Partial<WhatsAppConfig>;
  fetchImpl?: FetchImpl;
}

function isPlaceholder(value: string): boolean {
  return !value || value.includes('xxxx') || value.startsWith('YOUR_') || value.startsWith('REPLACE_');
}

export function isWhatsAppConfigured(config: WhatsAppConfig = whatsappConfigFromEnv()): boolean {
  return config.enabled && !isPlaceholder(config.accessToken) && /^\d+$/.test(config.phoneNumberId);
}

// ---------------------------------------------------------------------------
// Payload builders (pure; unit-tested)
// ---------------------------------------------------------------------------

export function buildTemplatePayload(params: {
  to: string;
  templateName: string;
  language: string;
  bodyParams: string[];
  /** Copy-code / URL button parameter (authentication templates). */
  buttonParam?: string;
}): Record<string, unknown> {
  const components: Record<string, unknown>[] = [];
  if (params.bodyParams.length > 0) {
    components.push({
      type: 'body',
      parameters: params.bodyParams.map((text) => ({ type: 'text', text })),
    });
  }
  if (params.buttonParam !== undefined) {
    components.push({
      type: 'button',
      sub_type: 'url',
      index: '0',
      parameters: [{ type: 'text', text: params.buttonParam }],
    });
  }
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: params.to,
    type: 'template',
    template: {
      name: params.templateName,
      language: { code: params.language },
      ...(components.length > 0 ? { components } : {}),
    },
  };
}

export function buildTextPayload(params: { to: string; text: string }): Record<string, unknown> {
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: params.to,
    type: 'text',
    text: { preview_url: false, body: params.text },
  };
}

// ---------------------------------------------------------------------------
// Transport
// ---------------------------------------------------------------------------

async function postToMeta(params: {
  config: WhatsAppConfig;
  payload: Record<string, unknown>;
  logLabel: string;
  maskedPhone: string;
  fetchImpl: FetchImpl;
}): Promise<WhatsAppSendResult> {
  const { config } = params;
  const version = config.apiVersion.replace(/^\/+|\/+$/g, '') || 'v21.0';
  const url = `https://graph.facebook.com/${version}/${config.phoneNumberId}/messages`;
  try {
    const res = await params.fetchImpl(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params.payload),
      signal: AbortSignal.timeout(10_000),
    });
    const bodyText = await res.text().catch(() => '');
    if (!res.ok) {
      // Meta error bodies contain a code/message, never our token or
      // parameters; still truncate and strip newlines for log safety.
      let detail = '';
      try {
        const parsed = JSON.parse(bodyText) as { error?: { code?: number; message?: string } };
        if (parsed.error) detail = ` code=${parsed.error.code ?? '?'} ${parsed.error.message ?? ''}`;
      } catch {
        /* non-JSON error body: log status only */
      }
      console.error(
        `[WhatsApp] Send failed (${params.logLabel}) to ${params.maskedPhone}: HTTP ${res.status}${detail.slice(0, 200)}`,
      );
      return { sent: false, mode: 'FAILED', error: `Meta API HTTP ${res.status}` };
    }
    let messageId: string | undefined;
    try {
      const parsed = JSON.parse(bodyText) as { messages?: Array<{ id?: string }> };
      messageId = parsed.messages?.[0]?.id;
    } catch {
      /* accepted but unparseable body: still a success */
    }
    return { sent: true, mode: 'WHATSAPP', messageId };
  } catch (err) {
    console.error(
      `[WhatsApp] Send error (${params.logLabel}) to ${params.maskedPhone}:`,
      err instanceof Error ? err.message : err,
    );
    return { sent: false, mode: 'FAILED', error: 'Network error contacting Meta API' };
  }
}

async function sendPayload(params: {
  phone: string;
  payload: (to: string) => Record<string, unknown>;
  logLabel: string;
  /** OTP code, logged only in non-production dry-run. Never logged otherwise. */
  devOnlyCode?: string;
  options?: WhatsAppSendOptions;
}): Promise<WhatsAppSendResult> {
  try {
    const config: WhatsAppConfig = { ...whatsappConfigFromEnv(), ...params.options?.configOverride };
    const to = normalizePhoneToE164(params.phone);
    if (!to) {
      console.warn(`[WhatsApp] Skipping ${params.logLabel}: stored phone is not a valid WhatsApp number.`);
      return { sent: false, mode: 'FAILED', error: 'Invalid phone number' };
    }
    const masked = maskPhone(to);

    if (!config.enabled) {
      console.info(`[WhatsApp dry-run] To: ${masked} | ${params.logLabel}`);
      if (params.devOnlyCode && !config.isProd) {
        // Dev only: makes the OTP flow testable without Meta. This is
        // the ONLY place a code is ever logged, and production
        // (NODE_ENV=production) can never reach it.
        console.info(`[WhatsApp dry-run] Dev OTP code for ${masked}: ${params.devOnlyCode}`);
      }
      return { sent: false, mode: 'DRY_RUN' };
    }

    if (!isWhatsAppConfigured(config)) {
      console.error(
        `[WhatsApp] Enabled but WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID missing or placeholder; ${params.logLabel} to ${masked} not sent.`,
      );
      return { sent: false, mode: 'FAILED', error: 'WhatsApp is not configured' };
    }

    return await postToMeta({
      config,
      payload: params.payload(to),
      logLabel: params.logLabel,
      maskedPhone: masked,
      fetchImpl: params.options?.fetchImpl ?? fetch,
    });
  } catch (err) {
    // Belt and braces: this module must never throw to callers.
    console.error(`[WhatsApp] Unexpected error (${params.logLabel}):`, err instanceof Error ? err.message : err);
    return { sent: false, mode: 'FAILED', error: 'Unexpected WhatsApp error' };
  }
}

// ---------------------------------------------------------------------------
// Public senders
// ---------------------------------------------------------------------------

export function sendWhatsAppTemplate(
  params: { phone: string; templateName: string; bodyParams: string[]; buttonParam?: string; logLabel?: string },
  options?: WhatsAppSendOptions,
): Promise<WhatsAppSendResult> {
  const config: WhatsAppConfig = { ...whatsappConfigFromEnv(), ...options?.configOverride };
  return sendPayload({
    phone: params.phone,
    logLabel: params.logLabel ?? `template ${params.templateName}`,
    payload: (to) =>
      buildTemplatePayload({
        to,
        templateName: params.templateName,
        language: config.templateLanguage,
        bodyParams: params.bodyParams,
        buttonParam: params.buttonParam,
      }),
    options,
  });
}

/** Plain text — only delivers inside an open 24-hour session window. */
export function sendWhatsAppText(
  params: { phone: string; text: string; logLabel?: string },
  options?: WhatsAppSendOptions,
): Promise<WhatsAppSendResult> {
  return sendPayload({
    phone: params.phone,
    logLabel: params.logLabel ?? 'text message',
    payload: (to) => buildTextPayload({ to, text: params.text }),
    options,
  });
}

export function sendWhatsAppOtp(
  params: { phone: string; code: string },
  options?: WhatsAppSendOptions,
): Promise<WhatsAppSendResult> {
  const config: WhatsAppConfig = { ...whatsappConfigFromEnv(), ...options?.configOverride };
  if (!config.templateOtp) {
    // No authentication template configured: text fallback (session
    // window only). Still never logs the code outside dev dry-run.
    return sendPayload({
      phone: params.phone,
      logLabel: 'OTP (text fallback)',
      devOnlyCode: params.code,
      payload: (to) =>
        buildTextPayload({
          to,
          text: `Your Rudra Gym verification code is ${params.code}. It expires in 10 minutes. Do not share it with anyone.`,
        }),
      options,
    });
  }
  return sendPayload({
    phone: params.phone,
    logLabel: `OTP template ${config.templateOtp}`,
    devOnlyCode: params.code,
    payload: (to) =>
      buildTemplatePayload({
        to,
        templateName: config.templateOtp,
        language: config.templateLanguage,
        bodyParams: [params.code],
        buttonParam: params.code,
      }),
    options,
  });
}

export interface PaymentConfirmationWhatsAppParams {
  phone: string;
  fullName: string;
  planLabel: string;
  /** Pre-formatted, e.g. "₹4,500". */
  amount: string;
  startDate: string;
  expiryDate: string;
  receiptNumber: string;
  paymentMethod: string;
}

export function sendWhatsAppPaymentConfirmation(
  params: PaymentConfirmationWhatsAppParams,
  options?: WhatsAppSendOptions,
): Promise<WhatsAppSendResult> {
  const config: WhatsAppConfig = { ...whatsappConfigFromEnv(), ...options?.configOverride };
  if (!config.templatePaymentConfirmation) {
    return sendWhatsAppText(
      {
        phone: params.phone,
        logLabel: 'payment confirmation (text fallback)',
        text:
          `Hi ${params.fullName}, payment confirmed at Rudra Gym. Plan: ${params.planLabel}, ` +
          `amount: ${params.amount}, valid ${params.startDate} to ${params.expiryDate}. ` +
          `Receipt: ${params.receiptNumber}. Payment method: ${params.paymentMethod}. See you at the gym!`,
      },
      options,
    );
  }
  return sendWhatsAppTemplate(
    {
      phone: params.phone,
      templateName: config.templatePaymentConfirmation,
      logLabel: `payment confirmation template ${config.templatePaymentConfirmation}`,
      bodyParams: [
        params.fullName,
        params.planLabel,
        params.amount,
        params.startDate,
        params.expiryDate,
        params.receiptNumber,
        params.paymentMethod,
      ],
    },
    options,
  );
}

export function sendWhatsAppExpiryReminder(
  params: { phone: string; fullName: string; planLabel: string; expiryDate: string; daysLeft: 7 | 3 | 1 },
  options?: WhatsAppSendOptions,
): Promise<WhatsAppSendResult> {
  const config: WhatsAppConfig = { ...whatsappConfigFromEnv(), ...options?.configOverride };
  if (!config.templateExpiryReminder) {
    return sendWhatsAppText(
      {
        phone: params.phone,
        logLabel: 'expiry reminder (text fallback)',
        text:
          `Hi ${params.fullName}, your ${params.planLabel} membership at Rudra Gym expires on ` +
          `${params.expiryDate} (${params.daysLeft} day${params.daysLeft === 1 ? '' : 's'} left). ` +
          'Renew from your dashboard to keep training without a break.',
      },
      options,
    );
  }
  return sendWhatsAppTemplate(
    {
      phone: params.phone,
      templateName: config.templateExpiryReminder,
      logLabel: `expiry reminder template ${config.templateExpiryReminder}`,
      bodyParams: [params.fullName, params.planLabel, params.expiryDate, String(params.daysLeft)],
    },
    options,
  );
}
