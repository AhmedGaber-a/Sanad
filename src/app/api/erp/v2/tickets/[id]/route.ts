// PATCH /api/erp/v2/tickets/:id { status: OPEN | IN_PROGRESS | CLOSED } -> ticket   (ADMIN, REVIEWER, MODERATOR)
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { auditErp, guardErp, jsonError, parseJsonObject } from '@/lib/services/erpV2';

export const dynamic = 'force-dynamic';

const STATUSES = ['OPEN', 'IN_PROGRESS', 'CLOSED'];

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const guard = await guardErp(req, { roles: ['ADMIN', 'REVIEWER', 'MODERATOR'], hasBody: true });
  if (!guard.ok) return guard.response;
  const body = parseJsonObject(guard.rawBody);
  if (!body) return jsonError('Invalid JSON body', 400);

  const status = typeof body.status === 'string' ? body.status.toUpperCase() : '';
  if (!STATUSES.includes(status)) return jsonError('status must be OPEN, IN_PROGRESS or CLOSED', 400);

  const existing = await prisma.supportTicket.findUnique({ where: { id: params.id }, select: { status: true } });
  if (!existing) return jsonError('Ticket not found', 404);

  const ticket = await prisma.supportTicket.update({ where: { id: params.id }, data: { status } });
  await auditErp(guard.erp.actor, 'TICKET_STATUS', ticket.id, { from: existing.status, to: status });
  return NextResponse.json({
    ...ticket,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
  });
}
