import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { uploadMediaBuffer } from '../services/s3.js';
import { logMedicalAccess } from '../utils/audit.js';
import { calculateBmi } from '../utils/bmi.js';
import { decryptSensitiveText, encryptSensitiveText } from '../utils/encryption.js';
import { normalizePhoneForStorage, normalizedPhoneSchema } from '../utils/phone.js';

export const memberRouter = Router();
memberRouter.use(requireAuth);

const AVATAR_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 5 },
  fileFilter: (_req, file, cb) => cb(null, AVATAR_MIME_TYPES.has(file.mimetype)),
});

memberRouter.get('/overview', async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const now = new Date();
    const [user, currentSub, latestSub, latestMetric, paymentsCount, unreadNotifications] =
      await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
          dateOfBirth: true,
          address: true,
          profileImageUrl: true,
          emailVerifiedAt: true,
          phoneVerifiedAt: true,
          createdAt: true,
        },
      }),
        // Current period first (started, not yet expired); a future
        // stacked renewal must not masquerade as the current plan (H-3).
        prisma.membershipSubscription.findFirst({
          where: {
            userId,
            status: 'ACTIVE',
            startDate: { lte: now },
            expiryDate: { gt: now },
          },
          orderBy: { expiryDate: 'desc' },
          include: { plan: true },
        }),
        prisma.membershipSubscription.findFirst({
          where: { userId },
          orderBy: { expiryDate: 'desc' },
          include: { plan: true },
        }),
      prisma.bodyMetric.findFirst({
        where: { userId },
        orderBy: { recordedAt: 'desc' },
      }),
      prisma.payment.count({ where: { userId, status: 'VERIFIED' } }),
      prisma.notification.count({
        where: { OR: [{ userId }, { userId: null }], isRead: false },
      }),
    ]);

    res.json({
      user,
      membership: currentSub ?? latestSub,
      latestMetric,
      verifiedPaymentsCount: paymentsCount,
      unreadNotifications,
    });
  } catch (err) {
    next(err);
  }
});

const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: normalizedPhoneSchema,
  dateOfBirth: z
    .string()
    .refine((v) => {
      const t = Date.parse(v);
      return !Number.isNaN(t) && t < Date.now() && t > Date.now() - 110 * 365.25 * 864e5;
    }, 'Valid date of birth required')
    .optional()
    .nullable(),
  address: z.string().trim().max(300).optional().nullable(),
});

memberRouter.put('/profile', async (req, res, next) => {
  try {
    const data = profileUpdateSchema.parse(req.body);
    const current = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { phone: true },
    });
    if (!current) throw new HttpError(404, 'User not found.');
    const phoneChanged = data.phone !== normalizePhoneForStorage(current.phone);
    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        fullName: data.fullName,
        phone: data.phone,
        // A changed number must be re-verified via WhatsApp OTP; any
        // pending code was bound to the old number.
        ...(phoneChanged
          ? {
              phoneVerifiedAt: null,
              whatsappOtpHash: null,
              whatsappOtpExp: null,
              whatsappOtpAttempts: 0,
            }
          : {}),
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
        address: data.address ?? null,
      },
      select: {
        id: true,
        role: true,
        fullName: true,
        email: true,
        phone: true,
        dateOfBirth: true,
        address: true,
        profileImageUrl: true,
        emailVerifiedAt: true,
        phoneVerifiedAt: true,
      },
    });
    res.json({
      user: {
        ...updated,
        dateOfBirth: updated.dateOfBirth ? updated.dateOfBirth.toISOString().slice(0, 10) : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

memberRouter.post('/avatar', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      throw new HttpError(400, 'Profile picture must be a JPEG, PNG, or WebP image (max 5 MB).');
    }
    const uploaded = await uploadMediaBuffer({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
      folder: 'profiles',
    });
    await prisma.user.update({
      where: { id: req.user!.id },
      data: { profileImageUrl: uploaded.url },
    });
    res.json({ profileImageUrl: uploaded.url, storage: uploaded.storage });
  } catch (err) {
    next(err);
  }
});

// Fitness tracking: height, weight, BMI & body-fat estimate ONLY (no progress photos/workout logs)
memberRouter.get('/metrics', async (req, res, next) => {
  try {
    const metrics = await prisma.bodyMetric.findMany({
      where: { userId: req.user!.id },
      orderBy: { recordedAt: 'desc' },
    });
    res.json({ metrics });
  } catch (err) {
    next(err);
  }
});

const metricSchema = z.object({
  heightCm: z.number().min(50).max(260),
  weightKg: z.number().min(20).max(350),
  bodyFatEstimate: z.number().min(2).max(70).optional().nullable(),
  notes: z.string().trim().max(300).optional().nullable(),
});

memberRouter.post('/metrics', async (req, res, next) => {
  try {
    const data = metricSchema.parse(req.body);
    const { bmi, category } = calculateBmi(data.heightCm, data.weightKg);
    const metric = await prisma.bodyMetric.create({
      data: {
        userId: req.user!.id,
        heightCm: data.heightCm,
        weightKg: data.weightKg,
        bmi,
        bmiCategory: category,
        bodyFatEstimate: data.bodyFatEstimate ?? null,
        notes: data.notes ?? null,
      },
    });
    res.status(201).json({ metric });
  } catch (err) {
    next(err);
  }
});

memberRouter.delete('/metrics/:id', async (req, res, next) => {
  try {
    const metric = await prisma.bodyMetric.findUnique({ where: { id: String(req.params.id) } });
    if (!metric || metric.userId !== req.user!.id) {
      throw new HttpError(404, 'Metric entry not found.');
    }
    await prisma.bodyMetric.delete({ where: { id: metric.id } });
    res.json({ message: 'Metric entry removed.' });
  } catch (err) {
    next(err);
  }
});

// Private Medical Information (encrypted at rest with AES-256-GCM; NEVER provides medical clearance)
memberRouter.get('/medical', async (req, res, next) => {
  try {
    const record = await prisma.medicalRecord.findUnique({ where: { userId: req.user!.id } });
    await logMedicalAccess({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      subjectId: req.user!.id,
      action: 'SELF_READ',
      reason: 'Member viewed own medical information',
      ipAddress: req.ip,
    });

    if (!record) {
      res.json({
        medical: {
          conditions: '',
          injuries: '',
          medications: '',
          allergies: '',
          limitations: '',
          restrictions: '',
          emergencyName: '',
          emergencyPhone: '',
          notes: '',
          consentAccepted: false,
          consentAt: null,
          updatedAt: null,
        },
      });
      return;
    }

    res.json({
      medical: {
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

const medicalSchema = z.object({
  conditions: z.string().max(1000).optional().default(''),
  injuries: z.string().max(1000).optional().default(''),
  medications: z.string().max(1000).optional().default(''),
  allergies: z.string().max(1000).optional().default(''),
  limitations: z.string().max(1000).optional().default(''),
  restrictions: z.string().max(1000).optional().default(''),
  emergencyName: z.string().trim().min(2).max(120),
  emergencyPhone: z.string().trim().min(8).max(20),
  notes: z.string().max(1500).optional().default(''),
  consentAccepted: z.boolean().refine((v) => v === true, {
    message: 'Medical declaration and privacy consent must be accepted.',
  }),
});

memberRouter.put('/medical', async (req, res, next) => {
  try {
    const data = medicalSchema.parse(req.body);
    const encData = {
      conditionsEnc: encryptSensitiveText(data.conditions),
      injuriesEnc: encryptSensitiveText(data.injuries),
      medicationsEnc: encryptSensitiveText(data.medications),
      allergiesEnc: encryptSensitiveText(data.allergies),
      limitationsEnc: encryptSensitiveText(data.limitations),
      restrictionsEnc: encryptSensitiveText(data.restrictions),
      emergencyNameEnc: encryptSensitiveText(data.emergencyName),
      emergencyPhoneEnc: encryptSensitiveText(data.emergencyPhone),
      notesEnc: encryptSensitiveText(data.notes),
      consentAccepted: true,
      consentAt: new Date(),
    };

    const record = await prisma.medicalRecord.upsert({
      where: { userId: req.user!.id },
      update: encData,
      create: { userId: req.user!.id, ...encData },
    });

    await logMedicalAccess({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      subjectId: req.user!.id,
      action: 'SELF_UPDATE',
      reason: 'Member updated own medical record',
      ipAddress: req.ip,
    });

    res.json({
      message: 'Medical information encrypted and saved securely.',
      updatedAt: record.updatedAt,
      consentAt: record.consentAt,
    });
  } catch (err) {
    next(err);
  }
});

memberRouter.get('/memberships', async (req, res, next) => {
  try {
    const subscriptions = await prisma.membershipSubscription.findMany({
      where: { userId: req.user!.id },
      include: { plan: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ subscriptions });
  } catch (err) {
    next(err);
  }
});

memberRouter.get('/payments', async (req, res, next) => {
  try {
    const payments = await prisma.payment.findMany({
      where: { userId: req.user!.id },
      include: { plan: true, subscription: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ payments });
  } catch (err) {
    next(err);
  }
});

memberRouter.get('/receipts/:receiptNumber', async (req, res, next) => {
  try {
    const payment = await prisma.payment.findUnique({
      where: { receiptNumber: String(req.params.receiptNumber) },
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
        plan: true,
        subscription: true,
      },
    });
    // 404 (not 403) for other members' receipts: do not confirm existence.
    if (
      !payment ||
      (payment.userId !== req.user!.id &&
        req.user!.role !== 'SUPER_ADMIN' &&
        req.user!.role !== 'MANAGER')
    ) {
      throw new HttpError(404, 'Receipt not found.');
    }
    res.json({ receipt: payment });
  } catch (err) {
    next(err);
  }
});

memberRouter.get('/reviews', async (req, res, next) => {
  try {
    const reviews = await prisma.review.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ reviews });
  } catch (err) {
    next(err);
  }
});

memberRouter.post('/reviews', async (req, res, next) => {
  try {
    const schema = z.object({
      rating: z.number().int().min(1).max(5),
      comment: z.string().trim().min(10).max(1000),
    });
    const data = schema.parse(req.body);
    const review = await prisma.review.create({
      data: {
        userId: req.user!.id,
        rating: data.rating,
        comment: data.comment,
        approved: false,
      },
    });
    res.status(201).json({ review, message: 'Review submitted for admin approval.' });
  } catch (err) {
    next(err);
  }
});

memberRouter.get('/notifications', async (req, res, next) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { OR: [{ userId: req.user!.id }, { userId: null }] },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ notifications });
  } catch (err) {
    next(err);
  }
});

memberRouter.patch('/notifications/:id/read', async (req, res, next) => {
  try {
    const notification = await prisma.notification.findUnique({ where: { id: String(req.params.id) } });
    if (!notification || (notification.userId && notification.userId !== req.user!.id)) {
      throw new HttpError(404, 'Notification not found.');
    }
    if (!notification.userId) {
      // Broadcast rows are shared by all members; one member reading it must
      // not mark it read for everyone. Report read locally, mutate nothing.
      res.json({ notification: { ...notification, isRead: true, readAt: new Date() } });
      return;
    }
    const updated = await prisma.notification.update({
      where: { id: notification.id },
      data: { isRead: true, readAt: new Date() },
    });
    res.json({ notification: updated });
  } catch (err) {
    next(err);
  }
});

// Workout / diet plans assigned by staff. Members only ever see their own.
memberRouter.get('/plans', async (req, res, next) => {
  try {
    const type = req.query.type;
    const plans = await prisma.memberPlan.findMany({
      where: {
        userId: req.user!.id,
        isActive: true,
        ...(type === 'WORKOUT' || type === 'DIET' ? { type } : {}),
      },
      include: { createdBy: { select: { fullName: true, role: true } } },
      orderBy: { updatedAt: 'desc' },
    });
    res.json({ plans });
  } catch (err) {
    next(err);
  }
});

memberRouter.get('/plans/:id', async (req, res, next) => {
  try {
    const plan = await prisma.memberPlan.findFirst({
      where: { id: String(req.params.id), userId: req.user!.id, isActive: true },
      include: { createdBy: { select: { fullName: true, role: true } } },
    });
    if (!plan) throw new HttpError(404, 'Plan not found.');
    res.json({ plan });
  } catch (err) {
    next(err);
  }
});
