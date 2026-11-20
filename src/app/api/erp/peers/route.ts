// GET /api/erp/peers?status=PASSED|FAILED|EXAM_PENDING : skill endorsements for monitoring
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyErpRequest } from '@/lib/services/erpAuth';

export const dynamic = 'force-dynamic';

const ALLOWED_ENDORSEMENT_STATUSES = new Set(['PASSED', 'FAILED', 'EXAM_PENDING']);

export async function GET(req: NextRequest) {
  if (!await verifyErpRequest(req, { allowedModes: ['HMAC', 'STAFF_JWT'] })) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rawStatus = new URL(req.url).searchParams.get('status')?.trim().toUpperCase() || null;
  if (rawStatus && !ALLOWED_ENDORSEMENT_STATUSES.has(rawStatus)) {
    return NextResponse.json(
      { error: 'Invalid status filter. Must be PASSED, FAILED, or EXAM_PENDING' },
      { status: 400 }
    );
  }

  const items = await prisma.skillEndorsement.findMany({
    where: rawStatus ? { status: rawStatus as 'PASSED' | 'FAILED' | 'EXAM_PENDING' } : {},
    select: {
      id: true, skill: true, status: true, score: true, attempts: true, createdAt: true,
      teacher: { select: { id: true, name: true, college: true } },
      learner: { select: { id: true, name: true, college: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  return NextResponse.json({ items });
}
