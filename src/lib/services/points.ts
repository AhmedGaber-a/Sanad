// src/lib/services/points.ts
import prisma from '@/lib/prisma';
import { PointSource, Prisma } from '@prisma/client';

type Db = Prisma.TransactionClient;

/**
 * Adds points and writes the ledger row.
 * Pass `db` (a transaction client) to run inside an outer transaction; otherwise it runs its own.
 */
export async function awardPoints(
  params: {
    userId: string;
    amount: number;
    reason: string;
    source: PointSource;
    referenceId?: string | null;
    createdBy?: string | null;
  },
  db?: Db
) {
  if (!Number.isInteger(params.amount) || params.amount === 0) return null;

  const write = async (c: Db) => {
    const row = await c.pointTransaction.create({
      data: {
        userId: params.userId,
        amount: params.amount,
        reason: params.reason,
        source: params.source,
        referenceId: params.referenceId || null,
        createdBy: params.createdBy || 'system',
      },
    });
    await c.user.update({
      where: { id: params.userId },
      data: { points: { increment: params.amount } },
    });
    return row;
  };

  if (db) return write(db);
  return prisma.$transaction((tx) => write(tx));
}

export async function logErpAction(actor: string, action: string, target: string | null, payload?: unknown) {
  await prisma.erpAuditLog.create({
    data: { actor, action, target, payload: (payload ?? null) as never },
  });
}
