// src/app/api/erp/v2/learning-list/unlock/route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyErpRequest } from '@/lib/services/erpAuth';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const erp = await verifyErpRequest(req, { allowedModes: ['HMAC', 'STAFF_JWT'], rawBody });
  if (!erp) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { studentId?: string; lessonId?: string } = {};
  try {
    body = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const studentId = typeof body.studentId === 'string' ? body.studentId.trim() : '';
  if (!studentId) {
    return NextResponse.json({ error: 'studentId is required' }, { status: 400 });
  }

  const lessonId = typeof body.lessonId === 'string' && body.lessonId.trim() ? body.lessonId.trim() : null;

  const updated = await prisma.learningLessonProgress.updateMany({
    where: {
      studentId,
      isLocked: true,
      ...(lessonId ? { lessonId } : {}),
    },
    data: {
      isLocked: false,
      cheatingLockCount: 1, // one final chance remaining
    },
  });

  return NextResponse.json({
    unlockedCount: updated.count,
    message:
      updated.count > 0
        ? 'تم فتح قفل الدرس للطالب لمرة واحدة أخيرة.'
        : 'لا توجد دروس مغلقة حالياً لهذا الطالب.',
  });
}
