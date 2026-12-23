import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';

export class HttpError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed.',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }

  const multerErr = err as { name?: string; code?: string };
  if (multerErr?.name === 'MulterError') {
    res.status(400).json({
      error: multerErr.code === 'LIMIT_FILE_SIZE' ? 'Uploaded file is too large.' : 'Invalid file upload.',
    });
    return;
  }
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'Request body must be valid JSON.' });
    return;
  }

  const maybePrisma = err as { code?: string; meta?: { target?: string[] } };
  if (maybePrisma?.code === 'P2002') {
    const fields = maybePrisma.meta?.target?.join(', ') ?? 'field';
    res.status(409).json({ error: `A record with this ${fields} already exists.` });
    return;
  }
  if (maybePrisma?.code === 'P2003') {
    res.status(400).json({ error: 'A referenced record does not exist.' });
    return;
  }
  if (maybePrisma?.code === 'P2025') {
    res.status(404).json({ error: 'Requested record was not found.' });
    return;
  }

  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'An unexpected server error occurred.',
    ...(env.isProd ? {} : { debug: err instanceof Error ? err.message : String(err) }),
  });
}
