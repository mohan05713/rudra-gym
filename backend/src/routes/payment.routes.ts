import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import {
  generateReceiptNumber,
  getRazorpayClient,
  isRazorpayConfigured,
  verifyRazorpaySignature,
} from '../services/razorpay.js';
import { sendTemplateEmail } from '../services/ses.js';
import { logAudit } from '../utils/audit.js';

export const paymentRouter = Router();

// Always compute amount on backend from MembershipPlan in DB (never trust client price)
paymentRouter.post('/create-order', requireAuth, async (req, res, next) => {
  try {
    const { planId } = z.object({ planId: z.string().min(1) }).parse(req.body);
    const plan = await prisma.membershipPlan.findUnique({ where: { id: planId } });
    if (!plan || !plan.active) {
      throw new HttpError(404, 'Selected membership plan is unavailable.');
    }

    if (!isRazorpayConfigured()) {
      throw new HttpError(
        503,
        'Razorpay keys are not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.',
      );
    }

    const rzp = getRazorpayClient();
    const receiptNumber = generateReceiptNumber();
    const order = await rzp.orders.create({
      amount: plan.priceInr * 100, // Razorpay expects paise
      currency: 'INR',
      receipt: receiptNumber,
      notes: {
        userId: req.user!.id,
        planId: plan.id,
        planLabel: plan.label,
      },
    });

    const payment = await prisma.payment.create({
      data: {
        userId: req.user!.id,
        planId: plan.id,
        amountInr: plan.priceInr,
        currency: 'INR',
        razorpayOrderId: order.id,
        status: 'CREATED',
        verifiedByServer: false,
        receiptNumber,
      },
    });

    res.status(201).json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: env.razorpayKeyId,
      receiptNumber,
      paymentId: payment.id,
      planLabel: plan.label,
    });
  } catch (err) {
    next(err);
  }
});

const verifySchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

paymentRouter.post('/verify', requireAuth, async (req, res, next) => {
  try {
    const data = verifySchema.parse(req.body);
    const payment = await prisma.payment.findUnique({
      where: { razorpayOrderId: data.razorpay_order_id },
      include: { plan: true, user: true },
    });

    if (!payment || payment.userId !== req.user!.id) {
      throw new HttpError(404, 'Payment order not found.');
    }

    if (payment.status === 'VERIFIED') {
      res.json({ message: 'Payment already verified.', payment });
      return;
    }

    const isValid = verifyRazorpaySignature({
      orderId: data.razorpay_order_id,
      paymentId: data.razorpay_payment_id,
      signature: data.razorpay_signature,
    });

    if (!isValid) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: 'FAILED', notes: 'Invalid Razorpay signature' },
      });
      throw new HttpError(400, 'Payment signature verification failed. Membership not activated.');
    }

    // Activate or extend membership atomically
    const now = new Date();
    const existingActive = await prisma.membershipSubscription.findFirst({
      where: {
        userId: payment.userId,
        status: 'ACTIVE',
        expiryDate: { gt: now },
      },
      orderBy: { expiryDate: 'desc' },
    });

    const baseStart = existingActive ? existingActive.expiryDate : now;
    const expiryDate = new Date(baseStart);
    expiryDate.setMonth(expiryDate.getMonth() + payment.plan.durationMonths);

    const [subscription, updatedPayment] = await prisma.$transaction(async (tx) => {
      const sub = await tx.membershipSubscription.create({
        data: {
          userId: payment.userId,
          planId: payment.planId,
          status: 'ACTIVE',
          startDate: baseStart,
          expiryDate,
          source: 'ONLINE',
        },
        include: { plan: true },
      });

      const pay = await tx.payment.update({
        where: { id: payment.id },
        data: {
          razorpayPaymentId: data.razorpay_payment_id,
          razorpaySignature: data.razorpay_signature,
          status: 'VERIFIED',
          verifiedByServer: true,
          subscriptionId: sub.id,
          paidAt: now,
        },
        include: { plan: true, subscription: true },
      });

      return [sub, pay];
    });

    const isRenewal = Boolean(existingActive);
    await sendTemplateEmail({
      templateKey: isRenewal ? 'renewal_confirmed' : 'membership_confirmed',
      toEmail: payment.user.email,
      variables: {
        fullName: payment.user.fullName,
        planLabel: payment.plan.label,
        startDate: baseStart.toISOString().slice(0, 10),
        expiryDate: expiryDate.toISOString().slice(0, 10),
      },
    });
    await sendTemplateEmail({
      templateKey: 'payment_receipt',
      toEmail: payment.user.email,
      variables: {
        receiptNumber: payment.receiptNumber,
        amountInr: String(payment.amountInr),
        planLabel: payment.plan.label,
      },
    });

    await prisma.notification.create({
      data: {
        userId: payment.userId,
        title: isRenewal ? 'Membership Renewed' : 'Membership Activated',
        message: `Your ${payment.plan.label} plan is active until ${expiryDate.toISOString().slice(0, 10)}. Receipt: ${payment.receiptNumber}`,
        type: 'PAYMENT_VERIFIED',
        channel: 'BOTH',
      },
    });

    await logAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: isRenewal ? 'MEMBERSHIP_RENEWED' : 'MEMBERSHIP_ACTIVATED',
      entityType: 'Payment',
      entityId: updatedPayment.id,
      metadata: { amountInr: updatedPayment.amountInr, receiptNumber: updatedPayment.receiptNumber },
      ipAddress: req.ip,
    });

    res.json({
      message: 'Payment verified and membership activated!',
      payment: updatedPayment,
      subscription,
    });
  } catch (err) {
    next(err);
  }
});
