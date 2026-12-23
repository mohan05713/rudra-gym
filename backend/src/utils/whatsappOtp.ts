import crypto from 'node:crypto';
import { env } from '../config/env.js';

/**
 * Pure WhatsApp OTP policy helpers (no DB access — unit-tested).
 *
 * Policy: 6-digit crypto-random code, 10-minute expiry, max 5 verify
 * attempts per issued code, 60-second resend cooldown, max 5 sends per
 * rolling hour per account. Only an HMAC of the code is stored, bound
 * to the user id and normalised phone so a hash lifted from one account
 * cannot be replayed against another.
 */

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_HOURLY_SEND_CAP = 5;
export const OTP_WINDOW_MS = 60 * 60 * 1000;

export function generateOtpCode(): string {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
}

function otpSecret(secretOverride?: string): string {
  return secretOverride ?? (env.whatsappOtpSecret || env.jwtSecret);
}

export function hashOtp(params: {
  userId: string;
  /** E.164 digits from normalizePhoneToE164. */
  phoneE164: string;
  code: string;
  secretOverride?: string;
}): string {
  return crypto
    .createHmac('sha256', otpSecret(params.secretOverride))
    .update(`whatsapp-otp:${params.userId}:${params.phoneE164}:${params.code}`)
    .digest('hex');
}

/** Timing-safe comparison of a submitted code against the stored hash. */
export function otpHashMatches(params: {
  userId: string;
  phoneE164: string;
  code: string;
  storedHash: string | null | undefined;
  secretOverride?: string;
}): boolean {
  if (!params.storedHash) return false;
  const candidate = Buffer.from(hashOtp(params), 'utf8');
  const stored = Buffer.from(params.storedHash, 'utf8');
  if (candidate.length !== stored.length) return false;
  return crypto.timingSafeEqual(candidate, stored);
}

export interface OtpSendDecision {
  allowed: boolean;
  reason?: 'cooldown' | 'hourly_cap';
  retryAfterSeconds?: number;
  /** Window state to persist when allowed. */
  nextWindowStartAt: Date;
  nextSendCount: number;
}

export function evaluateOtpSend(params: {
  now: Date;
  lastSentAt: Date | null;
  windowStartAt: Date | null;
  sendCount: number;
}): OtpSendDecision {
  const { now } = params;
  const windowExpired =
    !params.windowStartAt || now.getTime() - params.windowStartAt.getTime() >= OTP_WINDOW_MS;
  const windowStartAt = windowExpired ? now : params.windowStartAt!;
  const sendCount = windowExpired ? 0 : params.sendCount;

  if (params.lastSentAt) {
    const sinceLast = now.getTime() - params.lastSentAt.getTime();
    if (sinceLast < OTP_RESEND_COOLDOWN_MS) {
      return {
        allowed: false,
        reason: 'cooldown',
        retryAfterSeconds: Math.ceil((OTP_RESEND_COOLDOWN_MS - sinceLast) / 1000),
        nextWindowStartAt: windowStartAt,
        nextSendCount: sendCount,
      };
    }
  }

  if (sendCount >= OTP_HOURLY_SEND_CAP) {
    return {
      allowed: false,
      reason: 'hourly_cap',
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((windowStartAt.getTime() + OTP_WINDOW_MS - now.getTime()) / 1000),
      ),
      nextWindowStartAt: windowStartAt,
      nextSendCount: sendCount,
    };
  }

  return {
    allowed: true,
    nextWindowStartAt: windowStartAt,
    nextSendCount: sendCount + 1,
  };
}

export type OtpVerifyReason = 'ok' | 'no_otp' | 'expired' | 'locked' | 'mismatch';

export interface OtpVerifyDecision {
  ok: boolean;
  reason: OtpVerifyReason;
  /** Attempts left after this one (for mismatch/locked decisions). */
  attemptsRemaining: number;
}

export function evaluateOtpVerify(params: {
  now: Date;
  storedHash: string | null;
  expiresAt: Date | null;
  attempts: number;
  hashMatches: boolean;
}): OtpVerifyDecision {
  if (!params.storedHash || !params.expiresAt) {
    return { ok: false, reason: 'no_otp', attemptsRemaining: 0 };
  }
  if (params.expiresAt.getTime() <= params.now.getTime()) {
    return { ok: false, reason: 'expired', attemptsRemaining: 0 };
  }
  if (params.attempts >= OTP_MAX_ATTEMPTS) {
    return { ok: false, reason: 'locked', attemptsRemaining: 0 };
  }
  if (!params.hashMatches) {
    return {
      ok: false,
      reason: 'mismatch',
      attemptsRemaining: Math.max(0, OTP_MAX_ATTEMPTS - params.attempts - 1),
    };
  }
  return { ok: true, reason: 'ok', attemptsRemaining: OTP_MAX_ATTEMPTS - params.attempts };
}
