// src/app/api/learning-list/lessons/[lessonId]/suggestions/route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  { params }: { params: { lessonId: string } }
) {
  try {
    const items = await prisma.learningLessonSuggestion.findMany({
      where: { lessonId: params.lessonId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        student: { select: { id: true, fullName: true } },
      },
    });
    return NextResponse.json({
      items: items.map((s) => ({
        id: s.id,
        lessonId: s.lessonId,
        content: s.content,
        createdAt: s.createdAt,
        studentName: s.student.fullName,
      })),
    });
  } catch (err) {
    console.error('[learning-list] suggestions.GET failed:', err);
    return NextResponse.json({ error: 'تعذر تحميل الاقتراحات' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { lessonId: string } }
) {
  const authUser = await getAuthUser(req);
  if (!authUser) {
    return NextResponse.json({ error: 'يجب تسجيل الدخول لإرسال اقتراح' }, { status: 401 });
  }

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'بيانات غير صالحة' }, { status: 400 });
  }

  const content = typeof body.content === 'string' ? body.content.trim() : '';
  if (!content) {
    return NextResponse.json({ error: 'اكتب اقتراحك أولاً' }, { status: 400 });
  }
  if (content.length > 2000) {
    return NextResponse.json({ error: 'الاقتراح طويل جداً (الحد الأقصى 2000 حرف)' }, { status: 400 });
  }

  try {
    const created = await prisma.learningLessonSuggestion.create({
      data: {
        lessonId: params.lessonId,
        studentId: authUser.id,
        content,
      },
      include: {
        student: { select: { id: true, fullName: true } },
      },
    });
    return NextResponse.json(
      {
        item: {
          id: created.id,
          lessonId: created.lessonId,
          content: created.content,
          createdAt: created.createdAt,
          studentName: created.student.fullName,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[learning-list] suggestions.POST failed:', err);
    return NextResponse.json({ error: 'تعذر حفظ الاقتراح' }, { status: 500 });
  }
}
