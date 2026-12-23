import cron from 'node-cron';
import { prisma } from '../lib/prisma.js';
import { sendExpiryReminderEmail } from './ses.js';
import { sendWhatsAppExpiryReminder } from './whatsapp.js';

/**
 * Membership expiry reminders: 7 / 3 / 1 days before expiry, plus marking
 * lapsed memberships EXPIRED.
 *
 * Anti-spam / dedupe design (members must never get daily repeats):
 * - Each tier has a non-overlapping window: 7d tier fires only while
 *   expiry is (3d, 7d] away, 3d tier while (1d, 3d], 1d tier while
 *   (0, 1d]. If the job is down for days, a member gets only the most
 *   urgent applicable tier — never a backlog of stale reminders.
 * - Every tier is claimed atomically via its reminded7d/3d/1d flag
 *   (conditional updateMany): overlapping/concurrent job runs cannot
 *   double-send email, WhatsApp, or the in-app notification; exactly
 *   one run wins the claim. The 3d tier additionally checks for a
 *   pre-migration reminder notification so members reminded before the
 *   reminded3d column existed are not reminded twice.
 * - Future-start (stacked renewal) subscriptions are excluded: their
 *   period has not begun, and reminding about the OLD period's expiry
 *   after a renewal is spam (QA H-3).
 * - An in-process overlap guard stops a slow run stacking on the next
 *   cron tick on the same instance.
 * - Email failures never crash the job (sendTemplateEmail never throws)
 *   and the in-app notification is still created.
 */

export type ReminderTier = 7 | 3 | 1;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Pure tier decision — which reminder (if any) is due for an expiry. */
export function reminderTierFor(params: {
  expiryDate: Date;
  now: Date;
  reminded7d: boolean;
  reminded1d: boolean;
  reminded3d?: boolean;
}): ReminderTier | null {
  const msLeft = params.expiryDate.getTime() - params.now.getTime();
  if (msLeft <= 0) return null; // already expired — handled by EXPIRED sweep
  if (msLeft <= 1 * DAY_MS) return params.reminded1d ? null : 1;
  if (msLeft <= 3 * DAY_MS) return params.reminded3d ? null : 3;
  if (msLeft <= 7 * DAY_MS) return params.reminded7d ? null : 7;
  return null;
}

export function reminderTitle(tier: ReminderTier): string {
  if (tier === 1) return 'Final reminder: Membership expires tomorrow';
  return `Membership expiring in ${tier} days`;
}

/** In-app reminder copy; autopay members must not be told to renew manually. */
export function expiryReminderMessage(params: {
  tier: ReminderTier;
  planLabel: string;
  expiryDate: string;
  isAutopay: boolean;
}): string {
  if (params.isAutopay) {
    return (
      `Your ${params.planLabel} membership renews automatically on ${params.expiryDate} via autopay. ` +
      'Make sure your payment method has sufficient balance, or cancel autopay from your dashboard.'
    );
  }
  if (params.tier === 1) {
    return `Your ${params.planLabel} membership expires on ${params.expiryDate}. Renew online via Razorpay to continue uninterrupted.`;
  }
  return `Your ${params.planLabel} membership expires on ${params.expiryDate}. Renew anytime from your dashboard.`;
}

export interface ExpiryJobSummary {
  expiredMarked: number;
  remindersSent: Record<ReminderTier, number>;
  skipped: boolean;
}

let jobRunning = false;

export async function runExpiryReminderJob(now: Date = new Date()): Promise<ExpiryJobSummary> {
  const summary: ExpiryJobSummary = {
    expiredMarked: 0,
    remindersSent: { 7: 0, 3: 0, 1: 0 },
    skipped: false,
  };
  if (jobRunning) {
    summary.skipped = true;
    return summary;
  }
  jobRunning = true;
  try {
    // 1) Mark past-due active memberships as EXPIRED.
    const expired = await prisma.membershipSubscription.updateMany({
      where: { status: 'ACTIVE', expiryDate: { lt: now } },
      data: { status: 'EXPIRED' },
    });
    summary.expiredMarked = expired.count;

    // 2) Everything expiring within 7 days that may still need a tier.
    const in7Days = new Date(now.getTime() + 7 * DAY_MS);
    const candidates = await prisma.membershipSubscription.findMany({
      where: {
        status: 'ACTIVE',
        startDate: { lte: now },
        expiryDate: { gt: now, lte: in7Days },
      },
      include: { user: { select: { id: true, fullName: true, email: true, phone: true } }, plan: true },
      orderBy: { expiryDate: 'asc' },
    });

    for (const sub of candidates) {
      try {
        const expiryDateStr = sub.expiryDate.toISOString().slice(0, 10);

        // 3d legacy dedupe lookup (see header comment).
        let reminded3d = sub.reminded3d;
        const msLeft = sub.expiryDate.getTime() - now.getTime();
        if (msLeft > DAY_MS && msLeft <= 3 * DAY_MS) {
          const existing = await prisma.notification.findFirst({
            where: {
              userId: sub.userId,
              type: 'EXPIRY_REMINDER',
              title: reminderTitle(3),
              message: { contains: expiryDateStr },
            },
            select: { id: true },
          });
          reminded3d = reminded3d || Boolean(existing);
        }

        const tier = reminderTierFor({
          expiryDate: sub.expiryDate,
          now,
          reminded7d: sub.reminded7d,
          reminded1d: sub.reminded1d,
          reminded3d,
        });
        if (!tier) continue;

        // Atomic claim: only the run that flips the tier flag sends
        // the reminder (email + WhatsApp + in-app). Claim-before-send
        // trades a possible lost reminder on process crash for never
        // spamming.
        const flag = tier === 7 ? 'reminded7d' : tier === 3 ? 'reminded3d' : 'reminded1d';
        const claim = await prisma.membershipSubscription.updateMany({
          where: { id: sub.id, status: 'ACTIVE', [flag]: false },
          data: { [flag]: true },
        });
        if (claim.count === 0) continue; // another run already sent it

        const message = expiryReminderMessage({
          tier,
          planLabel: sub.plan.label,
          expiryDate: expiryDateStr,
          isAutopay: sub.source === 'RAZORPAY_AUTOPAY',
        });

        const [emailRes, whatsappRes] = await Promise.all([
          sendExpiryReminderEmail({
            toEmail: sub.user.email,
            fullName: sub.user.fullName,
            planLabel: sub.plan.label,
            expiryDate: expiryDateStr,
            daysLeft: tier,
          }),
          sendWhatsAppExpiryReminder({
            phone: sub.user.phone,
            fullName: sub.user.fullName,
            planLabel: sub.plan.label,
            expiryDate: expiryDateStr,
            daysLeft: tier,
          }),
        ]);

        await prisma.notification.create({
          data: {
            userId: sub.userId,
            title: reminderTitle(tier),
            message,
            type: 'EXPIRY_REMINDER',
            channel: 'BOTH',
            sentViaSes: emailRes.sent,
            sentViaWhatsapp: whatsappRes.sent,
          },
        });
        summary.remindersSent[tier] += 1;
      } catch (err) {
        // One bad row must not stop reminders for everyone else.
        console.error(`[scheduler] Expiry reminder failed for subscription ${sub.id}:`, err);
      }
    }

    return summary;
  } finally {
    jobRunning = false;
  }
}

export function startScheduledJobs() {
  // Daily 09:00 Asia/Kolkata regardless of server timezone (EC2 is
  // usually UTC — without this, reminders would land at 14:30 IST).
  cron.schedule(
    '0 9 * * *',
    () => {
      runExpiryReminderJob()
        .then((s) =>
          console.info(
            `[scheduler] Expiry job done: expired=${s.expiredMarked} ` +
              `reminders 7d=${s.remindersSent[7]} 3d=${s.remindersSent[3]} 1d=${s.remindersSent[1]}` +
              (s.skipped ? ' (skipped: previous run still active)' : ''),
          ),
        )
        .catch((err) => console.error('[scheduler] Expiry reminder job error:', err));
    },
    { timezone: 'Asia/Kolkata' },
  );
}
