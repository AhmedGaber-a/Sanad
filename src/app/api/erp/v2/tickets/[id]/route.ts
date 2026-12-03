// PATCH /api/erp/v2/tickets/[id]
import { NextRequest, NextResponse } from 'next/server';
import erpDb from '@/lib/erp/db';
import { isValidTicketStatus, parseNonEmptyString } from '@/lib/erp/validation';
import {
  erpV2ServerError,
  parseJsonObject,
  requireErpV2Context,
  writeErpAuditLog,
} from '@/lib/erp/v2Route';

export const dynamic = 'force-dynamic';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const guard = await requireErpV2Context(req);
  if (!guard.ok) return guard.response;

  const ticketId = parseNonEmptyString(params?.id, 100);
  if (!ticketId) {
    return NextResponse.json({ error: 'Invalid ticket id' }, { status: 400 });
  }

  const parsed = await parseJsonObject(req);
  if (!parsed.ok) return parsed.response;

  if (!isValidTicketStatus(parsed.data.status)) {
    return NextResponse.json(
      { error: 'status must be OPEN, IN_PROGRESS, or CLOSED' },
      { status: 400 }
    );
  }
  const status = parsed.data.status;

  try {
    const existing = await erpDb.contactTicket.findUnique({ where: { id: ticketId } });
    if (!existing) {
      return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
    }

    const item = await erpDb.$transaction(async (tx) => {
      const updated = await tx.contactTicket.update({
        where: { id: existing.id },
        data: { status },
      });

      await writeErpAuditLog(tx, {
        actor: guard.auth.actor,
        action: 'ticket.status.update',
        targetType: 'ContactTicket',
        targetId: existing.id,
        details: { fromStatus: existing.status, toStatus: status },
      });

      return updated;
    });

    return NextResponse.json({ item }, { status: 200 });
  } catch (err) {
    return erpV2ServerError('tickets.update', err);
  }
}
