// src/app/api/erp/v2/courses/route.ts
// GET /api/erp/v2/courses?search=&department=
// Lists academic courses with their unique course identifier code (رقم معرف المادة)
// and active course offerings so Company ERP staff can link practical cases directly
// to a course without typing raw database IDs.
import { NextRequest, NextResponse } from 'next/server';
import { verifyErpRequest } from '@/lib/services/erpAuth';
import { listErpCoursesWithOfferings } from '@/lib/services/academicData';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const erp = await verifyErpRequest(req, { allowedModes: ['HMAC', 'STAFF_JWT'] });
  if (!erp) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const search = (searchParams.get('search') || '').trim().slice(0, 120);
  const department = (searchParams.get('department') || '').trim().slice(0, 40);

  try {
    const items = await listErpCoursesWithOfferings({
      search: search || undefined,
      department: department || undefined,
    });

    return NextResponse.json(
      { items, total: items.length },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (err) {
    const code = (err as { code?: string })?.code;
    console.error('[ERP v2] courses.list failed:', code || 'INTERNAL_ERROR');
    return NextResponse.json({ error: 'Failed to load courses' }, { status: 500 });
  }
}
