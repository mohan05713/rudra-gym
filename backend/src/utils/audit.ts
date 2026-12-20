import type { Prisma, Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';

export async function logAudit(params: {
  actorId?: string | null;
  actorRole?: Role | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actorId ?? null,
        actorRole: params.actorRole ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        metadata: (params.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
        ipAddress: params.ipAddress ?? null,
      },
    });
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
}

export async function logMedicalAccess(params: {
  actorId: string;
  actorRole: Role;
  subjectId: string;
  action: string;
  reason: string;
  ipAddress?: string | null;
}) {
  await prisma.medicalAccessLog.create({
    data: {
      actorId: params.actorId,
      actorRole: params.actorRole,
      subjectId: params.subjectId,
      action: params.action,
      reason: params.reason,
      ipAddress: params.ipAddress ?? null,
    },
  });
}
