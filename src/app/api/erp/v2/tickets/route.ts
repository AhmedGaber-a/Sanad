// GET /api/erp/v2/tickets
import { NextRequest, NextResponse } from 'next/server';
import erpDb from '@/lib/erp/db';
import {
  erpV2ServerError,
  NO_STORE_HEADERS,
  requireErpV2Context,
} from '@/lib/erp/v2Route';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = await requireErpV2Context(req);
  if (!guard.ok) return guard.response;

  try {
    const items = await erpDb.contactTicket.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ items }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return erpV2ServerError('tickets.list', err);
  }
}
