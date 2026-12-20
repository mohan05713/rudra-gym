import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';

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

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(20),
  email: z.string().trim().email().optional().or(z.literal('')),
  message: z.string().trim().min(5).max(1500),
});

publicRouter.post('/contact', async (req, res, next) => {
  try {
    const data = contactSchema.parse(req.body);
    const inquiry = await prisma.contactInquiry.create({
      data: {
        name: data.name,
        phone: data.phone,
        email: data.email || null,
        message: data.message,
      },
    });
    res.status(201).json({ id: inquiry.id, message: 'Inquiry submitted successfully.' });
  } catch (err) {
    next(err);
  }
});
