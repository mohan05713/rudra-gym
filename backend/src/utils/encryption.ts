import crypto from 'node:crypto';
import { env } from '../config/env.js';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;

function getKeyBuffer(overrideKeyHex?: string): Buffer {
  const keyHex = overrideKeyHex ?? env.medicalEncryptionKey;
  if (!/^[0-9a-fA-F]{64}$/.test(keyHex)) {
    throw new Error('MEDICAL_ENCRYPTION_KEY must be a 64-character hex string (32 bytes).');
  }
  return Buffer.from(keyHex, 'hex');
}

export function encryptSensitiveText(
  plainText: string | null | undefined,
  overrideKeyHex?: string,
): string | null {
  if (plainText === null || plainText === undefined) return null;
  const trimmed = plainText.trim();
  if (!trimmed) return null;

  const key = getKeyBuffer(overrideKeyHex);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(trimmed, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Format: v1:<ivHex>:<tagHex>:<cipherHex>
  return `v1:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSensitiveText(
  payload: string | null | undefined,
  overrideKeyHex?: string,
): string | null {
  if (!payload) return null;
  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('Invalid encrypted payload format.');
  }
  const [, ivHex, tagHex, dataHex] = parts;
  const key = getKeyBuffer(overrideKeyHex);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}
