// GET  /api/instructor/tasks            -> the instructor's tasks with grading progress
// POST /api/instructor/tasks            -> create a task { title, description?, kind, projectId?, college?, dueDate? }
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstructor, STUDENT_WHERE } from '@/lib/services/instructorAuth';

export const dynamic = 'force-dynamic';

const KINDS = ['PROJECT', 'CASE', 'SKILL_EXCHANGE'] as const;
type Kind = (typeof KINDS)[number];

export async function GET(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;
  const { viewer } = guard;

  const tasks = await prisma.courseworkTask.findMany({
    // ADMIN sees every task; an instructor sees only their own.
    where: viewer.userRole === 'ADMIN' ? {} : { instructorId: viewer.id },
    include: {
      project: { select: { id: true, title: true } },
      _count: { select: { grades: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  return NextResponse.json({
    tasks: tasks.map((t) => ({
      id: t.id,
      title: t.title,
      description: t.description,
      kind: t.kind,
      college: t.college,
      dueDate: t.dueDate,
      createdAt: t.createdAt,
      project: t.project,
      gradedCount: t._count.grades,
    })),
  });
}

export async function POST(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;
  const { viewer } = guard;

  const body = await req.json().catch(() => ({}));
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 4000) : null;
  const kind = body.kind as Kind;
  const college = typeof body.college === 'string' && body.college.trim() ? body.college.trim().slice(0, 120) : null;
  const projectId = typeof body.projectId === 'string' && body.projectId ? body.projectId : null;
  const dueDate = body.dueDate ? new Date(body.dueDate) : null;

  if (title.length < 3 || title.length > 150) {
    return NextResponse.json({ error: 'عنوان المهمة لازم يكون بين 3 و150 حرف' }, { status: 400 });
  }
  if (!KINDS.includes(kind)) {
    return NextResponse.json({ error: 'نوع المهمة غير صحيح' }, { status: 400 });
  }
  if ((kind === 'PROJECT' || kind === 'CASE') && !projectId) {
    return NextResponse.json({ error: 'المشروع أو الحالة العملية لازم تتحدد' }, { status: 400 });
  }
  if (dueDate && Number.isNaN(dueDate.getTime())) {
    return NextResponse.json({ error: 'تاريخ التسليم غير صحيح' }, { status: 400 });
  }
  if (projectId) {
    const project = await prisma.project.findUnique({ where: { id: projectId }, select: { id: true } });
    if (!project) return NextResponse.json({ error: 'المشروع غير موجود' }, { status: 404 });
  }

  const task = await prisma.courseworkTask.create({
    data: {
      instructorId: viewer.id,
      title,
      description,
      kind,
      college,
      projectId: kind === 'SKILL_EXCHANGE' ? null : projectId,
      dueDate,
    },
  });

  // Let the matching students know a task was opened for them (one notification per student).
  const students = await prisma.user.findMany({
    where: { ...STUDENT_WHERE, ...(college ? { college } : {}) },
    select: { id: true },
    take: 2000,
  });
  if (students.length) {
    await prisma.notification.createMany({
      data: students.map((s) => ({
        userId: s.id,
        senderId: viewer.id,
        category: 'practical',
        title: 'مهمة جديدة من الدكتور',
        message: `اتفتحت مهمة جديدة: ${title}`,
        messageAr: `اتفتحت مهمة جديدة: ${title}`,
        actionUrl: '/practical',
      })),
    });
  }

  return NextResponse.json({ task }, { status: 201 });
}
