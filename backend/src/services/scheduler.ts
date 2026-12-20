import cron from 'node-cron';
import { prisma } from '../lib/prisma.js';
import { sendTemplateEmail } from './ses.js';

export async function runExpiryReminderJob() {
  const now = new Date();
  const in1Day = new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000);
  const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  // Mark past-due active memberships as EXPIRED
  await prisma.membershipSubscription.updateMany({
    where: { status: 'ACTIVE', expiryDate: { lt: now } },
    data: { status: 'EXPIRED' },
  });

  // 7-day reminders
  const expiring7d = await prisma.membershipSubscription.findMany({
    where: {
      status: 'ACTIVE',
      reminded7d: false,
      expiryDate: { gt: in1Day, lte: in7Days },
    },
    include: { user: true, plan: true },
  });

  for (const sub of expiring7d) {
    const expiryDateStr = sub.expiryDate.toISOString().slice(0, 10);
    const emailRes = await sendTemplateEmail({
      templateKey: 'expiry_7d',
      toEmail: sub.user.email,
      variables: {
        fullName: sub.user.fullName,
        expiryDate: expiryDateStr,
        planLabel: sub.plan.label,
      },
    });
    await prisma.notification.create({
      data: {
        userId: sub.user.id,
        title: 'Membership expiring in 7 days',
        message: `Your ${sub.plan.label} membership expires on ${expiryDateStr}. Renew anytime from your dashboard.`,
        type: 'EXPIRY_REMINDER',
        channel: 'BOTH',
        sentViaSes: emailRes.sent,
      },
    });
    await prisma.membershipSubscription.update({
      where: { id: sub.id },
      data: { reminded7d: true },
    });
  }

  // 1-day reminders
  const expiring1d = await prisma.membershipSubscription.findMany({
    where: {
      status: 'ACTIVE',
      reminded1d: false,
      expiryDate: { gt: now, lte: in1Day },
    },
    include: { user: true, plan: true },
  });

  for (const sub of expiring1d) {
    const expiryDateStr = sub.expiryDate.toISOString().slice(0, 10);
    const emailRes = await sendTemplateEmail({
      templateKey: 'expiry_1d',
      toEmail: sub.user.email,
      variables: {
        fullName: sub.user.fullName,
        expiryDate: expiryDateStr,
        planLabel: sub.plan.label,
      },
    });
    await prisma.notification.create({
      data: {
        userId: sub.user.id,
        title: 'Final reminder: Membership expires tomorrow',
        message: `Your ${sub.plan.label} membership expires on ${expiryDateStr}. Renew online via Razorpay to continue uninterrupted.`,
        type: 'EXPIRY_REMINDER',
        channel: 'BOTH',
        sentViaSes: emailRes.sent,
      },
    });
    await prisma.membershipSubscription.update({
      where: { id: sub.id },
      data: { reminded1d: true },
    });
  }
}

export function startScheduledJobs() {
  // Runs daily at 09:00 AM server time
  cron.schedule('0 9 * * *', () => {
    runExpiryReminderJob().catch((err) => console.error('Expiry reminder job error:', err));
  });
}
