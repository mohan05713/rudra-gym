import { z } from 'zod';

/**
 * Phone normalisation (QA M-1). One canonical stored form — E.164 with
 * leading '+' (e.g. +919384722040) — so 9384722040, 09384722040,
 * 919384722040 and +91 93847 22040 are the same account, not four.
 * Login additionally matches legacy stored formats (rows created before
 * normalisation) via phoneLookupVariants.
 */

/**
 * Normalise to E.164 digits (no leading '+', as the WhatsApp Cloud API
 * expects in `to`). Indian numbers: bare 10-digit mobiles, 0-prefixed,
 * and 91-prefixed forms all map to 91XXXXXXXXXX. An explicitly
 * '+'-prefixed non-Indian number passes through if plausibly E.164.
 * Returns null for anything else.
 */
export function normalizePhoneToE164(input: string | null | undefined): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return null;

  const indianMobile = (d: string) => /^[6-9]\d{9}$/.test(d);

  if (digits.length === 10 && indianMobile(digits)) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0') && indianMobile(digits.slice(1))) {
    return `91${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith('91') && indianMobile(digits.slice(2))) {
    return digits;
  }
  if (hasPlus && digits.length >= 8 && digits.length <= 15 && !digits.startsWith('0')) {
    // A +91 number with an invalid mobile part is a typo, not a foreign
    // number — reject rather than sending to a wrong recipient.
    if (digits.startsWith('91') && digits.length === 12) return null;
    return digits;
  }
  return null;
}

/** Canonical stored form: +E.164, or null if invalid. */
export function normalizePhoneForStorage(input: string | null | undefined): string | null {
  const e164 = normalizePhoneToE164(input);
  return e164 ? `+${e164}` : null;
}

/**
 * All stored forms a login identifier might match: canonical +E.164
 * plus legacy variants (bare 10-digit, 0-prefixed, 91-prefixed) for
 * rows created before normalisation. Empty for non-phone identifiers.
 */
export function phoneLookupVariants(input: string): string[] {
  const e164 = normalizePhoneToE164(input);
  if (!e164) return [];
  const variants = new Set<string>([`+${e164}`, e164]);
  if (e164.startsWith('91') && e164.length === 12) {
    variants.add(e164.slice(2));
    variants.add(`0${e164.slice(2)}`);
  }
  return [...variants];
}

/** Masked form safe for logs: country code + last 4 digits only. */
export function maskPhone(e164Digits: string): string {
  if (e164Digits.length <= 6) return `***${e164Digits.slice(-2)}`;
  const last4 = e164Digits.slice(-4);
  const head = e164Digits.slice(0, Math.min(2, e164Digits.length - 4));
  return `${head}${'*'.repeat(Math.max(3, e164Digits.length - head.length - 4))}${last4}`;
}

/**
 * Zod field: accepts spaces/dashes/parentheses and any Indian format,
 * outputs canonical +E.164 for storage.
 */
export const normalizedPhoneSchema = z
  .string()
  .trim()
  .min(8)
  .max(20)
  .transform((val, ctx) => {
    const normalized = normalizePhoneForStorage(val);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Enter a valid phone number (10-digit mobile, optionally with +91)',
      });
      return z.NEVER;
    }
    return normalized;
  });
