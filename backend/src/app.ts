import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';
import { corsOrigins, env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { adminRouter } from './routes/admin.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { memberRouter } from './routes/member.routes.js';
import { paymentRouter } from './routes/payment.routes.js';
import { publicRouter } from './routes/public.routes.js';

export const app = express();

// Exactly one proxy hop (Nginx on EC2). Do not raise this: it would let
// clients spoof X-Forwarded-For and defeat IP rate limiting.
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    // Explicit allow-list only; never reflect arbitrary origins with credentials.
    origin: corsOrigins(),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);
app.use(
  express.json({
    limit: '2mb',
    // Capture exact bytes for Razorpay webhook HMAC verification
    // (payment.routes.ts reads req.rawBody; fails closed without it).
    verify: (req, _res, buf) => {
      (req as import('express').Request & { rawBody?: Buffer }).rawBody = buf;
    },
  }),
);
app.use(cookieParser());

// Log path only (no query string): medical-access reasons and any token-like
// query params must not land in access logs.
morgan.token('path-only', (req) => (req.url ?? '').split('?')[0]);
app.use(
  morgan(
    env.isProd
      ? ':remote-addr - :remote-user [:date[clf]] ":method :path-only HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent"'
      : ':method :path-only :status :response-time ms',
  ),
);

const tooMany = (error: string) => ({
  standardHeaders: 'draft-7' as const,
  legacyHeaders: false,
  message: { error },
});

// Credential endpoints: strict. Successful logins don't count, so a shared
// gym NAT IP is not locked out by legitimate members signing in.
const credentialLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  ...tooMany('Too many authentication attempts. Please try again shortly.'),
});
// Password-reset / verification mail triggers: strictest (mail-bomb guard).
const mailTriggerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  ...tooMany('Too many requests. Please try again later.'),
});
// WhatsApp OTP sends: per-account cooldown/hourly cap live in the DB
// (auth.routes.ts); this IP ceiling stops multi-account abuse from one
// connection. Verify attempts are capped per issued code in the DB too.
const otpSendLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  ...tooMany('Too many verification codes requested. Please try again later.'),
});
const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skipSuccessfulRequests: true,
  ...tooMany('Too many verification attempts. Please try again shortly.'),
});
// Public inquiry forms (contact / free trial): spam guard.
const inquiryLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  ...tooMany('Too many inquiries from this connection. Please try again later.'),
});
// Baseline ceiling for everything else under /api.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  ...tooMany('Too many requests. Please slow down.'),
});

app.use(
  '/uploads',
  express.static(path.resolve(process.cwd(), 'uploads'), {
    dotfiles: 'deny',
    index: false,
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    },
  }),
);

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'rudra-gym-backend',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api', apiLimiter);
app.use('/api/public/contact', inquiryLimiter);
app.use('/api/public/trial-booking', inquiryLimiter);
app.use('/api/public', publicRouter);
app.use('/api/auth/login', credentialLimiter);
app.use('/api/auth/register', credentialLimiter);
app.use('/api/auth/forgot-password', mailTriggerLimiter);
app.use('/api/auth/resend-verification', mailTriggerLimiter);
app.use('/api/auth/whatsapp/send-otp', otpSendLimiter);
app.use('/api/auth/whatsapp/verify-otp', otpVerifyLimiter);
app.use('/api/auth', authRouter);
app.use('/api/member', memberRouter);
app.use('/api/payments', paymentRouter);
app.use('/api/admin', adminRouter);

app.use((_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use(errorHandler);
