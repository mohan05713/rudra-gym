-- Additive only. NOTE: this repo has no baseline migration; existing EC2 DBs
-- were created with `prisma db push`. Apply with `prisma db push`, or baseline
-- first (prisma migrate diff + migrate resolve) before using migrate deploy.
ALTER TABLE "User" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "emailVerifiedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "verifyTokenHash" TEXT;
ALTER TABLE "User" ADD COLUMN "verifyTokenExp" TIMESTAMP(3);

ALTER TABLE "ContactInquiry" ADD COLUMN "type" TEXT NOT NULL DEFAULT 'CONTACT';
ALTER TABLE "ContactInquiry" ADD COLUMN "preferredDate" TIMESTAMP(3);
CREATE INDEX "ContactInquiry_type_status_createdAt_idx" ON "ContactInquiry"("type", "status", "createdAt");

CREATE TYPE "MemberPlanType" AS ENUM ('WORKOUT', 'DIET');
CREATE TABLE "MemberPlan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdById" TEXT,
    "type" "MemberPlanType" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "body" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "MemberPlan_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "MemberPlan_userId_type_isActive_idx" ON "MemberPlan"("userId", "type", "isActive");
CREATE INDEX "MemberPlan_createdById_idx" ON "MemberPlan"("createdById");
ALTER TABLE "MemberPlan" ADD CONSTRAINT "MemberPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MemberPlan" ADD CONSTRAINT "MemberPlan_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "ClassSchedule" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "trainerName" TEXT,
    "dayOfWeek" INTEGER NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "capacity" INTEGER,
    "location" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ClassSchedule_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ClassSchedule_active_dayOfWeek_startTime_idx" ON "ClassSchedule"("active", "dayOfWeek", "startTime");
