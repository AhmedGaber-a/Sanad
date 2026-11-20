// POST /api/instructor/project-grades
// Body: { projectId, studentId, grade (integer 0-20), feedback? }
// The mode (SOLO or TEAM) is taken from the student's real participation, not from the client.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstructor, STUDENT_WHERE } from '@/lib/services/instructorAuth';
import { isInstructorAuthorizedForProject } from '@/lib/services/projectAccess';
import { sanitizeUserText } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;
  const viewer = guard.viewer;

  const body = await req.json().catch(() => null);
  const projectId = typeof body?.projectId === 'string' ? body.projectId.trim() : '';
  const studentId = typeof body?.studentId === 'string' ? body.studentId.trim() : '';
  const rawGrade = body?.grade;
  const feedback =
    typeof body?.feedback === 'string'
      ? sanitizeUserText(body.feedback).slice(0, 2000) || null
      : null;

  if (!projectId || !studentId) {
    return NextResponse.json({ error: 'بيانات ناقصة' }, { status: 400 });
  }

  // Strict Evaluation Score Validation (Section 4 & 6):
  // Accept only valid numeric values within 0-20. Reject values below 0 or above 20 with HTTP 400.
  // Reject NaN, Infinity, null, and invalid types without silent clamping.
  if (
    typeof rawGrade !== 'number' ||
    !Number.isFinite(rawGrade) ||
    Number.isNaN(rawGrade) ||
    !Number.isInteger(rawGrade) ||
    rawGrade < 0 ||
    rawGrade > 20
  ) {
    return NextResponse.json({ error: 'الدرجة لازم تكون رقم صحيح من 0 لـ 20' }, { status: 400 });
  }
  const grade = rawGrade;

  // 1. Verify the project exists and belongs to an academic offering assigned to THIS instructor
  const project = await prisma.project.findFirst({
    where: { OR: [{ id: projectId }, { slug: projectId }] },
    select: { id: true, academicOfferingId: true },
  });
  if (!project) {
    return NextResponse.json({ error: 'المشروع غير موجود' }, { status: 404 });
  }

  const ownsProject = await isInstructorAuthorizedForProject(viewer.id, project);
  if (!ownsProject || !project.academicOfferingId) {
    return NextResponse.json(
      { error: 'غير مصرح: هذا المشروع ليس ضمن المقررات المسندة إليك.' },
      { status: 403 }
    );
  }

  // 2. Verify the target student is actively enrolled in THIS project's academic offering
  const enrollment = await prisma.academicEnrollment.findFirst({
    where: {
      studentId,
      offeringId: project.academicOfferingId,
      status: 'ENROLLED',
    },
    select: { id: true },
  });
  if (!enrollment) {
    return NextResponse.json({ error: 'الطالب غير مسجل في مقرر هذا المشروع' }, { status: 403 });
  }

  const student = await prisma.user.findFirst({
    where: { id: studentId, ...STUDENT_WHERE },
    select: { id: true },
  });
  if (!student) return NextResponse.json({ error: 'الطالب مش موجود' }, { status: 404 });

  const inTeam = await prisma.teamMember.findFirst({
    where: { userId: studentId, team: { projectId: project.id } },
    select: { id: true },
  });
  let mode: 'SOLO' | 'TEAM';
  if (inTeam) {
    mode = 'TEAM';
  } else {
    const solo = await prisma.soloSubmission.findFirst({
      where: { userId: studentId, projectId: project.id },
      select: { id: true },
    });
    if (!solo) return NextResponse.json({ error: 'الطالب مش مسجل في المشروع ده' }, { status: 400 });
    mode = 'SOLO';
  }

  const saved = await prisma.projectGrade.upsert({
    where: { projectId_studentId: { projectId: project.id, studentId } },
    create: { projectId: project.id, studentId, doctorId: viewer.id, mode, grade, feedback },
    update: { doctorId: viewer.id, mode, grade, feedback },
    select: { grade: true, feedback: true, mode: true, updatedAt: true },
  });
  return NextResponse.json({ grade: saved });
}
