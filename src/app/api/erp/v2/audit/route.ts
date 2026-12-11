// GET /api/erp/v2/audit
import { NextRequest, NextResponse } from 'next/server';
import erpDb from '@/lib/erp/db';
import {
  erpV2ServerError,
  NO_STORE_HEADERS,
  requireErpV2Context,
} from '@/lib/erp/v2Route';

export const dynamic = 'force-dynamic';

const DEFAULT_AUDIT_LIMIT = 100;
const MAX_AUDIT_LIMIT = 200;

export async function GET(req: NextRequest) {
  const guard = await requireErpV2Context(req);
  if (!guard.ok) return guard.response;

  const rawLimit = req.nextUrl.searchParams.get('limit');
  let take = DEFAULT_AUDIT_LIMIT;

  if (rawLimit !== null && rawLimit.trim() !== '') {
    const parsed = Number(rawLimit);
    if (!Number.isInteger(parsed) || parsed < 1) {
      return NextResponse.json(
        { error: 'limit must be a positive integer' },
        { status: 400 }
      );
    }
    take = Math.min(parsed, MAX_AUDIT_LIMIT);
  }

  try {
    const items = await erpDb.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take,
    });
    return NextResponse.json({ items }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return erpV2ServerError('audit.list', err);
  }
}
