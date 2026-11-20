// src/app/api/projects/[id]/submissions/route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { authorizeStudentForProjectDb } from '@/lib/services/projectAccess';
import { sanitizeSafeUrl, sanitizeUserText } from '@/lib/utils/sanitize';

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
      select: {
        id: true,
        academicOfferingId: true,
        isPublished: true,
        visibility: true,
        type: true,
      },
    });

    if (!project) {
      return NextResponse.json({ error: 'المشروع غير موجود' }, { status: 404 });
    }

    // Fail-closed project visibility & enrollment authorization (F-10)
    const authCheck = await authorizeStudentForProjectDb(authUser, project);
    if (!authCheck.allowed) {
      return NextResponse.json(
        { error: authCheck.error || 'عذراً، غير مصرح لك برفع حلول لهذا المشروع.' },
        { status: authCheck.status }
      );
    }

    if (project.type !== 'SOLO') {
      return NextResponse.json(
        { error: 'رفع الملفات الفردية مخصص فقط للمشاريع الفردية (SOLO)' },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { fileName, fileSize, fileType = 'pdf', fileUrl, notes } = body;

    if (typeof fileName !== 'string' || !fileName.trim()) {
      return NextResponse.json({ error: 'اسم الملف مطلوب' }, { status: 400 });
    }
    const cleanFileName = fileName.trim().replace(/[\\/\0]/g, '_').slice(0, 200);

    let safeUrl: string | null = null;
    if (fileUrl !== undefined && fileUrl !== null && fileUrl !== '') {
      safeUrl = sanitizeSafeUrl(fileUrl);
      if (!safeUrl) {
        return NextResponse.json({ error: 'رابط الملف غير صالح أو يحتوي على بروتوكول غير آمن' }, { status: 400 });
      }
    }

    const safeNotes = typeof notes === 'string' && notes.trim()
      ? sanitizeUserText(notes).slice(0, 4000)
      : null;

    const submission = await prisma.soloSubmission.create({
      data: {
        projectId: project.id,
        userId: authUser.id,
        name: cleanFileName,
        size: typeof fileSize === 'string' && fileSize.trim() ? fileSize.trim().slice(0, 40) : '0 KB',
        type: typeof fileType === 'string' && fileType.trim() ? fileType.trim().slice(0, 20) : 'pdf',
        url: safeUrl,
        notes: safeNotes,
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
