// GET /api/erp/community?status=PENDING|REMOVED|APPROVED
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyErpRequest } from '@/lib/services/erpAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const erp = await verifyErpRequest(req, { allowedModes: ['HMAC', 'STAFF_JWT'] });
  if (!erp) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const status = (searchParams.get('status') || 'PENDING').toUpperCase();
  if (!['PENDING', 'REMOVED', 'APPROVED'].includes(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }

  const posts = await prisma.post.findMany({
    where: { moderationStatus: status as 'PENDING' | 'REMOVED' | 'APPROVED' },
    select: {
      id: true,
      content: true,
      mediaType: true,
      moderationNote: true,
      createdAt: true,
      // No email here: moderation needs the post and the student's name, not personal contact details.
      author: { select: { id: true, name: true, college: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return NextResponse.json(
    { items: posts },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}
