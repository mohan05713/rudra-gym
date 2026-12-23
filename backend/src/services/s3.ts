import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { env } from '../config/env.js';
import { HttpError } from '../middleware/errorHandler.js';
import { detectFileType } from '../utils/fileType.js';

const ALLOWED_MIME_MAP: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

export function isS3Configured(): boolean {
  return Boolean(
    env.awsS3Bucket &&
      env.awsAccessKeyId &&
      env.awsSecretAccessKey &&
      !env.awsAccessKeyId.startsWith('YOUR_'),
  );
}

function getS3Client() {
  return new S3Client({
    region: env.awsRegion,
    credentials: {
      accessKeyId: env.awsAccessKeyId,
      secretAccessKey: env.awsSecretAccessKey,
    },
  });
}

export async function uploadMediaBuffer(params: {
  buffer: Buffer;
  mimeType: string;
  folder: 'profiles' | 'achievements' | 'certificates' | 'website' | 'trainers';
}): Promise<{ url: string; key: string; storage: 'S3' | 'LOCAL' }> {
  // Trust magic bytes, not the client-supplied multipart Content-Type:
  // a renamed HTML/SVG/script must not be stored/served as an "image".
  const detected = detectFileType(params.buffer);
  if (!detected || detected !== params.mimeType) {
    throw new HttpError(400, 'Unsupported file type. Allowed: JPEG, PNG, WebP, PDF.');
  }
  const ext = ALLOWED_MIME_MAP[detected];
  const key = `${params.folder}/${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${ext}`;

  if (isS3Configured()) {
    const s3 = getS3Client();
    await s3.send(
      new PutObjectCommand({
        Bucket: env.awsS3Bucket,
        Key: key,
        Body: params.buffer,
        ContentType: detected,
      }),
    );
    const base =
      env.awsS3PublicBaseUrl || `https://${env.awsS3Bucket}.s3.${env.awsRegion}.amazonaws.com`;
    return { url: `${base.replace(/\/$/, '')}/${key}`, key, storage: 'S3' };
  }

  // Safe local fallback for Windows development before AWS S3 keys are configured
  const localDir = path.resolve(process.cwd(), 'uploads', params.folder);
  await fs.mkdir(localDir, { recursive: true });
  const fileName = path.basename(key);
  await fs.writeFile(path.join(localDir, fileName), params.buffer);
  return {
    url: `${env.backendUrl}/uploads/${params.folder}/${fileName}`,
    key,
    storage: 'LOCAL',
  };
}
