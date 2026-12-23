import { BadgeCheck, Mail, MessageCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import { apiRequest } from '../../services/api';
import type { AuthUser } from '../../types/auth';
import { isEmailVerified, isPhoneVerified } from '../../types/auth';

const DEFAULT_COOLDOWN_SECONDS = 60;

/** Counts down from `seconds` whenever it is (re)set to a positive value. */
function useCooldown() {
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => setRemaining((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [remaining]);
  return [remaining, setRemaining] as const;
}

function VerifiedBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">
      <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}

interface VerificationPanelProps {
  user: AuthUser;
  /** Called after a verification succeeds so the session user can refresh. */
  onVerified?: () => void | Promise<void>;
}

/**
 * Email + WhatsApp phone verification status and actions.
 * - Email: resend the verification link (POST /auth/resend-verification).
 * - WhatsApp: send a 6-digit OTP to the member's own phone
 *   (POST /auth/whatsapp/send-otp) and verify it
 *   (POST /auth/whatsapp/verify-otp { code }).
 * When both are verified this collapses to a compact badge row.
 */
export function VerificationPanel({ user, onVerified }: VerificationPanelProps) {
  const emailVerified = isEmailVerified(user);
  const phoneVerified = isPhoneVerified(user);

  const [emailCooldown, setEmailCooldown] = useCooldown();
  const [resendingEmail, setResendingEmail] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<string | null>(null);

  const [otpCooldown, setOtpCooldown] = useCooldown();
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [code, setCode] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpFeedback, setOtpFeedback] = useState<string | null>(null);
  const codeInputRef = useRef<HTMLInputElement>(null);

  if (emailVerified && phoneVerified) {
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
        <span className="text-sm font-semibold text-white">Account verified</span>
        <VerifiedBadge label="Email verified" />
        <VerifiedBadge label="WhatsApp verified" />
      </div>
    );
  }

  const handleResendEmail = async () => {
    if (resendingEmail || emailCooldown > 0) return;
    setResendingEmail(true);
    setEmailFeedback(null);
    try {
      const res = await apiRequest<{ message: string; cooldownSeconds?: number }>(
        '/auth/resend-verification',
        { method: 'POST' },
      );
      const message = res.message || 'Verification link sent. Please check your inbox.';
      setEmailFeedback(message);
      toast.success(message);
      setEmailCooldown(
        typeof res.cooldownSeconds === 'number' && res.cooldownSeconds > 0
          ? res.cooldownSeconds
          : DEFAULT_COOLDOWN_SECONDS,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not resend the verification email.';
      setEmailFeedback(message);
      toast.error(message);
    } finally {
      setResendingEmail(false);
    }
  };

  const handleSendOtp = async () => {
    if (sendingOtp || otpCooldown > 0) return;
    setSendingOtp(true);
    setOtpError(null);
    setOtpFeedback(null);
    try {
      const res = await apiRequest<{ message: string; cooldownSeconds?: number }>(
        '/auth/whatsapp/send-otp',
        { method: 'POST' },
      );
      setOtpSent(true);
      setOtpFeedback(res.message || `OTP sent on WhatsApp to ${user.phone}.`);
      setOtpCooldown(
        typeof res.cooldownSeconds === 'number' && res.cooldownSeconds > 0
          ? res.cooldownSeconds
          : DEFAULT_COOLDOWN_SECONDS,
      );
      window.setTimeout(() => codeInputRef.current?.focus(), 50);
    } catch (err) {
      setOtpError(
        err instanceof Error ? err.message : 'Could not send the WhatsApp OTP. Please try again.',
      );
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (verifyingOtp) return;
    if (!/^\d{6}$/.test(code)) {
      setOtpError('Enter the 6-digit code sent to your WhatsApp.');
      return;
    }
    setVerifyingOtp(true);
    setOtpError(null);
    try {
      const res = await apiRequest<{ message: string; phoneVerifiedAt?: string | null }>(
        '/auth/whatsapp/verify-otp',
        { method: 'POST', body: JSON.stringify({ code }) },
      );
      toast.success(res.message || 'Phone number verified on WhatsApp.');
      setCode('');
      setOtpSent(false);
      setOtpFeedback(null);
      await onVerified?.();
    } catch (err) {
      setOtpError(
        err instanceof Error ? err.message : 'That code did not match. Please check and try again.',
      );
    } finally {
      setVerifyingOtp(false);
    }
  };

  return (
    <div
      className="space-y-4 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5"
      role="region"
      aria-label="Account verification"
    >
      <h2 className="font-display text-xl font-bold tracking-wide text-amber-100 uppercase">
        Verify your account
      </h2>

      {/* Email verification */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <Mail className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-semibold break-all text-white">{user.email}</p>
            <p className="text-xs text-amber-100/80">
              {emailVerified
                ? 'Your email address is verified.'
                : 'Please verify your email using the link we sent you. Check spam/promotions if you cannot find it.'}
            </p>
            {emailFeedback && (
              <p className="mt-1 text-xs text-amber-100" role="status">
                {emailFeedback}
              </p>
            )}
          </div>
        </div>
        {emailVerified ? (
          <VerifiedBadge label="Email verified" />
        ) : (
          <button
            type="button"
            onClick={handleResendEmail}
            disabled={resendingEmail || emailCooldown > 0}
            className="btn-press min-h-11 shrink-0 cursor-pointer rounded-xl border border-amber-400/50 px-4 py-2 text-sm font-bold text-amber-100 hover:bg-amber-500/15 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {resendingEmail
              ? 'Sending…'
              : emailCooldown > 0
                ? `Resend in ${emailCooldown}s`
                : 'Resend verification email'}
          </button>
        )}
      </div>

      <div className="border-t border-amber-500/25" />

      {/* WhatsApp phone verification */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" aria-hidden="true" />
          <div className="min-w-0">
            <p className="tabular-nums text-sm font-semibold text-white">{user.phone}</p>
            <p className="text-xs text-amber-100/80">
              {phoneVerified
                ? 'Your phone number is verified on WhatsApp.'
                : 'Verify this number on WhatsApp so we can send membership updates and reminders.'}
            </p>
          </div>
        </div>
        {phoneVerified ? (
          <VerifiedBadge label="WhatsApp verified" />
        ) : (
          <button
            type="button"
            onClick={handleSendOtp}
            disabled={sendingOtp || otpCooldown > 0}
            className="btn-press min-h-11 shrink-0 cursor-pointer rounded-xl bg-[#25D366] px-4 py-2 text-sm font-bold text-slate-950 hover:bg-[#20bd5a] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {sendingOtp
              ? 'Sending OTP…'
              : otpCooldown > 0
                ? `Resend OTP in ${otpCooldown}s`
                : otpSent
                  ? 'Resend WhatsApp OTP'
                  : 'Send WhatsApp OTP'}
          </button>
        )}
      </div>

      {!phoneVerified && otpSent && (
        <form onSubmit={handleVerifyOtp} noValidate className="space-y-2">
          <label htmlFor="whatsapp-otp-code" className="block text-sm font-medium text-white">
            Enter the 6-digit WhatsApp code
          </label>
          <div className="flex flex-wrap gap-2.5">
            <input
              ref={codeInputRef}
              id="whatsapp-otp-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              aria-invalid={otpError ? true : undefined}
              className="tabular-nums min-h-11 w-40 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-center text-lg font-bold tracking-[0.3em] text-white placeholder:text-[var(--color-muted)]"
            />
            <button
              type="submit"
              disabled={verifyingOtp || code.length !== 6}
              className="btn-press min-h-11 cursor-pointer rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {verifyingOtp ? 'Verifying…' : 'Verify code'}
            </button>
          </div>
        </form>
      )}

      {otpFeedback && !phoneVerified && (
        <p className="text-xs text-emerald-200" role="status">
          {otpFeedback}
        </p>
      )}
      {otpError && (
        <p className="text-xs font-medium text-red-300" role="alert">
          {otpError}
        </p>
      )}
    </div>
  );
}
