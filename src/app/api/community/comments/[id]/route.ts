// src/app/api/community/comments/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { validateTextContent } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

// Edit a comment's text (author only). Clears the stored Arabic translation,
// because it would no longer match the edited text.
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const validation = validateTextContent(body.text, {
      maxLength: 2000,
      required: true,
      fieldName: 'نص التعليق',
    });
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const comment = await prisma.postComment.findUnique({
      where: { id: params.id },
      select: { id: true, authorId: true },
    });
    if (!comment) {
      return NextResponse.json({ error: 'التعليق غير موجود' }, { status: 404 });
    }
    if (comment.authorId !== authUser.id) {
      return NextResponse.json({ error: 'غير مصرح لك بتعديل هذا التعليق' }, { status: 403 });
    }

    const updated = await prisma.postComment.update({
      where: { id: params.id },
      data: { text: validation.sanitized, textAr: null },
    });

    return NextResponse.json({ success: true, comment: updated });
  } catch (error) {
    console.error('Edit community comment error:', error);
    return NextResponse.json({ error: 'فشل تعديل التعليق' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً' }, { status: 401 });
    }

    const comment = await prisma.postComment.findUnique({
      where: { id: params.id },
    });

    if (!comment) {
      return NextResponse.json({ error: 'التعليق غير موجود' }, { status: 404 });
    }

    // Only the comment author can delete
    if (comment.authorId !== authUser.id) {
      return NextResponse.json({ error: 'غير مصرح لك بحذف هذا التعليق' }, { status: 403 });
    }

    await prisma.postComment.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ success: true, message: 'تم حذف التعليق بنجاح' });
  } catch (error) {
    console.error('Delete community comment error:', error);
    return NextResponse.json({ error: 'فشل حذف التعليق' }, { status: 500 });
  }
}
