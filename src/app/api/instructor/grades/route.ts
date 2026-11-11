// POST /api/instructor/grades
// body: { taskId, studentId, grade: 0-100 | null, feedback?: string }
// Only the instructor who opened the task can grade it. grade null clears the grade but keeps the note.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstructor, STUDENT_WHERE } from '@/lib/services/instructorAuth';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;
  const { viewer } = guard;

  const body = await req.json().catch(() => ({}));
  const taskId = typeof body.taskId === 'string' ? body.taskId : '';
  const studentId = typeof body.studentId === 'string' ? body.studentId : '';
  const feedback = typeof body.feedback === 'string' ? body.feedback.trim().slice(0, 2000) : null;
  const grade = body.grade === null || body.grade === undefined || body.grade === '' ? null : Number(body.grade);

  if (!taskId || !studentId) {
    return NextResponse.json({ error: 'taskId وstudentId مطلوبين' }, { status: 400 });
  }
  if (grade !== null && (!Number.isInteger(grade) || grade < 0 || grade > 100)) {
    return NextResponse.json({ error: 'الدرجة لازم تكون رقم صحيح من 0 لـ100' }, { status: 400 });
  }

  const task = await prisma.courseworkTask.findUnique({ where: { id: taskId } });
  if (!task) return NextResponse.json({ error: 'المهمة غير موجودة' }, { status: 404 });
  if (task.instructorId !== viewer.id) {
    return NextResponse.json({ error: 'ممكن تقيّم مهامك بس' }, { status: 403 });
  }

  const student = await prisma.user.findFirst({
    where: { id: studentId, ...STUDENT_WHERE, ...(task.college ? { college: task.college } : {}) },
    select: { id: true },
  });
  if (!student) {
    return NextResponse.json({ error: 'الطالب ده مش ضمن المهمة' }, { status: 400 });
  }

  const saved = await prisma.courseworkGrade.upsert({
    where: { taskId_studentId: { taskId, studentId } },
    create: { taskId, studentId, grade, feedback },
    update: { grade, feedback },
  });

  if (grade !== null) {
    await prisma.notification.create({
      data: {
        userId: studentId,
        senderId: viewer.id,
        category: 'practical',
        title: 'تم تقييمك في مهمة',
        message: `${task.title}: الدرجة ${grade} من 100`,
        messageAr: `${task.title}: الدرجة ${grade} من 100`,
        actionUrl: '/practical',
      },
    });
  }

  return NextResponse.json({ grade: saved });
}
