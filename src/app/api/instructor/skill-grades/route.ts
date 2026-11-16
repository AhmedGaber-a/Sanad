// POST /api/instructor/skill-grades
// Body: { swapId, studentId, grade (integer 0-10), feedback? }
// studentId must be one of the two students in an accepted swap.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstructor } from '@/lib/services/instructorAuth';
import { doctorStudentIds } from '@/lib/services/doctorScope';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;
  const viewer = guard.viewer;

  const body = await req.json().catch(() => null);
  const swapId = typeof body?.swapId === 'string' ? body.swapId : '';
  const studentId = typeof body?.studentId === 'string' ? body.studentId : '';
  const grade = Number(body?.grade);
  const feedback = typeof body?.feedback === 'string' ? body.feedback.trim().slice(0, 2000) || null : null;

  if (!swapId || !studentId) {
    return NextResponse.json({ error: 'بيانات ناقصة' }, { status: 400 });
  }
  if (!Number.isInteger(grade) || grade < 0 || grade > 10) {
    return NextResponse.json({ error: 'الدرجة لازم تكون رقم من 0 لـ 10' }, { status: 400 });
  }

  const scope = await doctorStudentIds(viewer.id);
  if (!scope.has(studentId)) {
    return NextResponse.json({ error: 'الطالب ده مش في شعبك' }, { status: 403 });
  }

  const swap = await prisma.skillSwap.findUnique({
    where: { id: swapId },
    select: { status: true, fromId: true, toId: true },
  });
  if (!swap || swap.status !== 'ACCEPTED') {
    return NextResponse.json({ error: 'التبادل ده مش موجود أو لسه متقبلش' }, { status: 404 });
  }
  if (studentId !== swap.fromId && studentId !== swap.toId) {
    return NextResponse.json({ error: 'الطالب ده مش طرف في التبادل' }, { status: 400 });
  }

  const saved = await prisma.skillExchangeGrade.upsert({
    where: { swapId_studentId: { swapId, studentId } },
    create: { swapId, studentId, doctorId: viewer.id, grade, feedback },
    update: { doctorId: viewer.id, grade, feedback },
    select: { studentId: true, grade: true, feedback: true, updatedAt: true },
  });
  return NextResponse.json({ grade: saved });
}
