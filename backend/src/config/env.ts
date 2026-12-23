import 'dotenv/config';

const nodeEnv = process.env.NODE_ENV ?? 'development';
const isProd = nodeEnv === 'production';
// Explicit escape hatch for IP-only (no-domain) production installs,
// where HTTPS is impossible until a domain exists (QA C-3). Default
// remains strict: https origins + Secure cookies. Only when this is
// exactly 'true' are http origins allowed and cookies non-Secure.
// Razorpay/WhatsApp webhooks and password-reset links still need a
// real HTTPS domain — this mode is a stopgap, not a launch config.
const allowInsecureHttp = process.env.ALLOW_INSECURE_HTTP === 'true';
if (isProd && allowInsecureHttp) {
  console.warn(
    '⚠️  ALLOW_INSECURE_HTTP=true: production is running over plain HTTP. ' +
      'Session cookies are NOT Secure and traffic is unencrypted. ' +
      'Point a domain at this server, enable HTTPS, then remove ALLOW_INSECURE_HTTP.',
  );
}

// Known placeholder/example values that have appeared in this repo's docs and
// examples. They must never be used as real secrets in production.
export const KNOWN_PLACEHOLDER_SECRETS = new Set([
  'dev-only-insecure-secret-change-in-production-rudra-gym',
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  'ChangeMeImmediately#2026',
]);

export const env = {
  nodeEnv,
  isProd,
  port: Number(process.env.PORT ?? 4000),
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',
  backendUrl: process.env.BACKEND_URL ?? 'http://localhost:4000',
  databaseUrl: process.env.DATABASE_URL ?? '',
  jwtSecret:
    process.env.JWT_SECRET ??
    (isProd ? '' : 'dev-only-insecure-secret-change-in-production-rudra-gym'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  allowInsecureHttp,
  // Secure cookies are mandatory in production (HTTPS via Nginx) even if
  // COOKIE_SECURE was forgotten; opt-in only for plain-http local dev.
  // ALLOW_INSECURE_HTTP (IP-only installs) is the sole production
  // exception — a Secure cookie would never be sent back over http and
  // login could never persist.
  cookieSecure: (isProd && !allowInsecureHttp) || process.env.COOKIE_SECURE === 'true',
  medicalEncryptionKey:
    process.env.MEDICAL_ENCRYPTION_KEY ??
    (isProd
      ? ''
      : '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'),
  razorpayKeyId: process.env.RAZORPAY_KEY_ID ?? '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET ?? '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ?? '',
  // Optional JSON map of membership-plan slug -> Razorpay plan id,
  // e.g. {"plan-1m":"plan_xxx"}. Parsed/validated by services/razorpay.ts.
  razorpayPlanIdMap: process.env.RAZORPAY_PLAN_ID_MAP ?? '',
  awsRegion: process.env.AWS_REGION ?? 'ap-south-1',
  awsAccessKeyId: process.env.AWS_ACCESS_KEY_ID ?? '',
  awsSecretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? '',
  awsS3Bucket: process.env.AWS_S3_BUCKET ?? '',
  awsS3PublicBaseUrl: process.env.AWS_S3_PUBLIC_BASE_URL ?? '',
  sesFromEmail: process.env.SES_FROM_EMAIL ?? 'no-reply@rudragym.local',
  sesFromName: process.env.SES_FROM_NAME ?? 'Rudra Gym',
  sesEnabled: process.env.SES_ENABLED === 'true',
  // Meta WhatsApp Business Cloud API. WHATSAPP_ENABLED=false (default) is a
  // dry-run: messages are logged with a masked phone number and never sent,
  // exactly like SES. Template names must match templates approved in Meta
  // Business Manager (see backend/.env.example for parameter order).
  whatsappEnabled: process.env.WHATSAPP_ENABLED === 'true',
  whatsappAccessToken: process.env.WHATSAPP_ACCESS_TOKEN ?? '',
  whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID ?? '',
  whatsappTemplateOtp: process.env.WHATSAPP_TEMPLATE_OTP ?? 'rudra_otp',
  whatsappTemplatePaymentConfirmation:
    process.env.WHATSAPP_TEMPLATE_PAYMENT_CONFIRMATION ?? 'rudra_payment_confirmation',
  whatsappTemplateExpiryReminder:
    process.env.WHATSAPP_TEMPLATE_EXPIRY_REMINDER ?? 'rudra_expiry_reminder',
  whatsappTemplateLanguage: process.env.WHATSAPP_TEMPLATE_LANGUAGE ?? 'en',
  whatsappApiVersion: process.env.WHATSAPP_API_VERSION ?? 'v21.0',
  // Optional dedicated secret for HMAC-hashing WhatsApp OTP codes. Falls
  // back to JWT_SECRET so no new required config is introduced; set a
  // separate value if you want OTP hashes independent of session signing.
  whatsappOtpSecret: process.env.WHATSAPP_OTP_SECRET ?? '',
  enableCronJobs: process.env.ENABLE_CRON_JOBS !== 'false',
};

export function corsOrigins(): string[] {
  return env.frontendUrl.split(',').map((s) => s.trim()).filter(Boolean);
}

export function assertProductionSecrets() {
  if (!env.isProd) return;
  const problems: string[] = [];
  if (!env.databaseUrl) problems.push('DATABASE_URL is required');
  if (!env.jwtSecret || env.jwtSecret.length < 32 || KNOWN_PLACEHOLDER_SECRETS.has(env.jwtSecret)) {
    problems.push('JWT_SECRET must be a unique random string of at least 32 characters');
  }
  if (!/^[0-9a-fA-F]{64}$/.test(env.medicalEncryptionKey) ||
      KNOWN_PLACEHOLDER_SECRETS.has(env.medicalEncryptionKey.toLowerCase())) {
    problems.push('MEDICAL_ENCRYPTION_KEY must be a unique 64-hex-char (32-byte) key, not the example value');
  }
  const origins = corsOrigins();
  if (origins.length === 0 || origins.includes('*')) {
    problems.push('FRONTEND_URL must list explicit origin(s); "*" is not allowed with credentials');
  }
  if (
    !env.allowInsecureHttp &&
    origins.some((o) => o.startsWith('http://') && !o.includes('localhost'))
  ) {
    problems.push(
      'FRONTEND_URL origins must use https:// in production ' +
        '(or set ALLOW_INSECURE_HTTP=true for an IP-only install without a domain)',
    );
  }
  if (!/^\d+[smhd]$/.test(env.jwtExpiresIn)) problems.push('JWT_EXPIRES_IN must look like 12h or 7d');
  if (env.whatsappEnabled) {
    if (!env.whatsappAccessToken || env.whatsappAccessToken.includes('xxxx') ||
        env.whatsappAccessToken.startsWith('YOUR_')) {
      problems.push('WHATSAPP_ACCESS_TOKEN is required when WHATSAPP_ENABLED=true');
    }
    if (!/^\d+$/.test(env.whatsappPhoneNumberId)) {
      problems.push('WHATSAPP_PHONE_NUMBER_ID must be the numeric Meta phone-number id when WHATSAPP_ENABLED=true');
    }
  }
  if (env.whatsappOtpSecret && env.whatsappOtpSecret.length < 32) {
    problems.push('WHATSAPP_OTP_SECRET must be at least 32 characters when set');
  }
  if (problems.length > 0) {
    throw new Error(`Invalid production configuration: ${problems.join('; ')}`);
  }
}
