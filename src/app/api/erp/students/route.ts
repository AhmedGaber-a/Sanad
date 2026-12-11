// GET /api/erp/students?search=&page=1&limit=20
import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { verifyErpRequest } from '@/lib/services/erpAuth';

export const dynamic = 'force-dynamic';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_SEARCH_LENGTH = 100;

function parsePositiveIntParam(
  raw: string | null,
  fallback: number,
  name: string
): { ok: true; value: number } | { ok: false; error: string } {
  if (raw === null || raw.trim() === '') {
    return { ok: true, value: fallback };
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) {
    return { ok: false, error: `${name} must be a positive integer` };
  }
  return { ok: true, value: parsed };
}

export async function GET(req: NextRequest) {
  const erp = await verifyErpRequest(req, { allowedModes: ['HMAC', 'STAFF_JWT'] });
  if (!erp) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const searchParams = req.nextUrl?.searchParams ?? new URL(req.url).searchParams;

  const pageParsed = parsePositiveIntParam(searchParams.get('page'), DEFAULT_PAGE, 'page');
  if (!pageParsed.ok) {
    return NextResponse.json({ error: pageParsed.error }, { status: 400 });
  }

  const limitParsed = parsePositiveIntParam(searchParams.get('limit'), DEFAULT_LIMIT, 'limit');
  if (!limitParsed.ok) {
    return NextResponse.json({ error: limitParsed.error }, { status: 400 });
  }

  const page = pageParsed.value;
  const limit = Math.min(limitParsed.value, MAX_LIMIT);
  const skip = (page - 1) * limit;
  const search = (searchParams.get('search') || '').trim().slice(0, MAX_SEARCH_LENGTH);

  const where: Prisma.UserWhereInput = {
    userRole: 'STUDENT',
    ...(search
      ? {
          OR: [
            { fullName: { contains: search, mode: 'insensitive' } },
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { college: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  try {
    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          fullName: true,
          email: true,
          college: true,
          academicYear: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    return NextResponse.json(
      { items, total, page, limit },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (err) {
    const code = (err as { code?: string })?.code;
    console.error('[ERP] students.list failed:', code || 'INTERNAL_ERROR');
    return NextResponse.json({ error: 'Failed to fetch students' }, { status: 500 });
  }
}
