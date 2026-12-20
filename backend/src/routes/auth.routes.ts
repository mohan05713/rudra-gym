import crypto from 'node:crypto';
import { Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { AUTH_COOKIE_NAME, requireAuth, signAuthToken } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { sendTemplateEmail } from '../services/ses.js';
import { logAudit } from '../utils/audit.js';

export const authRouter = Router();

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(150),
  phone: z.string().trim().min(8).max(15),
  dateOfBirth: z.string().refine((val) => !Number.isNaN(Date.parse(val)), 'Valid date required'),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(3).max(150),
  password: z.string().min(1).max(128),
});

function setAuthCookie(res: import('express').Response, token: string) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

function safeUser(user: {
  id: string;
  role: Role;
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth: Date | null;
  address: string | null;
  profileImageUrl: string | null;
  isActive: boolean;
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
    createdAt: user.createdAt,
  };
}

// Public registration MUST ALWAYS assign Role.MEMBER (ignores any client-supplied role)
authRouter.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const email = data.email.toLowerCase();
    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { phone: data.phone }] },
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

    const token = signAuthToken(user.id, user.role);
    setAuthCookie(res, token);

    await sendTemplateEmail({
      templateKey: 'welcome',
      toEmail: user.email,
      variables: { fullName: user.fullName },
    });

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

    res.status(201).json({ user: safeUser(user), token });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const idLower = data.identifier.toLowerCase();
    const user = await prisma.user.findFirst({
      where: { OR: [{ email: idLower }, { phone: data.identifier }] },
    });
    if (!user || !user.isActive) {
      throw new HttpError(401, 'Invalid credentials or account deactivated.');
    }

    const valid = await bcrypt.compare(data.password, user.passwordHash);
    if (!valid) {
      throw new HttpError(401, 'Invalid credentials or account deactivated.');
    }

    const token = signAuthToken(user.id, user.role);
    setAuthCookie(res, token);

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
    });

    res.json({ user: safeUser(user), token });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (_req, res) => {
  res.clearCookie(AUTH_COOKIE_NAME, { path: '/' });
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

authRouter.post('/forgot-password', async (req, res, next) => {
  try {
    const { email } = z.object({ email: z.string().trim().email() }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (user && user.isActive) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetTokenHash: tokenHash,
          resetTokenExp: new Date(Date.now() + 30 * 60 * 1000),
        },
      });
      await sendTemplateEmail({
        templateKey: 'password_reset',
        toEmail: user.email,
        variables: {
          resetUrl: `${env.frontendUrl}/login?resetToken=${rawToken}`,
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
      token: z.string().min(10),
      newPassword: z.string().min(8).max(128),
    });
    const { token, newPassword } = schema.parse(req.body);
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const user = await prisma.user.findFirst({
      where: {
        resetTokenHash: tokenHash,
        resetTokenExp: { gt: new Date() },
      },
    });
    if (!user) throw new HttpError(400, 'Reset token is invalid or expired.');

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, resetTokenHash: null, resetTokenExp: null },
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
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8).max(128),
    });
    const { currentPassword, newPassword } = schema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw new HttpError(404, 'User not found.');
    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) throw new HttpError(400, 'Current password is incorrect.');

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(newPassword, 12) },
    });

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
