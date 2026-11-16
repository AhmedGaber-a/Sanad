// POST /api/instructor/project-grades
// Body: { projectId, studentId, grade (integer 0-20), feedback? }
// The mode (SOLO or TEAM) is taken from the student's real participation, not from the client.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstructor, STUDENT_WHERE } from '@/lib/services/instructorAuth';
import { doctorStudentIds } from '@/lib/services/doctorScope';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;
  const viewer = guard.viewer;

  const body = await req.json().catch(() => null);
  const projectId = typeof body?.projectId === 'string' ? body.projectId : '';
  const studentId = typeof body?.studentId === 'string' ? body.studentId : '';
  const grade = Number(body?.grade);
  const feedback = typeof body?.feedback === 'string' ? body.feedback.trim().slice(0, 2000) || null : null;

  if (!projectId || !studentId) {
    return NextResponse.json({ error: 'بيانات ناقصة' }, { status: 400 });
  }
  if (!Number.isInteger(grade) || grade < 0 || grade > 20) {
    return NextResponse.json({ error: 'الدرجة لازم تكون رقم من 0 لـ 20' }, { status: 400 });
  }

  const scope = await doctorStudentIds(viewer.id);
  if (!scope.has(studentId)) {
    return NextResponse.json({ error: 'الطالب ده مش في شعبك' }, { status: 403 });
  }

  const student = await prisma.user.findFirst({ where: { id: studentId, ...STUDENT_WHERE }, select: { id: true } });
  if (!student) return NextResponse.json({ error: 'الطالب مش موجود' }, { status: 404 });

  const inTeam = await prisma.teamMember.findFirst({
    where: { userId: studentId, team: { projectId } },
    select: { id: true },
  });
  let mode: 'SOLO' | 'TEAM';
  if (inTeam) {
    mode = 'TEAM';
  } else {
    const solo = await prisma.soloSubmission.findFirst({ where: { userId: studentId, projectId }, select: { id: true } });
    if (!solo) return NextResponse.json({ error: 'الطالب مش مسجل في المشروع ده' }, { status: 400 });
    mode = 'SOLO';
  }

  const saved = await prisma.projectGrade.upsert({
    where: { projectId_studentId: { projectId, studentId } },
    create: { projectId, studentId, doctorId: viewer.id, mode, grade, feedback },
    update: { doctorId: viewer.id, mode, grade, feedback },
    select: { grade: true, feedback: true, mode: true, updatedAt: true },
  });
  return NextResponse.json({ grade: saved });
}
