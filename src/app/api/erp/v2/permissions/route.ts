// GET /api/erp/v2/permissions?staffEmail= -> { items: [{ staffEmail, role, permissions }] }
// ADMIN (and the trusted HMAC gateway) see every active staff member. Other staff only see themselves.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { NO_STORE, ROLE_PERMISSIONS, guardErp, type ErpRole } from '@/lib/services/erpV2';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = await guardErp(req);
  if (!guard.ok) return guard.response;
  const { erp } = guard;

  const requested = new URL(req.url).searchParams.get('staffEmail')?.toLowerCase().trim();
  const seesAll = erp.mode === 'HMAC' || erp.role === 'ADMIN';
  const email = seesAll ? requested : erp.actor.toLowerCase();

  const staff = await prisma.erpStaff.findMany({
    where: { active: true, ...(email ? { email } : {}) },
    select: { email: true, role: true },
    orderBy: { email: 'asc' },
    take: 200,
  });

  const items = staff.map((s) => ({
    staffEmail: s.email,
    role: s.role,
    permissions: ROLE_PERMISSIONS[s.role as ErpRole] ?? [],
  }));
  return NextResponse.json({ items }, { headers: NO_STORE });
}
