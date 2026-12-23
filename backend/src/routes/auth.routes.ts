import { Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { AUTH_COOKIE_NAME, requireAuth, signAuthToken } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { sendTemplateEmail } from '../services/ses.js';
import { maskPhone, normalizePhoneToE164, sendWhatsAppOtp } from '../services/whatsapp.js';
import { logAudit } from '../utils/audit.js';
import { normalizedPhoneSchema, phoneLookupVariants } from '../utils/phone.js';
import {
  createOneTimeToken,
  hashOneTimeToken,
  isOneTimeTokenUsable,
} from '../utils/tokens.js';
import {
  OTP_MAX_ATTEMPTS,
  OTP_TTL_MS,
  evaluateOtpSend,
  evaluateOtpVerify,
  generateOtpCode,
  hashOtp,
  otpHashMatches,
} from '../utils/whatsappOtp.js';

export const authRouter = Router();

// bcrypt silently truncates past 72 bytes, so cap passwords there.
export const passwordSchema = z.string().min(8).max(72);
// Accepts spaces/dashes and any Indian format; stored as +E.164 (QA M-1).
export const phoneSchema = normalizedPhoneSchema;
// Past date, plausible age; rejects "2999-01-01" and garbage that would
// otherwise become an Invalid Date and a 500 from Prisma.
export const dateOfBirthSchema = z.string().refine((val) => {
  const t = Date.parse(val);
  if (Number.isNaN(t)) return false;
  const now = Date.now();
  return t < now && t > now - 110 * 365.25 * 24 * 60 * 60 * 1000;
}, 'Valid date of birth required');

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(150),
  phone: phoneSchema,
  dateOfBirth: dateOfBirthSchema,
  password: passwordSchema,
});

const loginSchema = z.object({
  identifier: z.string().trim().min(3).max(150),
  password: z.string().min(1).max(72),
});

// Cookie attributes are shared verbatim between set and clear so logout
// actually clears the cookie the browser stored.
const authCookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: env.cookieSecure,
  path: '/',
};

function setAuthCookie(res: import('express').Response, token: string) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...authCookieOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function safeUser(user: {
  id: string;
  role: Role;
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth: Date | null;
  address: string | null;
  profileImageUrl: string | null;
  isActive: boolean;
  emailVerifiedAt?: Date | null;
  phoneVerifiedAt?: Date | null;
  createdAt: Date;
}) {
  return {
    id: user.id,
    role: user.role,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    dateOfBirth: user.dateOfBirth ? user.dateOfBirth.toISOString().slice(0, 10) : null,
    address: user.address,
    profileImageUrl: user.profileImageUrl,
    isActive: user.isActive,
    // Verification is non-blocking (existing members/admins predate it);
    // the frontend uses these to prompt, never to lock anyone out.
    emailVerified: Boolean(user.emailVerifiedAt),
    emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
    phoneVerified: Boolean(user.phoneVerifiedAt),
    phoneVerifiedAt: user.phoneVerifiedAt ? user.phoneVerifiedAt.toISOString() : null,
    createdAt: user.createdAt,
  };
}

// Compared against when the account does not exist, so login timing does not
// reveal whether an email/phone is registered.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('dummy-password-for-timing-parity', 12);

export const EMAIL_VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
export const EMAIL_VERIFY_RESEND_COOLDOWN_MS = 60 * 1000;
export const PASSWORD_RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

/**
 * Resend guard: a verification token issued <60s ago is still fresh, so
 * re-issuing would only mail-bomb the inbox and invalidate the link the
 * member may be about to click. Issue time is inferred from the expiry
 * (expiry = issue + 24h), so no extra column is needed.
 */
export function shouldResendEmailVerification(params: {
  now: Date;
  emailVerifiedAt: Date | null;
  verifyTokenHash: string | null;
  verifyTokenExp: Date | null;
}): boolean {
  if (params.emailVerifiedAt) return false;
  if (params.verifyTokenHash && params.verifyTokenExp) {
    const issuedAt = params.verifyTokenExp.getTime() - EMAIL_VERIFY_TOKEN_TTL_MS;
    if (params.now.getTime() - issuedAt < EMAIL_VERIFY_RESEND_COOLDOWN_MS) return false;
  }
  return true;
}

async function issueEmailVerification(user: { id: string; email: string; fullName: string }) {
  const { rawToken, tokenHash } = createOneTimeToken();
  await prisma.user.update({
    where: { id: user.id },
    data: {
      verifyTokenHash: tokenHash,
      verifyTokenExp: new Date(Date.now() + EMAIL_VERIFY_TOKEN_TTL_MS),
    },
  });
  await sendTemplateEmail({
    templateKey: 'email_verify',
    toEmail: user.email,
    variables: {
      fullName: user.fullName,
      // Frontend contract: /login?verifyToken=<token>, then POST /api/auth/verify-email
      verifyUrl: `${env.frontendUrl.split(',')[0].trim()}/login?verifyToken=${rawToken}`,
    },
  });
}

// Public registration MUST ALWAYS assign Role.MEMBER (ignores any client-supplied role)
authRouter.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const email = data.email.toLowerCase();
    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { phone: { in: phoneLookupVariants(data.phone) } }] },
    });
    if (existing) {
      throw new HttpError(409, 'An account with this email or phone number already exists.');
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await prisma.user.create({
      data: {
        role: Role.MEMBER,
        fullName: data.fullName,
        email,
        phone: data.phone,
        dateOfBirth: new Date(data.dateOfBirth),
        passwordHash,
      },
    });

    setAuthCookie(res, signAuthToken(user.id, user.role, user.tokenVersion));

    // Email problems must never fail registration; verification is
    // non-blocking for login (existing members predate it).
    try {
      await issueEmailVerification(user);
      await sendTemplateEmail({
        templateKey: 'welcome',
        toEmail: user.email,
        variables: { fullName: user.fullName },
      });
    } catch (err) {
      console.error('Registration email failed:', err);
    }

    await prisma.notification.create({
      data: {
        userId: user.id,
        title: 'Welcome to Rudra Gym',
        message: 'Your member account is active. Complete your profile and choose a membership plan.',
        type: 'WELCOME',
        channel: 'IN_APP',
      },
    });

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'MEMBER_REGISTERED',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
    });

    // Cookie-only auth: the JWT is never returned in the JSON body.
    res.status(201).json({ user: safeUser(user) });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const idLower = data.identifier.toLowerCase();
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: idLower }, { phone: { in: phoneLookupVariants(data.identifier) } }],
      },
    });
    const valid = await bcrypt.compare(data.password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
    if (!user || !user.isActive || !valid) {
      throw new HttpError(401, 'Invalid credentials or account deactivated.');
    }

    setAuthCookie(res, signAuthToken(user.id, user.role, user.tokenVersion));

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
    });

    res.json({ user: safeUser(user) });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (_req, res) => {
  res.clearCookie(AUTH_COOKIE_NAME, authCookieOptions);
  res.json({ message: 'Logged out successfully.' });
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw new HttpError(404, 'User not found.');
    res.json({ user: safeUser(user) });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/verify-email', async (req, res, next) => {
  try {
    const { token } = z.object({ token: z.string().min(16).max(256) }).parse(req.body);
    const user = await prisma.user.findFirst({
      where: { verifyTokenHash: hashOneTimeToken(token) },
    });
    if (
      !user ||
      !isOneTimeTokenUsable({
        rawToken: token,
        storedHash: user.verifyTokenHash,
        expiresAt: user.verifyTokenExp,
        now: new Date(),
      })
    ) {
      throw new HttpError(400, 'Verification token is invalid or expired.');
    }
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { emailVerifiedAt: new Date(), verifyTokenHash: null, verifyTokenExp: null },
    });
    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'EMAIL_VERIFIED',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
    });
    res.json({
      message: 'Email verified successfully.',
      emailVerified: true,
      emailVerifiedAt: updated.emailVerifiedAt?.toISOString() ?? null,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/resend-verification', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw new HttpError(404, 'User not found.');
    // Same generic response whether already verified, in cooldown, or
    // freshly sent — the endpoint must not become an oracle, and email
    // failure must not 500 (sendTemplateEmail never throws).
    if (
      shouldResendEmailVerification({
        now: new Date(),
        emailVerifiedAt: user.emailVerifiedAt,
        verifyTokenHash: user.verifyTokenHash,
        verifyTokenExp: user.verifyTokenExp,
      })
    ) {
      await issueEmailVerification(user);
    }
    res.json({
      message: 'If your email is not yet verified, a verification link has been sent.',
      emailVerified: Boolean(user.emailVerifiedAt),
      emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// WhatsApp OTP phone verification (authenticated; own phone only — the
// number always comes from the account record, never from the request,
// so nobody can OTP-spam or verify someone else's number).
// ---------------------------------------------------------------------------

const OTP_GENERIC_ERROR = 'Invalid or expired code. Please request a new code and try again.';

authRouter.post('/whatsapp/send-otp', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw new HttpError(404, 'User not found.');
    if (user.phoneVerifiedAt) {
      res.json({
        message: 'Your phone number is already verified.',
        phoneVerified: true,
        phoneVerifiedAt: user.phoneVerifiedAt.toISOString(),
      });
      return;
    }

    const phoneE164 = normalizePhoneToE164(user.phone);
    if (!phoneE164) {
      throw new HttpError(
        400,
        'Your saved phone number is not a valid WhatsApp number. Update it in your profile and try again.',
      );
    }

    const now = new Date();
    const decision = evaluateOtpSend({
      now,
      lastSentAt: user.whatsappOtpLastSentAt,
      windowStartAt: user.whatsappOtpWindowStartAt,
      sendCount: user.whatsappOtpSendCount,
    });
    if (!decision.allowed) {
      res.setHeader('Retry-After', String(decision.retryAfterSeconds ?? 60));
      throw new HttpError(
        429,
        decision.reason === 'hourly_cap'
          ? 'Too many verification codes requested. Please try again later.'
          : 'Please wait a moment before requesting another code.',
      );
    }

    const code = generateOtpCode();
    // Optimistic-concurrency claim on lastSentAt: two concurrent sends
    // for the same account cannot both go out (cooldown bypass).
    const claim = await prisma.user.updateMany({
      where: { id: user.id, whatsappOtpLastSentAt: user.whatsappOtpLastSentAt },
      data: {
        whatsappOtpHash: hashOtp({ userId: user.id, phoneE164, code }),
        whatsappOtpExp: new Date(now.getTime() + OTP_TTL_MS),
        whatsappOtpAttempts: 0,
        whatsappOtpLastSentAt: now,
        whatsappOtpSendCount: decision.nextSendCount,
        whatsappOtpWindowStartAt: decision.nextWindowStartAt,
      },
    });
    if (claim.count === 0) {
      throw new HttpError(429, 'Please wait a moment before requesting another code.');
    }

    const sendRes = await sendWhatsAppOtp({ phone: user.phone, code });
    if (sendRes.mode === 'FAILED') {
      // Code never reached the member: invalidate it (cooldown/cap state
      // is kept, so this cannot be used to bypass rate limits).
      await prisma.user.updateMany({
        where: { id: user.id, whatsappOtpLastSentAt: now },
        data: { whatsappOtpHash: null, whatsappOtpExp: null, whatsappOtpAttempts: 0 },
      });
      throw new HttpError(502, 'Could not send the WhatsApp verification code. Please try again shortly.');
    }

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'WHATSAPP_OTP_SENT',
      entityType: 'User',
      entityId: user.id,
      metadata: { phoneMasked: maskPhone(phoneE164), mode: sendRes.mode },
      ipAddress: req.ip,
    });

    res.json({
      message: 'A 6-digit verification code has been sent to your WhatsApp number.',
      phoneVerified: false,
      phoneMasked: maskPhone(phoneE164),
      expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
      resendAfterSeconds: 60,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/whatsapp/verify-otp', requireAuth, async (req, res, next) => {
  try {
    const { code } = z
      .object({ code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code') })
      .parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw new HttpError(404, 'User not found.');
    if (user.phoneVerifiedAt) {
      res.json({
        message: 'Your phone number is already verified.',
        phoneVerified: true,
        phoneVerifiedAt: user.phoneVerifiedAt.toISOString(),
        user: safeUser(user),
      });
      return;
    }

    const phoneE164 = normalizePhoneToE164(user.phone);
    const hashMatches = phoneE164
      ? otpHashMatches({
          userId: user.id,
          phoneE164,
          code,
          storedHash: user.whatsappOtpHash,
        })
      : false;
    const decision = evaluateOtpVerify({
      now: new Date(),
      storedHash: user.whatsappOtpHash,
      expiresAt: user.whatsappOtpExp,
      attempts: user.whatsappOtpAttempts,
      hashMatches,
    });

    if (!decision.ok) {
      if (decision.reason === 'mismatch' && user.whatsappOtpHash) {
        // Count the attempt against this specific issued code; burn the
        // code once the attempt budget is exhausted.
        const exhausted = decision.attemptsRemaining <= 0;
        await prisma.user.updateMany({
          where: { id: user.id, whatsappOtpHash: user.whatsappOtpHash },
          data: exhausted
            ? { whatsappOtpAttempts: OTP_MAX_ATTEMPTS, whatsappOtpHash: null, whatsappOtpExp: null }
            : { whatsappOtpAttempts: { increment: 1 } },
        });
      }
      // One generic error for every failure mode (no oracle for
      // expired vs locked vs wrong vs never-issued).
      throw new HttpError(400, OTP_GENERIC_ERROR);
    }

    const verifiedAt = new Date();
    const claim = await prisma.user.updateMany({
      where: { id: user.id, whatsappOtpHash: user.whatsappOtpHash, phoneVerifiedAt: null },
      data: {
        phoneVerifiedAt: verifiedAt,
        whatsappOtpHash: null,
        whatsappOtpExp: null,
        whatsappOtpAttempts: 0,
      },
    });
    if (claim.count === 0) throw new HttpError(400, OTP_GENERIC_ERROR);

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'WHATSAPP_PHONE_VERIFIED',
      entityType: 'User',
      entityId: user.id,
      metadata: { phoneMasked: phoneE164 ? maskPhone(phoneE164) : null },
      ipAddress: req.ip,
    });

    const updated = await prisma.user.findUnique({ where: { id: user.id } });
    res.json({
      message: 'Phone number verified successfully.',
      phoneVerified: true,
      phoneVerifiedAt: verifiedAt.toISOString(),
      user: updated ? safeUser(updated) : undefined,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/forgot-password', async (req, res, next) => {
  try {
    const { email } = z.object({ email: z.string().trim().email() }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (user && user.isActive) {
      const { rawToken, tokenHash } = createOneTimeToken();
      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetTokenHash: tokenHash,
          resetTokenExp: new Date(Date.now() + PASSWORD_RESET_TOKEN_TTL_MS),
        },
      });
      await sendTemplateEmail({
        templateKey: 'password_reset',
        toEmail: user.email,
        variables: {
          // Frontend contract: /login?resetToken=<token>, POST /api/auth/reset-password
          resetUrl: `${env.frontendUrl.split(',')[0].trim()}/login?resetToken=${rawToken}`,
        },
      });
    }
    res.json({
      message: 'If an account exists for that email, a password reset link has been sent.',
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/reset-password', async (req, res, next) => {
  try {
    const schema = z.object({
      token: z.string().min(16).max(256),
      newPassword: passwordSchema,
    });
    const { token, newPassword } = schema.parse(req.body);
    const user = await prisma.user.findFirst({
      where: { resetTokenHash: hashOneTimeToken(token) },
    });
    if (
      !user ||
      !user.isActive ||
      !isOneTimeTokenUsable({
        rawToken: token,
        storedHash: user.resetTokenHash,
        expiresAt: user.resetTokenExp,
        now: new Date(),
      })
    ) {
      throw new HttpError(400, 'Reset token is invalid or expired.');
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        resetTokenHash: null,
        resetTokenExp: null,
        // Invalidate every previously issued session for this account.
        tokenVersion: { increment: 1 },
      },
    });

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'PASSWORD_RESET',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
    });

    res.json({ message: 'Password updated successfully. You may now sign in.' });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      currentPassword: z.string().min(1).max(72),
      newPassword: passwordSchema,
    });
    const { currentPassword, newPassword } = schema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw new HttpError(404, 'User not found.');
    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) throw new HttpError(400, 'Current password is incorrect.');

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await bcrypt.hash(newPassword, 12),
        tokenVersion: { increment: 1 },
      },
    });
    // Re-issue this session; all other sessions are now invalid.
    setAuthCookie(res, signAuthToken(updated.id, updated.role, updated.tokenVersion));

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
    });

    res.json({ message: 'Password changed successfully.' });
  } catch (err) {
    next(err);
  }
});
