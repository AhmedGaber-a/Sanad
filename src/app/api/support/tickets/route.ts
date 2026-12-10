// POST /api/support/tickets { subject, description } -> ticket   (signed-in student)
// GET  /api/support/tickets                              -> { items } the caller's own tickets
// Tickets are triaged by company staff in the ERP (/api/erp/v2/tickets).
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { checkRateLimit, rateLimitResponse } from '@/lib/services/rateLimit';
import { sanitizeUserText } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

const select = { id: true, subject: true, description: true, status: true, createdAt: true } as const;

export async function GET(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rows = await prisma.supportTicket.findMany({
    where: { studentEmail: user.email },
    select,
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  return NextResponse.json(
    { items: rows.map((t) => ({ ...t, createdAt: t.createdAt.toISOString() })) },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rl = await checkRateLimit({ scope: 'support:ticket:user', key: user.id, limit: 5, windowSeconds: 3600 });
  if (!rl.allowed) return rateLimitResponse(rl.retryAfter);

  const body = await req.json().catch(() => ({}));
  const subject = sanitizeUserText(body?.subject).slice(0, 150);
  const description = sanitizeUserText(body?.description).slice(0, 3000);
  if (subject.length < 3) return NextResponse.json({ error: 'العنوان قصير جداً' }, { status: 400 });
  if (description.length < 10) return NextResponse.json({ error: 'اكتب تفاصيل المشكلة (10 أحرف على الأقل)' }, { status: 400 });

  const ticket = await prisma.supportTicket.create({
    data: { subject, description, studentEmail: user.email },
    select,
  });
  return NextResponse.json({ ...ticket, createdAt: ticket.createdAt.toISOString() }, { status: 201 });
}
