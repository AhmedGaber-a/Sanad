// POST /api/erp/community/:id  body: { action: "approve" | "remove", note?: string }
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyErpRequest } from '@/lib/services/erpAuth';
import { logErpAction } from '@/lib/services/points';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  let rawBody = '';
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const erp = await verifyErpRequest(req, {
    allowedModes: ['HMAC', 'STAFF_JWT'],
    rawBody,
  });
  if (!erp) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (erp.role !== 'ADMIN' && erp.role !== 'MODERATOR') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: { action?: unknown; note?: unknown };
  try {
    body = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  if (body.action !== 'approve' && body.action !== 'remove') {
    return NextResponse.json({ error: 'action must be approve or remove' }, { status: 400 });
  }
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) : null;
  const status = body.action === 'approve' ? 'APPROVED' : 'REMOVED';

  const updated = await prisma.post.updateMany({
    where: { id: params.id },
    data: { moderationStatus: status, moderationNote: note },
  });
  if (updated.count === 0) return NextResponse.json({ error: 'Post not found' }, { status: 404 });

  await logErpAction(erp.actor, `community.${body.action}`, params.id, { note });
  return NextResponse.json({ success: true, moderationStatus: status });
}
