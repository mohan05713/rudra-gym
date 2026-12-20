import 'dotenv/config';

const nodeEnv = process.env.NODE_ENV ?? 'development';

export const env = {
  nodeEnv,
  isProd: nodeEnv === 'production',
  port: Number(process.env.PORT ?? 4000),
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',
  backendUrl: process.env.BACKEND_URL ?? 'http://localhost:4000',
  databaseUrl: process.env.DATABASE_URL ?? '',
  jwtSecret:
    process.env.JWT_SECRET ??
    (nodeEnv === 'production' ? '' : 'dev-only-insecure-secret-change-in-production-rudra-gym'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  medicalEncryptionKey:
    process.env.MEDICAL_ENCRYPTION_KEY ??
    (nodeEnv === 'production'
      ? ''
      : '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'),
  razorpayKeyId: process.env.RAZORPAY_KEY_ID ?? '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET ?? '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ?? '',
  awsRegion: process.env.AWS_REGION ?? 'ap-south-1',
  awsAccessKeyId: process.env.AWS_ACCESS_KEY_ID ?? '',
  awsSecretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? '',
  awsS3Bucket: process.env.AWS_S3_BUCKET ?? '',
  awsS3PublicBaseUrl: process.env.AWS_S3_PUBLIC_BASE_URL ?? '',
  sesFromEmail: process.env.SES_FROM_EMAIL ?? 'no-reply@rudragym.local',
  sesFromName: process.env.SES_FROM_NAME ?? 'Rudra Gym',
  sesEnabled: process.env.SES_ENABLED === 'true',
  enableCronJobs: process.env.ENABLE_CRON_JOBS !== 'false',
};

export function assertProductionSecrets() {
  if (!env.isProd) return;
  const missing: string[] = [];
  if (!env.databaseUrl) missing.push('DATABASE_URL');
  if (!env.jwtSecret || env.jwtSecret.length < 32) missing.push('JWT_SECRET (>=32 chars)');
  if (!/^[0-9a-fA-F]{64}$/.test(env.medicalEncryptionKey)) {
    missing.push('MEDICAL_ENCRYPTION_KEY (64 hex chars)');
  }
  if (missing.length > 0) {
    throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
  }
}
