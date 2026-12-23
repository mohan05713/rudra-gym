-- Additive only. NOTE: this repo has no baseline migration; existing EC2 DBs
-- were created with `prisma db push`. Apply with `prisma db push` (or baseline
-- first) BEFORE/WITH deploying code that reads these columns, and run
-- `prisma generate` so the client knows the new fields. Do not run
-- `migrate deploy` blindly on a db-push database.
--
-- WhatsApp OTP phone verification state on User (HMAC hash only, never the
-- raw code), purchase-confirmation dedupe claim on Payment, 3-day expiry
-- reminder flag, and WhatsApp delivery marker on Notification.

ALTER TABLE "User" ADD COLUMN "phoneVerifiedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "whatsappOtpHash" TEXT;
ALTER TABLE "User" ADD COLUMN "whatsappOtpExp" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "whatsappOtpAttempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "whatsappOtpLastSentAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "whatsappOtpSendCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "whatsappOtpWindowStartAt" TIMESTAMP(3);

ALTER TABLE "MembershipSubscription" ADD COLUMN "reminded3d" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Payment" ADD COLUMN "confirmationSentAt" TIMESTAMP(3);

ALTER TABLE "Notification" ADD COLUMN "sentViaWhatsapp" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "AutopaySubscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "razorpaySubscriptionId" TEXT NOT NULL,
    "razorpayPlanId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'created',
    "shortUrl" TEXT,
    "currentStart" TIMESTAMP(3),
    "currentEnd" TIMESTAMP(3),
    "chargeAt" TIMESTAMP(3),
    "paidCount" INTEGER NOT NULL DEFAULT 0,
    "remainingCount" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AutopaySubscription_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AutopaySubscription_razorpaySubscriptionId_key" ON "AutopaySubscription"("razorpaySubscriptionId");
CREATE INDEX "AutopaySubscription_userId_status_createdAt_idx" ON "AutopaySubscription"("userId", "status", "createdAt");
CREATE INDEX "AutopaySubscription_userId_planId_status_idx" ON "AutopaySubscription"("userId", "planId", "status");
ALTER TABLE "AutopaySubscription" ADD CONSTRAINT "AutopaySubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AutopaySubscription" ADD CONSTRAINT "AutopaySubscription_planId_fkey" FOREIGN KEY ("planId") REFERENCES "MembershipPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
