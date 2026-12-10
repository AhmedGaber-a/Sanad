// GET /api/erp/v2/tickets?status=OPEN|IN_PROGRESS|CLOSED -> { items: [ticket] }
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { NO_STORE, guardErp, jsonError } from '@/lib/services/erpV2';

export const dynamic = 'force-dynamic';

const TICKET_STATUSES = ['OPEN', 'IN_PROGRESS', 'CLOSED'] as const;

export async function GET(req: NextRequest) {
  const guard = await guardErp(req, { roles: ['ADMIN', 'REVIEWER', 'MODERATOR'] });
  if (!guard.ok) return guard.response;

  const status = new URL(req.url).searchParams.get('status')?.toUpperCase();
  if (status && !(TICKET_STATUSES as readonly string[]).includes(status)) return jsonError('Invalid status', 400);

  const rows = await prisma.supportTicket.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  return NextResponse.json(
    { items: rows.map((t) => ({ ...t, createdAt: t.createdAt.toISOString(), updatedAt: t.updatedAt.toISOString() })) },
    { headers: NO_STORE }
  );
}
