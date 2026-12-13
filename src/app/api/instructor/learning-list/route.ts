// src/app/api/instructor/learning-list/route.ts
// Instructor Learning List endpoint:
// - GET: view published resources + instructor's own submitted recommendations + assigned courses
// - POST: recommend/submit an academic learning resource into IN_REVIEW (never alters company-owned items)
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstructor } from '@/lib/services/instructorAuth';
import { getInstructorOfferings, resolveCourseCode } from '@/lib/services/academicData';
import {
  isMissingTableError,
  LEARNING_CATEGORIES,
  parseLearningResourcePayload,
} from '@/lib/services/learningListService';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;

  const offerings = await getInstructorOfferings(guard.viewer.id);
  const assignedCourses = offerings.map((off) => ({
    offeringId: off.id,
    courseCode: resolveCourseCode(off.course, off.academicYear),
    courseName: off.course.nameAr,
    academicYear: off.academicYear,
    term: off.term,
    projects: off.projects,
  }));

  try {
    const items = await prisma.learningResourceItem.findMany({
      where: {
        OR: [
          { status: 'PUBLISHED' },
          { ownerType: 'INSTRUCTOR', createdByActor: guard.viewer.email },
        ],
      },
      orderBy: [{ createdAt: 'desc' }],
      take: 150,
    });

    return NextResponse.json(
      {
        items,
        assignedCourses,
        categories: LEARNING_CATEGORIES,
        schemaPending: false,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (err) {
    if (isMissingTableError(err)) {
      return NextResponse.json(
        {
          items: [],
          assignedCourses,
          categories: LEARNING_CATEGORIES,
          schemaPending: true,
        },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }
    console.error('Instructor learning list GET failed:', err);
    return NextResponse.json({ error: 'تعذر تحميل قائمة التعلم' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;

  const body = await req.json().catch(() => ({}));
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'بيانات غير صالحة' }, { status: 400 });
  }

  const parsed = parseLearningResourcePayload(body as Record<string, unknown>);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  // Verify instructor only links to their own assigned offering/project/course if specified
  if (parsed.data.academicOfferingId) {
    const owned = await prisma.academicOffering.findFirst({
      where: { id: parsed.data.academicOfferingId, instructorId: guard.viewer.id },
      select: { id: true, academicYear: true, course: { select: { code: true, nameAr: true, department: true } } },
    });
    if (!owned) {
      return NextResponse.json(
        { error: 'غير مصرح: يمكنك فقط ربط الموارد بمقرراتك المسندة إليك' },
        { status: 403 }
      );
    }
    if (!parsed.data.courseCode) {
      parsed.data.courseCode = resolveCourseCode(owned.course, owned.academicYear);
    }
  }

  if (parsed.data.projectId) {
    const ownedProject = await prisma.project.findFirst({
      where: {
        id: parsed.data.projectId,
        academicOffering: { instructorId: guard.viewer.id },
      },
      select: {
        id: true,
        academicOfferingId: true,
        academicOffering: {
          select: {
            academicYear: true,
            course: { select: { code: true, nameAr: true, department: true } },
          },
        },
      },
    });
    if (
      !ownedProject ||
      (parsed.data.academicOfferingId &&
        ownedProject.academicOfferingId !== parsed.data.academicOfferingId)
    ) {
      return NextResponse.json(
        { error: 'غير مصرح: يمكنك فقط ربط الموارد بمشروعات مقرراتك المسندة إليك' },
        { status: 403 }
      );
    }
    if (!parsed.data.academicOfferingId && ownedProject.academicOfferingId) {
      parsed.data.academicOfferingId = ownedProject.academicOfferingId;
    }
    if (!parsed.data.courseCode && ownedProject.academicOffering?.course) {
      parsed.data.courseCode = resolveCourseCode(
        ownedProject.academicOffering.course,
        ownedProject.academicOffering.academicYear
      );
    }
  }

  if (!parsed.data.academicOfferingId && parsed.data.courseCode) {
    const ownedOfferings = await prisma.academicOffering.findMany({
      where: { instructorId: guard.viewer.id },
      select: {
        id: true,
        academicYear: true,
        course: { select: { code: true, nameAr: true, department: true } },
      },
    });
    const normalizedTarget = parsed.data.courseCode.trim().toUpperCase();
    const matched = ownedOfferings.find(
      (off) =>
        (resolveCourseCode(off.course, off.academicYear) || '').toUpperCase() ===
        normalizedTarget
    );
    if (!matched) {
      return NextResponse.json(
        { error: 'غير مصرح: يمكنك فقط ربط الموارد بمقرراتك المسندة إليك' },
        { status: 403 }
      );
    }
    parsed.data.academicOfferingId = matched.id;
  }

  try {
    // Instructor submissions enter IN_REVIEW (cannot bypass review/publication step)
    const item = await prisma.learningResourceItem.create({
      data: {
        ...parsed.data,
        status: 'IN_REVIEW',
        ownerType: 'INSTRUCTOR',
        createdByActor: guard.viewer.email,
      },
    });
    return NextResponse.json({ success: true, item }, { status: 201 });
  } catch (err) {
    if (isMissingTableError(err)) {
      return NextResponse.json(
        { error: 'ميزة قائمة التعلم بانتظار اعتماد ترحيل قاعدة البيانات.', schemaPending: true },
        { status: 503 }
      );
    }
    console.error('Instructor learning list POST failed:', err);
    return NextResponse.json({ error: 'تعذر إرسال التوصية التعليمية' }, { status: 500 });
  }
}
