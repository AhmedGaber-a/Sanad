// src/app/api/tickets/route.ts
import { NextRequest, NextResponse } from 'next/server';
import erpDb from '@/lib/erp/db';
import { getAuthUser } from '@/lib/services/authService';
import { sanitizeUserText } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const authUser = await getAuthUser(req);
  if (!authUser) {
    return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً' }, { status: 401 });
  }

  const items = await erpDb.contactTicket.findMany({
    where: { studentId: authUser.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const authUser = await getAuthUser(req);
  if (!authUser) {
    return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const subject = sanitizeUserText(body.subject).slice(0, 300).trim();
  if (!subject) {
    return NextResponse.json({ error: 'اكتب موضوع التذكرة أو المشكلة أولاً' }, { status: 400 });
  }

  const ticket = await erpDb.contactTicket.create({
    data: {
      studentId: authUser.id,
      subject,
      status: 'OPEN',
    },
  });

  return NextResponse.json({ ticket }, { status: 201 });
}
