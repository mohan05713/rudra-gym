import crypto from 'node:crypto';

/** Raw one-time token (sent to the user) + its SHA-256 hash (stored in DB). */
export function createOneTimeToken(bytes = 32): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(bytes).toString('hex');
  return { rawToken, tokenHash: hashOneTimeToken(rawToken) };
}

export function hashOneTimeToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Single decision point for one-time token usability (email verification
 * and password reset): the presented token must hash to the stored hash
 * (timing-safe compare) and must not be expired. Routes clear the stored
 * hash on success, so a used token can never be replayed — the stored
 * hash is then null and this returns false.
 */
export function isOneTimeTokenUsable(params: {
  rawToken: string;
  storedHash: string | null;
  expiresAt: Date | null;
  now: Date;
}): boolean {
  if (!params.storedHash || !params.expiresAt) return false;
  if (params.expiresAt.getTime() <= params.now.getTime()) return false;
  const presented = Buffer.from(hashOneTimeToken(params.rawToken), 'hex');
  const stored = Buffer.from(params.storedHash, 'hex');
  if (presented.length !== stored.length) return false;
  return crypto.timingSafeEqual(presented, stored);
}
