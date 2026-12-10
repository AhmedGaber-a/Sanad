// GET /api/erp/v2/audit?limit= -> { items: [{ id, actor, action, target, createdAt }] }   (ADMIN)
// The payload column is deliberately not returned: it can hold personal details.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { NO_STORE, clampInt, guardErp } from '@/lib/services/erpV2';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = await guardErp(req, { roles: ['ADMIN'] });
  if (!guard.ok) return guard.response;

  const limit = clampInt(new URL(req.url).searchParams.get('limit'), 20, 1, 200);
  const rows = await prisma.erpAuditLog.findMany({
    select: { id: true, actor: true, action: true, target: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  return NextResponse.json(
    { items: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })) },
    { headers: NO_STORE }
  );
}
