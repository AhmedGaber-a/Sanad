// src/app/api/projects/[id]/submissions/route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { sanitizeSafeUrl } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً لرفع الحل' }, { status: 401 });
    }
    if (authUser.userRole !== 'STUDENT') {
      return NextResponse.json({ error: 'رفع حلول المشاريع مخصص للطلاب فقط' }, { status: 403 });
    }

    const project = await prisma.project.findFirst({
      where: {
        OR: [{ slug: params.id }, { id: params.id }],
      },
    });

    if (!project) {
      return NextResponse.json({ error: 'المشروع غير موجود' }, { status: 404 });
    }

    // Approved Project Visibility & Authorization Enforcement
    if (project.academicOfferingId) {
      if ((project as any).isPublished === false) {
        return NextResponse.json({ error: 'عذراً، هذا المشروع الأكاديمي غير منشور بعد.' }, { status: 403 });
      }
      const isEnrolled = await prisma.academicEnrollment.findFirst({
        where: {
          studentId: authUser.id,
          offeringId: project.academicOfferingId,
          status: 'ENROLLED',
        },
      });
      if (!isEnrolled) {
        return NextResponse.json(
          { error: 'عذراً، رفع الحلول مخصص للطلاب المسجلين رسمياً في هذا المقرر الدراسي.' },
          { status: 403 }
        );
      }
    } else {
      const isPublished = (project as any).isPublished === true;
      const isPublic = (project as any).visibility === 'PUBLIC';
      if (!isPublished || !isPublic) {
        return NextResponse.json(
          { error: 'عذراً، هذا المشروع غير متاح للوصول العام للطلاب.' },
          { status: 403 }
        );
      }
    }

    if (project.type !== 'SOLO') {
      return NextResponse.json(
        { error: 'رفع الملفات الفردية مخصص فقط للمشاريع الفردية (SOLO)' },
        { status: 400 }
      );
    }

    const body = await req.json();
    const { fileName, fileSize, fileType = 'pdf', fileUrl, notes } = body;

    if (!fileName || !fileName.trim()) {
      return NextResponse.json({ error: 'اسم الملف مطلوب' }, { status: 400 });
    }

    const safeUrl = sanitizeSafeUrl(fileUrl);
    if (fileUrl && !safeUrl) {
      return NextResponse.json({ error: 'رابط الملف غير صالح أو يحتوي على بروتوكول غير آمن' }, { status: 400 });
    }

    const submission = await prisma.soloSubmission.create({
      data: {
        projectId: project.id,
        userId: authUser.id,
        name: fileName.trim(),
        size: fileSize || '1.2 MB',
        type: fileType || 'pdf',
        url: safeUrl,
        notes: notes ? notes.trim() : null,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            fullName: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      message: 'تم رفع وتسليم ملف المشروع الفردي بنجاح!',
      submission: {
        id: submission.id,
        name: submission.name,
        size: submission.size,
        type: submission.type,
        url: submission.url,
        notes: submission.notes,
        createdAt: submission.createdAt,
      },
    }, { status: 201 });
  } catch (error) {
    console.error('Solo submission error:', error);
    return NextResponse.json({ error: 'فشل تسليم الملف' }, { status: 500 });
  }
}
