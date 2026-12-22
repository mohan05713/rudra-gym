import { ExpenseCategory, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { generateReceiptNumber } from '../services/razorpay.js';
import { uploadMediaBuffer } from '../services/s3.js';
import { runExpiryReminderJob } from '../services/scheduler.js';
import { sendTemplateEmail } from '../services/ses.js';
import { logAudit, logMedicalAccess } from '../utils/audit.js';
import { decryptSensitiveText } from '../utils/encryption.js';
import {
  buildQuarterlySummaries,
  calculateMonthlyFinancials,
  isValidMonthKey,
  listMonthsInYear,
  rollupPeriodSummaries,
  toMonthKey,
} from '../utils/finance.js';

export const adminRouter = Router();
adminRouter.use(requireAuth);

const staffRoles: Role[] = [Role.SUPER_ADMIN, Role.MANAGER, Role.TRAINER];
const managerAndAbove: Role[] = [Role.SUPER_ADMIN, Role.MANAGER];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

// ---------------------------------------------------------------------------
// Overview Dashboard
// ---------------------------------------------------------------------------
adminRouter.get('/overview', requireRoles(...staffRoles), async (_req, res, next) => {
  try {
    const now = new Date();
    const currentMonthKey = toMonthKey(now);
    const todayKey = now.toISOString().slice(0, 10);

    const [
      totalMembers,
      activeMemberships,
      todayAttendance,
      pendingReviews,
      verifiedPayments,
      expenses,
      rentSettings,
      newInquiries,
    ] = await Promise.all([
      prisma.user.count({ where: { role: Role.MEMBER } }),
      prisma.membershipSubscription.count({ where: { status: 'ACTIVE', expiryDate: { gte: now } } }),
      prisma.attendance.count({ where: { dateKey: todayKey } }),
      prisma.review.count({ where: { approved: false } }),
      prisma.payment.findMany({
        where: { status: 'VERIFIED' },
        select: { amountInr: true, paidAt: true, createdAt: true },
      }),
      prisma.expense.findMany({ select: { category: true, amountInr: true, monthKey: true } }),
      prisma.monthlyRentSetting.findMany({ orderBy: { effectiveFrom: 'asc' } }),
      prisma.contactInquiry.count({ where: { status: 'NEW' } }),
    ]);

    const currentMonthRevenue = verifiedPayments
      .filter((p) => toMonthKey(p.paidAt ?? p.createdAt) === currentMonthKey)
      .reduce((acc, p) => acc + p.amountInr, 0);

    const currentMonthFinance = calculateMonthlyFinancials(
      currentMonthKey,
      currentMonthRevenue,
      expenses,
      rentSettings,
    );

    res.json({
      totalMembers,
      activeMemberships,
      todayAttendance,
      pendingReviews,
      newInquiries,
      currentMonth: currentMonthFinance,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Members & Users Management (Full Super Admin CRUD)
// ---------------------------------------------------------------------------
adminRouter.get('/members', requireRoles(...staffRoles), async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const includeAll = req.query.scope === 'all' && req.user!.role === Role.SUPER_ADMIN;
    const members = await prisma.user.findMany({
      where: {
        ...(includeAll ? {} : { role: Role.MEMBER }),
        ...(search
          ? {
              OR: [
                { fullName: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { phone: { contains: search } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        role: true,
        fullName: true,
        email: true,
        phone: true,
        dateOfBirth: true,
        address: true,
        isActive: true,
        profileImageUrl: true,
        createdAt: true,
        subscriptions: {
          orderBy: { expiryDate: 'desc' },
          take: 1,
          include: { plan: { select: { label: true, durationMonths: true } } },
        },
        bodyMetrics: {
          orderBy: { recordedAt: 'desc' },
          take: 1,
          select: { weightKg: true, heightCm: true, bmi: true, bmiCategory: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ members });
  } catch (err) {
    next(err);
  }
});

const adminCreateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(150),
  phone: z.string().trim().min(8).max(15),
  role: z.nativeEnum(Role).default(Role.MEMBER),
  dateOfBirth: z.string().optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  isActive: z.boolean().optional().default(true),
  password: z.string().min(8).max(128),
});

adminRouter.post('/members', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    const data = adminCreateUserSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(data.password, 12);
    const created = await prisma.user.create({
      data: {
        fullName: data.fullName,
        email: data.email.toLowerCase(),
        phone: data.phone,
        role: data.role,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
        address: data.address ?? null,
        isActive: data.isActive,
        passwordHash,
      },
      select: {
        id: true,
        role: true,
        fullName: true,
        email: true,
        phone: true,
        dateOfBirth: true,
        address: true,
        isActive: true,
        profileImageUrl: true,
        createdAt: true,
      },
    });
    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'USER_CREATED_BY_ADMIN',
      entityType: 'User',
      entityId: created.id,
      metadata: { role: created.role, email: created.email },
      ipAddress: req.ip,
    });
    res.status(201).json({ member: created });
  } catch (err) {
    next(err);
  }
});

const adminUpdateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().max(150).optional(),
  phone: z.string().trim().min(8).max(15).optional(),
  role: z.nativeEnum(Role).optional(),
  dateOfBirth: z.string().optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  profileImageUrl: z.string().trim().max(500).optional().nullable(),
  isActive: z.boolean().optional(),
  newPassword: z.string().min(8).max(128).optional().or(z.literal('')),
});

adminRouter.put('/members/:id', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const data = adminUpdateUserSchema.parse(req.body);

    if (id === req.user!.id) {
      if (data.role && data.role !== Role.SUPER_ADMIN) {
        throw new HttpError(400, 'You cannot remove your own SUPER_ADMIN role.');
      }
      if (data.isActive === false) {
        throw new HttpError(400, 'You cannot deactivate your own account.');
      }
    }

    const updatePayload: Record<string, unknown> = {};
    if (data.fullName !== undefined) updatePayload.fullName = data.fullName;
    if (data.email !== undefined) updatePayload.email = data.email.toLowerCase();
    if (data.phone !== undefined) updatePayload.phone = data.phone;
    if (data.role !== undefined) updatePayload.role = data.role;
    if (data.address !== undefined) updatePayload.address = data.address ?? null;
    if (data.profileImageUrl !== undefined) updatePayload.profileImageUrl = data.profileImageUrl || null;
    if (data.isActive !== undefined) updatePayload.isActive = data.isActive;
    if (data.dateOfBirth !== undefined) {
      updatePayload.dateOfBirth = data.dateOfBirth ? new Date(data.dateOfBirth) : null;
    }
    if (data.newPassword && data.newPassword.length >= 8) {
      updatePayload.passwordHash = await bcrypt.hash(data.newPassword, 12);
    }

    const updated = await prisma.user.update({
      where: { id },
      data: updatePayload,
      select: {
        id: true,
        role: true,
        fullName: true,
        email: true,
        phone: true,
        dateOfBirth: true,
        address: true,
        isActive: true,
        profileImageUrl: true,
      },
    });

    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'USER_UPDATED_BY_ADMIN',
      entityType: 'User',
      entityId: updated.id,
      metadata: {
        role: updated.role,
        isActive: updated.isActive,
        passwordReset: Boolean(data.newPassword),
      },
      ipAddress: req.ip,
    });

    res.json({ member: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/members/:id', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    if (id === req.user!.id) {
      throw new HttpError(400, 'You cannot delete your own SUPER_ADMIN account.');
    }
    await prisma.user.delete({ where: { id } });
    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'USER_DELETED_BY_ADMIN',
      entityType: 'User',
      entityId: id,
      ipAddress: req.ip,
    });
    res.json({ message: 'User deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/members/:id/status', requireRoles(...managerAndAbove), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const { isActive } = z.object({ isActive: z.boolean() }).parse(req.body);
    if (id === req.user!.id && !isActive) {
      throw new HttpError(400, 'You cannot deactivate your own account.');
    }
    const updated = await prisma.user.update({
      where: { id },
      data: { isActive },
      select: { id: true, fullName: true, isActive: true },
    });
    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: isActive ? 'MEMBER_ACTIVATED' : 'MEMBER_DEACTIVATED',
      entityType: 'User',
      entityId: updated.id,
      ipAddress: req.ip,
    });
    res.json({ member: updated });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Membership Plans Management (SUPER ADMIN ONLY)
// ---------------------------------------------------------------------------
adminRouter.get('/plans', requireRoles(...managerAndAbove), async (_req, res, next) => {
  try {
    const plans = await prisma.membershipPlan.findMany({ orderBy: { displayOrder: 'asc' } });
    res.json({ plans });
  } catch (err) {
    next(err);
  }
});

const planSchema = z.object({
  slug: z.string().trim().min(2).max(50).optional(),
  durationMonths: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(6),
    z.literal(12),
  ]),
  label: z.string().trim().min(2).max(60),
  tagline: z.string().trim().min(2).max(160),
  priceInr: z.number().int().min(100).max(500000),
  popular: z.boolean().optional().default(false),
  features: z.array(z.string().trim().min(1)).min(1).max(12),
  active: z.boolean().optional().default(true),
  displayOrder: z.number().int().optional().default(0),
});

adminRouter.post('/plans', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    const data = planSchema.parse(req.body);
    const plan = await prisma.membershipPlan.create({
      data: {
        slug: data.slug ?? `plan-${data.durationMonths}m-${Date.now()}`,
        durationMonths: data.durationMonths,
        label: data.label,
        tagline: data.tagline,
        priceInr: data.priceInr,
        popular: data.popular,
        features: data.features,
        active: data.active,
        displayOrder: data.displayOrder,
      },
    });
    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'PLAN_CREATED',
      entityType: 'MembershipPlan',
      entityId: plan.id,
      metadata: { label: plan.label, priceInr: plan.priceInr },
      ipAddress: req.ip,
    });
    res.status(201).json({ plan });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/plans/:id', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    const data = planSchema.partial().parse(req.body);
    const plan = await prisma.membershipPlan.update({
      where: { id: String(req.params.id) },
      data,
    });
    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'PLAN_UPDATED',
      entityType: 'MembershipPlan',
      entityId: plan.id,
      metadata: { label: plan.label, priceInr: plan.priceInr, active: plan.active },
      ipAddress: req.ip,
    });
    res.json({ plan });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Payments Management
// ---------------------------------------------------------------------------
adminRouter.get('/payments', requireRoles(...managerAndAbove), async (_req, res, next) => {
  try {
    const payments = await prisma.payment.findMany({
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
        plan: { select: { label: true, durationMonths: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    res.json({ payments });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/payments/manual', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    const schema = z.object({
      userId: z.string().min(1),
      planId: z.string().min(1),
      paymentMethod: z.enum(['CASH', 'UPI', 'BANK_TRANSFER']).default('CASH'),
      notes: z.string().max(300).optional(),
    });
    const data = schema.parse(req.body);
    const plan = await prisma.membershipPlan.findUnique({ where: { id: data.planId } });
    if (!plan) throw new HttpError(404, 'Plan not found.');

    const now = new Date();
    const expiryDate = new Date(now);
    expiryDate.setMonth(expiryDate.getMonth() + plan.durationMonths);
    const receiptNumber = generateReceiptNumber();

    const result = await prisma.$transaction(async (tx) => {
      const subscription = await tx.membershipSubscription.create({
        data: {
          userId: data.userId,
          planId: plan.id,
          status: 'ACTIVE',
          startDate: now,
          expiryDate,
          source: 'MANUAL',
        },
      });
      const payment = await tx.payment.create({
        data: {
          userId: data.userId,
          planId: plan.id,
          subscriptionId: subscription.id,
          amountInr: plan.priceInr,
          currency: 'INR',
          status: 'VERIFIED',
          verifiedByServer: true,
          paymentMethod: data.paymentMethod,
          receiptNumber,
          paidAt: now,
          notes: data.notes,
        },
        include: { user: { select: { fullName: true } }, plan: true },
      });
      return { subscription, payment };
    });

    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'MANUAL_PAYMENT_VERIFIED',
      entityType: 'Payment',
      entityId: result.payment.id,
      metadata: { amountInr: plan.priceInr, receiptNumber },
      ipAddress: req.ip,
    });

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Attendance Management (Manual check-in — NO QR entry)
// ---------------------------------------------------------------------------
adminRouter.get('/attendance', requireRoles(...staffRoles), async (req, res, next) => {
  try {
    const dateKey =
      typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
        ? req.query.date
        : new Date().toISOString().slice(0, 10);

    const records = await prisma.attendance.findMany({
      where: { dateKey },
      include: {
        user: { select: { id: true, fullName: true, phone: true } },
        markedBy: { select: { fullName: true } },
      },
      orderBy: { checkInTime: 'desc' },
    });
    res.json({ dateKey, records });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/attendance', requireRoles(...staffRoles), async (req, res, next) => {
  try {
    const schema = z.object({
      userId: z.string().min(1),
      dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      notes: z.string().max(200).optional(),
    });
    const data = schema.parse(req.body);
    const dateKey = data.dateKey ?? new Date().toISOString().slice(0, 10);

    const record = await prisma.attendance.upsert({
      where: { userId_dateKey: { userId: data.userId, dateKey } },
      update: { notes: data.notes ?? null, markedById: req.user!.id },
      create: {
        userId: data.userId,
        dateKey,
        markedById: req.user!.id,
        notes: data.notes ?? null,
      },
      include: { user: { select: { id: true, fullName: true, phone: true } } },
    });
    res.status(201).json({ record });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Expenses & Recurring Monthly Gym Rent + Net Profit Reports
// ---------------------------------------------------------------------------
adminRouter.get('/expenses', requireRoles(...managerAndAbove), async (req, res, next) => {
  try {
    const monthKey = typeof req.query.month === 'string' && isValidMonthKey(req.query.month)
      ? req.query.month
      : undefined;

    const expenses = await prisma.expense.findMany({
      where: monthKey ? { monthKey } : undefined,
      include: { recordedBy: { select: { fullName: true } } },
      orderBy: { expenseDate: 'desc' },
    });
    res.json({ expenses });
  } catch (err) {
    next(err);
  }
});

const expenseSchema = z.object({
  category: z.nativeEnum(ExpenseCategory),
  title: z.string().trim().min(2).max(160),
  amountInr: z.number().int().min(1).max(10000000),
  expenseDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Valid date required'),
  notes: z.string().max(400).optional(),
});

adminRouter.post('/expenses', requireRoles(...managerAndAbove), async (req, res, next) => {
  try {
    const data = expenseSchema.parse(req.body);
    const dt = new Date(data.expenseDate);
    const monthKey = toMonthKey(dt);

    const expense = await prisma.expense.create({
      data: {
        category: data.category,
        title: data.title,
        amountInr: data.amountInr,
        expenseDate: dt,
        monthKey,
        notes: data.notes ?? null,
        recordedById: req.user!.id,
      },
    });

    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'EXPENSE_CREATED',
      entityType: 'Expense',
      entityId: expense.id,
      metadata: { category: expense.category, amountInr: expense.amountInr, monthKey },
      ipAddress: req.ip,
    });

    res.status(201).json({ expense });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/expenses/:id', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    await prisma.expense.delete({ where: { id } });
    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'EXPENSE_DELETED',
      entityType: 'Expense',
      entityId: id,
      ipAddress: req.ip,
    });
    res.json({ message: 'Expense deleted.' });
  } catch (err) {
    next(err);
  }
});

// Dedicated Monthly Gym Rent Settings (SUPER ADMIN ONLY)
adminRouter.get('/rent-settings', requireRoles(...managerAndAbove), async (_req, res, next) => {
  try {
    const settings = await prisma.monthlyRentSetting.findMany({
      orderBy: { effectiveFrom: 'desc' },
      include: { createdBy: { select: { fullName: true } } },
    });
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

const rentSettingSchema = z.object({
  amountInr: z.number().int().min(0).max(5000000),
  effectiveFrom: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM format'),
  notes: z.string().max(300).optional(),
});

adminRouter.post('/rent-settings', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    const data = rentSettingSchema.parse(req.body);
    const setting = await prisma.monthlyRentSetting.upsert({
      where: { effectiveFrom: data.effectiveFrom },
      update: {
        amountInr: data.amountInr,
        notes: data.notes ?? null,
        createdById: req.user!.id,
      },
      create: {
        amountInr: data.amountInr,
        effectiveFrom: data.effectiveFrom,
        notes: data.notes ?? null,
        createdById: req.user!.id,
      },
    });
    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'MONTHLY_RENT_UPDATED',
      entityType: 'MonthlyRentSetting',
      entityId: setting.id,
      metadata: { amountInr: setting.amountInr, effectiveFrom: setting.effectiveFrom },
      ipAddress: req.ip,
    });
    res.status(201).json({ setting });
  } catch (err) {
    next(err);
  }
});

// Monthly, Quarterly & Yearly Financial Report (with automatic recurring rent & no double-count)
adminRouter.get('/finance/report', requireRoles(...managerAndAbove), async (req, res, next) => {
  try {
    const yearParam = Number(req.query.year ?? new Date().getUTCFullYear());
    const year = Number.isInteger(yearParam) && yearParam >= 2020 && yearParam <= 2100
      ? yearParam
      : new Date().getUTCFullYear();

    const [verifiedPayments, expenses, rentSettings] = await Promise.all([
      prisma.payment.findMany({
        where: { status: 'VERIFIED' },
        select: { amountInr: true, paidAt: true, createdAt: true },
      }),
      prisma.expense.findMany({
        where: { monthKey: { startsWith: `${year}-` } },
        select: { category: true, amountInr: true, monthKey: true },
      }),
      prisma.monthlyRentSetting.findMany({ orderBy: { effectiveFrom: 'asc' } }),
    ]);

    const revenueByMonth = new Map<string, number>();
    for (const p of verifiedPayments) {
      const mk = toMonthKey(p.paidAt ?? p.createdAt);
      revenueByMonth.set(mk, (revenueByMonth.get(mk) ?? 0) + p.amountInr);
    }

    const monthly = listMonthsInYear(year).map((mk) =>
      calculateMonthlyFinancials(mk, revenueByMonth.get(mk) ?? 0, expenses, rentSettings),
    );
    const quarterly = buildQuarterlySummaries(year, monthly);
    const yearly = rollupPeriodSummaries(`FY ${year}`, monthly);

    res.json({
      year,
      formula: 'Net Profit = Total Verified Revenue - (Other Operating Expenses + Monthly Gym Rent)',
      monthly,
      quarterly,
      yearly,
      rentSettings,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Trainers Management (SUPER ADMIN ONLY for writes)
// ---------------------------------------------------------------------------
adminRouter.get('/trainers', requireRoles(...staffRoles), async (_req, res, next) => {
  try {
    const trainers = await prisma.trainerProfile.findMany({ orderBy: { displayOrder: 'asc' } });
    res.json({ trainers });
  } catch (err) {
    next(err);
  }
});

const trainerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  role: z.string().trim().min(2).max(80),
  specialty: z.string().trim().min(2).max(200),
  bio: z.string().trim().min(10).max(1000),
  imageUrl: z.string().trim().min(1),
  isHeadCoach: z.boolean().optional().default(false),
  active: z.boolean().optional().default(true),
  displayOrder: z.number().int().optional().default(0),
});

adminRouter.post('/trainers', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    const data = trainerSchema.parse(req.body);
    const trainer = await prisma.trainerProfile.create({ data });
    res.status(201).json({ trainer });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/trainers/:id', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    const data = trainerSchema.partial().parse(req.body);
    const trainer = await prisma.trainerProfile.update({ where: { id: String(req.params.id) }, data });
    res.json({ trainer });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/trainers/:id', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    await prisma.trainerProfile.delete({ where: { id: String(req.params.id) } });
    res.json({ message: 'Trainer deleted.' });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Coach Ajay Achievements (SUPER ADMIN ONLY)
// ---------------------------------------------------------------------------
adminRouter.get('/achievements', requireRoles(Role.SUPER_ADMIN), async (_req, res, next) => {
  try {
    const achievements = await prisma.coachAchievement.findMany({
      orderBy: { displayOrder: 'asc' },
    });
    res.json({ achievements });
  } catch (err) {
    next(err);
  }
});

const achievementSchema = z.object({
  title: z.string().trim().min(2).max(160),
  competitionName: z.string().trim().min(2).max(200),
  category: z.string().trim().min(2).max(100),
  awardOrMedal: z.string().trim().min(2).max(120),
  eventDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Valid date required'),
  description: z.string().trim().min(5).max(1500),
  photoUrl: z.string().optional().nullable(),
  certificateUrl: z.string().optional().nullable(),
  published: z.boolean().optional().default(false),
  displayOrder: z.number().int().optional().default(0),
});

adminRouter.post('/achievements', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    const data = achievementSchema.parse(req.body);
    const achievement = await prisma.coachAchievement.create({
      data: {
        ...data,
        eventDate: new Date(data.eventDate),
        photoUrl: data.photoUrl || null,
        certificateUrl: data.certificateUrl || null,
      },
    });
    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'ACHIEVEMENT_CREATED',
      entityType: 'CoachAchievement',
      entityId: achievement.id,
      ipAddress: req.ip,
    });
    res.status(201).json({ achievement });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/achievements/:id', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    const data = achievementSchema.partial().parse(req.body);
    const achievement = await prisma.coachAchievement.update({
      where: { id: String(req.params.id) },
      data: {
        ...data,
        ...(data.eventDate ? { eventDate: new Date(data.eventDate) } : {}),
      },
    });
    res.json({ achievement });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/achievements/:id', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    await prisma.coachAchievement.delete({ where: { id: String(req.params.id) } });
    res.json({ message: 'Achievement deleted.' });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Reviews Moderation
// ---------------------------------------------------------------------------
adminRouter.get('/reviews', requireRoles(...managerAndAbove), async (_req, res, next) => {
  try {
    const reviews = await prisma.review.findMany({
      include: { user: { select: { fullName: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ reviews });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/reviews/:id/moderate', requireRoles(...managerAndAbove), async (req, res, next) => {
  try {
    const { approved } = z.object({ approved: z.boolean() }).parse(req.body);
    const review = await prisma.review.update({
      where: { id: String(req.params.id) },
      data: {
        approved,
        approvedById: approved ? req.user!.id : null,
        approvedAt: approved ? new Date() : null,
      },
    });
    res.json({ review });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/reviews/:id', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    await prisma.review.delete({ where: { id: String(req.params.id) } });
    res.json({ message: 'Review deleted.' });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Restricted Private Medical Records (SUPER ADMIN ONLY + mandatory reason + log)
// ---------------------------------------------------------------------------
adminRouter.get('/medical/:userId', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    const reason = typeof req.query.reason === 'string' ? req.query.reason.trim() : '';
    if (reason.length < 5) {
      throw new HttpError(
        400,
        'An explicit authorized purpose (min 5 characters) is required to access medical records.',
      );
    }

    const subjectId = String(req.params.userId);
    const record = await prisma.medicalRecord.findUnique({
      where: { userId: subjectId },
      include: { user: { select: { fullName: true, email: true, phone: true } } },
    });

    await logMedicalAccess({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      subjectId,
      action: 'SUPER_ADMIN_AUTHORIZED_READ',
      reason,
      ipAddress: req.ip,
    });

    if (!record) {
      res.json({ medical: null, message: 'No medical record submitted by this member.' });
      return;
    }

    res.json({
      medical: {
        member: record.user,
        conditions: decryptSensitiveText(record.conditionsEnc) ?? '',
        injuries: decryptSensitiveText(record.injuriesEnc) ?? '',
        medications: decryptSensitiveText(record.medicationsEnc) ?? '',
        allergies: decryptSensitiveText(record.allergiesEnc) ?? '',
        limitations: decryptSensitiveText(record.limitationsEnc) ?? '',
        restrictions: decryptSensitiveText(record.restrictionsEnc) ?? '',
        emergencyName: decryptSensitiveText(record.emergencyNameEnc) ?? '',
        emergencyPhone: decryptSensitiveText(record.emergencyPhoneEnc) ?? '',
        notes: decryptSensitiveText(record.notesEnc) ?? '',
        consentAccepted: record.consentAccepted,
        consentAt: record.consentAt,
        updatedAt: record.updatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/medical-access-logs', requireRoles(Role.SUPER_ADMIN), async (_req, res, next) => {
  try {
    const logs = await prisma.medicalAccessLog.findMany({
      include: {
        actor: { select: { fullName: true, email: true } },
        subject: { select: { fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Email Templates & Notifications
// ---------------------------------------------------------------------------
adminRouter.get('/email-templates', requireRoles(Role.SUPER_ADMIN), async (_req, res, next) => {
  try {
    const templates = await prisma.emailTemplate.findMany({ orderBy: { name: 'asc' } });
    res.json({ templates });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/email-templates/:key', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    const schema = z.object({
      subject: z.string().min(2).max(200),
      htmlBody: z.string().min(5).max(10000),
      textBody: z.string().min(5).max(5000),
    });
    const data = schema.parse(req.body);
    const tpl = await prisma.emailTemplate.update({
      where: { key: String(req.params.key) },
      data: { ...data, updatedById: req.user!.id },
    });
    res.json({ template: tpl });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/notifications', requireRoles(...managerAndAbove), async (_req, res, next) => {
  try {
    const notifications = await prisma.notification.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { user: { select: { fullName: true, email: true } } },
    });
    res.json({ notifications });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/notifications/broadcast', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().trim().min(2).max(140),
      message: z.string().trim().min(5).max(2000),
      sendEmail: z.boolean().default(false),
    });
    const data = schema.parse(req.body);

    const notification = await prisma.notification.create({
      data: {
        userId: null,
        title: data.title,
        message: data.message,
        type: 'ANNOUNCEMENT',
        channel: data.sendEmail ? 'BOTH' : 'IN_APP',
        sentViaSes: false,
      },
    });

    if (data.sendEmail) {
      const members = await prisma.user.findMany({
        where: { role: Role.MEMBER, isActive: true },
        select: { email: true },
      });
      for (const m of members) {
        await sendTemplateEmail({
          templateKey: 'announcement',
          toEmail: m.email,
          variables: { title: data.title, message: data.message },
        });
      }
    }

    res.status(201).json({ notification });
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/notifications/run-expiry-reminders',
  requireRoles(Role.SUPER_ADMIN),
  async (_req, res, next) => {
    try {
      await runExpiryReminderJob();
      res.json({ message: 'Expiry reminder job completed.' });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// Complete Website Customization (SUPER ADMIN ONLY — enforced strictly here)
// ---------------------------------------------------------------------------
adminRouter.get('/website/state', requireRoles(Role.SUPER_ADMIN), async (_req, res, next) => {
  try {
    const [draft, published, versions] = await Promise.all([
      prisma.websiteConfig.findUnique({ where: { id: 'draft' } }),
      prisma.websiteConfig.findUnique({ where: { id: 'published' } }),
      prisma.websiteConfigVersion.findMany({
        orderBy: { versionNumber: 'desc' },
        take: 25,
        include: { createdBy: { select: { fullName: true } } },
      }),
    ]);
    res.json({ draft, published, versions });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/website/draft', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    const { configJson } = z.object({ configJson: z.record(z.unknown()) }).parse(req.body);
    const draft = await prisma.websiteConfig.upsert({
      where: { id: 'draft' },
      update: { configJson: configJson as object, updatedById: req.user!.id },
      create: {
        id: 'draft',
        status: 'DRAFT',
        configJson: configJson as object,
        updatedById: req.user!.id,
      },
    });
    res.json({ draft });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/website/publish', requireRoles(Role.SUPER_ADMIN), async (req, res, next) => {
  try {
    const schema = z.object({
      note: z.string().trim().max(200).optional(),
    });
    const { note } = schema.parse(req.body ?? {});
    const draft = await prisma.websiteConfig.findUnique({ where: { id: 'draft' } });
    if (!draft) throw new HttpError(404, 'No draft configuration found to publish.');

    const latestVersion = await prisma.websiteConfigVersion.findFirst({
      orderBy: { versionNumber: 'desc' },
    });
    const nextVersionNumber = (latestVersion?.versionNumber ?? 0) + 1;

    const [published, version] = await prisma.$transaction([
      prisma.websiteConfig.upsert({
        where: { id: 'published' },
        update: {
          configJson: draft.configJson as object,
          publishedAt: new Date(),
          updatedById: req.user!.id,
        },
        create: {
          id: 'published',
          status: 'PUBLISHED',
          configJson: draft.configJson as object,
          publishedAt: new Date(),
          updatedById: req.user!.id,
        },
      }),
      prisma.websiteConfigVersion.create({
        data: {
          versionNumber: nextVersionNumber,
          configJson: draft.configJson as object,
          note: note || `Published version ${nextVersionNumber}`,
          createdById: req.user!.id,
        },
      }),
    ]);

    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'WEBSITE_PUBLISHED',
      entityType: 'WebsiteConfigVersion',
      entityId: version.id,
      metadata: { versionNumber: nextVersionNumber },
      ipAddress: req.ip,
    });

    res.json({ published, version });
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/website/versions/:id/restore',
  requireRoles(Role.SUPER_ADMIN),
  async (req, res, next) => {
    try {
      const target = await prisma.websiteConfigVersion.findUnique({ where: { id: String(req.params.id) } });
      if (!target) throw new HttpError(404, 'Version not found.');

      const draft = await prisma.websiteConfig.upsert({
        where: { id: 'draft' },
        update: { configJson: target.configJson as object, updatedById: req.user!.id },
        create: {
          id: 'draft',
          status: 'DRAFT',
          configJson: target.configJson as object,
          updatedById: req.user!.id,
        },
      });

      await logAudit({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'WEBSITE_VERSION_RESTORED_TO_DRAFT',
        entityType: 'WebsiteConfigVersion',
        entityId: target.id,
        metadata: { versionNumber: target.versionNumber },
        ipAddress: req.ip,
      });

      res.json({ draft, restoredVersion: target.versionNumber });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// Media Upload (S3 with safe local dev fallback)
// ---------------------------------------------------------------------------
adminRouter.post(
  '/upload',
  requireRoles(Role.SUPER_ADMIN),
  upload.single('file'),
  async (req, res, next) => {
    try {
      if (!req.file) throw new HttpError(400, 'File is required.');
      const folder = z
        .enum(['profiles', 'achievements', 'certificates', 'website', 'trainers'])
        .parse(req.body.folder ?? 'website');
      const uploaded = await uploadMediaBuffer({
        buffer: req.file.buffer,
        mimeType: req.file.mimetype,
        folder,
      });
      res.status(201).json(uploaded);
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// Audit Logs & Contact Inquiries
// ---------------------------------------------------------------------------
adminRouter.get('/audit-logs', requireRoles(Role.SUPER_ADMIN), async (_req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({
      include: { actor: { select: { fullName: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/inquiries', requireRoles(...managerAndAbove), async (_req, res, next) => {
  try {
    const inquiries = await prisma.contactInquiry.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ inquiries });
  } catch (err) {
    next(err);
  }
});
