// GET /api/erp/students?search=&page=&limit= -> { items, total, page, limit }
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { NO_STORE, clampInt, guardErp } from '@/lib/services/erpV2';
import { sanitizeUserText } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = await guardErp(req);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(req.url);
  const search = sanitizeUserText(searchParams.get('search') ?? '').slice(0, 100);
  const page = clampInt(searchParams.get('page'), 1, 1, 10_000);
  const limit = clampInt(searchParams.get('limit'), 20, 1, 100);

  const where = {
    userRole: 'STUDENT' as const,
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' as const } },
            { fullName: { contains: search, mode: 'insensitive' as const } },
            { email: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: { id: true, name: true, fullName: true, email: true, college: true, academicYear: true },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return NextResponse.json({ items: rows, total, page, limit }, { headers: NO_STORE });
}
