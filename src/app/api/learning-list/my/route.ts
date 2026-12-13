// src/app/api/learning-list/my/route.ts
// Personal student Learning List management (save/unsave, mark resource completed/incomplete).
// Strictly tracks resource-level learning progress — never GPA or graduation metrics.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { isMissingTableError } from '@/lib/services/learningListService';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const authUser = await getAuthUser(req);
  if (!authUser) {
    return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً' }, { status: 401 });
  }
  if (authUser.userRole !== 'STUDENT') {
    return NextResponse.json({ error: 'قائمة التعلم الشخصية مخصصة لحسابات الطلاب' }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const resourceId = typeof body.resourceId === 'string' ? body.resourceId.trim() : '';
  if (!resourceId) {
    return NextResponse.json({ error: 'معرف المورد مطلوب' }, { status: 400 });
  }

  const completed = typeof body.completed === 'boolean' ? body.completed : undefined;

  try {
    const resource = await prisma.learningResourceItem.findUnique({
      where: { id: resourceId },
      select: { id: true, status: true },
    });
    if (!resource || resource.status !== 'PUBLISHED') {
      return NextResponse.json({ error: 'المورد غير متاح أو غير منشور بعد' }, { status: 404 });
    }

    const entry = await prisma.studentLearningListEntry.upsert({
      where: {
        studentId_resourceId: {
          studentId: authUser.id,
          resourceId,
        },
      },
      create: {
        studentId: authUser.id,
        resourceId,
        completed: completed ?? false,
        completedAt: completed ? new Date() : null,
      },
      update: {
        ...(completed !== undefined
          ? { completed, completedAt: completed ? new Date() : null }
          : {}),
      },
    });

    return NextResponse.json({ success: true, entry });
  } catch (err) {
    if (isMissingTableError(err)) {
      return NextResponse.json(
        { error: 'ميزة قائمة التعلم بانتظار اعتماد ترحيل قاعدة البيانات.', schemaPending: true },
        { status: 503 }
      );
    }
    console.error('Save personal learning list error:', err);
    return NextResponse.json({ error: 'تعذر تحديث قائمتك الشخصية' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const authUser = await getAuthUser(req);
  if (!authUser) {
    return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً' }, { status: 401 });
  }
  if (authUser.userRole !== 'STUDENT') {
    return NextResponse.json({ error: 'غير مصرح' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const resourceId = (searchParams.get('resourceId') || '').trim();
  if (!resourceId) {
    return NextResponse.json({ error: 'resourceId مطلوب' }, { status: 400 });
  }

  try {
    await prisma.studentLearningListEntry.deleteMany({
      where: { studentId: authUser.id, resourceId },
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    if (isMissingTableError(err)) {
      return NextResponse.json(
        { error: 'ميزة قائمة التعلم بانتظار اعتماد ترحيل قاعدة البيانات.', schemaPending: true },
        { status: 503 }
      );
    }
    console.error('Remove personal learning list item error:', err);
    return NextResponse.json({ error: 'تعذر الحذف من قائمتك' }, { status: 500 });
  }
}
