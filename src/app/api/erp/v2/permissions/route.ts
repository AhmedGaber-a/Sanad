// GET /api/erp/v2/permissions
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
    const rawStaffEmail = req.nextUrl.searchParams.get('staffEmail');
    const staffEmail = rawStaffEmail ? rawStaffEmail.trim() : '';

    const items = await erpDb.staffPermission.findMany({
      where: staffEmail
        ? { staffEmail: { equals: staffEmail, mode: 'insensitive' } }
        : undefined,
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ items }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return erpV2ServerError('permissions.list', err);
  }
}
