import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../middleware/errorHandler.js';
import { normalizedPhoneSchema } from '../utils/phone.js';

export const publicRouter = Router();

publicRouter.get('/site-config', async (_req, res, next) => {
  try {
    const published = await prisma.websiteConfig.findUnique({ where: { id: 'published' } });
    const plans = await prisma.membershipPlan.findMany({
      where: { active: true },
      orderBy: { displayOrder: 'asc' },
    });
    const trainers = await prisma.trainerProfile.findMany({
      where: { active: true },
      orderBy: { displayOrder: 'asc' },
    });
    const achievements = await prisma.coachAchievement.findMany({
      where: { published: true },
      orderBy: { displayOrder: 'asc' },
    });
    const reviews = await prisma.review.findMany({
      where: { approved: true },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: { user: { select: { fullName: true } } },
    });

    res.json({
      config: published?.configJson ?? null,
      publishedAt: published?.publishedAt ?? null,
      plans,
      trainers,
      achievements,
      reviews: reviews.map((r) => ({
        id: r.id,
        memberName: r.user.fullName,
        rating: r.rating,
        comment: r.comment,
        verifiedMember: true,
        approved: r.approved,
        createdAt: r.createdAt.toISOString().slice(0, 10),
      })),
    });
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/plans', async (_req, res, next) => {
  try {
    const plans = await prisma.membershipPlan.findMany({
      where: { active: true },
      orderBy: { displayOrder: 'asc' },
    });
    res.json({ plans });
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/trainers', async (_req, res, next) => {
  try {
    const trainers = await prisma.trainerProfile.findMany({
      where: { active: true },
      orderBy: { displayOrder: 'asc' },
    });
    res.json({ trainers });
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/achievements', async (_req, res, next) => {
  try {
    const achievements = await prisma.coachAchievement.findMany({
      where: { published: true },
      orderBy: { displayOrder: 'asc' },
    });
    res.json({ achievements });
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/reviews', async (_req, res, next) => {
  try {
    const reviews = await prisma.review.findMany({
      where: { approved: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { user: { select: { fullName: true } } },
    });
    res.json({
      reviews: reviews.map((r) => ({
        id: r.id,
        memberName: r.user.fullName,
        rating: r.rating,
        comment: r.comment,
        verifiedMember: true,
        approved: r.approved,
        createdAt: r.createdAt.toISOString().slice(0, 10),
      })),
    });
  } catch (err) {
    next(err);
  }
});

const phoneField = normalizedPhoneSchema;
const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: phoneField,
  email: z.string().trim().email().max(150).optional().or(z.literal('')),
  message: z.string().trim().min(5).max(1500),
  // Honeypot: real users never fill this hidden field; bots do.
  website: z.string().max(200).optional(),
});

publicRouter.post('/contact', async (req, res, next) => {
  try {
    const data = contactSchema.parse(req.body);
    if (data.website) {
      // Silently accept-and-drop bot submissions.
      res.status(201).json({ id: 'ok', message: 'Inquiry submitted successfully.' });
      return;
    }
    const inquiry = await prisma.contactInquiry.create({
      data: {
        name: data.name,
        phone: data.phone,
        email: data.email || null,
        message: data.message,
        type: 'CONTACT',
      },
    });
    res.status(201).json({ id: inquiry.id, message: 'Inquiry submitted successfully.' });
  } catch (err) {
    next(err);
  }
});

// Weekly class timetable (public).
publicRouter.get('/schedule', async (_req, res, next) => {
  try {
    const schedule = await prisma.classSchedule.findMany({
      where: { active: true },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }, { displayOrder: 'asc' }],
    });
    res.json({ schedule });
  } catch (err) {
    next(err);
  }
});

const trialBookingSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: phoneField,
  email: z.string().trim().email().max(150).optional().or(z.literal('')),
  preferredDate: z
    .string()
    .refine((v) => {
      const t = Date.parse(v);
      return !Number.isNaN(t) && t >= Date.now() - 864e5 && t < Date.now() + 90 * 864e5;
    }, 'Pick a date within the next 90 days')
    .optional()
    .nullable(),
  message: z.string().trim().max(1000).optional().default(''),
  website: z.string().max(200).optional(),
});

// Free-trial booking: stored as a FREE_TRIAL inquiry for staff follow-up.
publicRouter.post('/trial-booking', async (req, res, next) => {
  try {
    const data = trialBookingSchema.parse(req.body);
    if (data.website) {
      res.status(201).json({ id: 'ok', message: 'Free trial request received.' });
      return;
    }
    const inquiry = await prisma.contactInquiry.create({
      data: {
        name: data.name,
        phone: data.phone,
        email: data.email || null,
        message: data.message || 'Free trial session requested.',
        type: 'FREE_TRIAL',
        preferredDate: data.preferredDate ? new Date(data.preferredDate) : null,
      },
    });
    res.status(201).json({ id: inquiry.id, message: 'Free trial request received. We will call you to confirm.' });
  } catch (err) {
    next(err);
  }
});
