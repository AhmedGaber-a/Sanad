// GET /api/instructor/tasks/:id -> the task and every student in scope, with their work and current grade.
// Work shown per kind:
//   CASE           -> the student's latest solo submission for the linked practical case
//   PROJECT        -> their team's latest submission for the linked project
//   SKILL_EXCHANGE -> skills they passed through a skill exchange
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstructor, STUDENT_WHERE } from '@/lib/services/instructorAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;
  const { viewer } = guard;

  const task = await prisma.courseworkTask.findUnique({
    where: { id: params.id },
    include: { project: { select: { id: true, title: true } } },
  });
  if (!task) return NextResponse.json({ error: 'المهمة غير موجودة' }, { status: 404 });
  if (viewer.userRole !== 'ADMIN' && task.instructorId !== viewer.id) {
    return NextResponse.json({ error: 'ده مش من مهامك' }, { status: 403 });
  }

  const students = await prisma.user.findMany({
    where: { ...STUDENT_WHERE, ...(task.college ? { college: task.college } : {}) },
    select: {
      id: true,
      name: true,
      fullName: true,
      college: true,
      academicYear: true,
      courseworkGrades: { where: { taskId: task.id }, select: { grade: true, feedback: true } },
    },
    orderBy: { name: 'asc' },
    take: 1000,
  });
  const ids = students.map((s) => s.id);

  // Work per student, depending on the task kind.
  const work = new Map<string, { label: string; status: string; grade: number | null }>();

  if (task.kind === 'CASE' && task.projectId && ids.length) {
    const subs = await prisma.soloSubmission.findMany({
      where: { projectId: task.projectId, userId: { in: ids } },
      select: { userId: true, name: true, status: true, grade: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    for (const s of subs) {
      if (!work.has(s.userId)) work.set(s.userId, { label: s.name, status: s.status, grade: s.grade });
    }
  }

  if (task.kind === 'PROJECT' && task.projectId && ids.length) {
    const memberships = await prisma.teamMember.findMany({
      where: { userId: { in: ids }, team: { projectId: task.projectId } },
      select: {
        userId: true,
        team: {
          select: {
            name: true,
            submissions: { orderBy: { createdAt: 'desc' }, take: 1, select: { status: true, grade: true } },
          },
        },
      },
    });
    for (const m of memberships) {
      const latest = m.team.submissions[0];
      work.set(m.userId, {
        label: m.team.name,
        status: latest?.status ?? 'NONE',
        grade: latest?.grade ?? null,
      });
    }
  }

  if (task.kind === 'SKILL_EXCHANGE' && ids.length) {
    const passed = await prisma.skillEndorsement.findMany({
      where: { learnerId: { in: ids }, status: 'PASSED' },
      select: { learnerId: true, skill: true, score: true },
    });
    const bySkill = new Map<string, string[]>();
    for (const p of passed) {
      bySkill.set(p.learnerId, [...(bySkill.get(p.learnerId) ?? []), `${p.skill}${p.score != null ? ` (${p.score}%)` : ''}`]);
    }
    for (const [userId, skills] of bySkill) {
      work.set(userId, { label: skills.join('، '), status: 'PASSED', grade: null });
    }
  }

  return NextResponse.json({
    task: {
      id: task.id,
      title: task.title,
      description: task.description,
      kind: task.kind,
      college: task.college,
      dueDate: task.dueDate,
      project: task.project,
    },
    students: students.map((s) => {
      const grade = s.courseworkGrades[0];
      const w = work.get(s.id);
      return {
        id: s.id,
        name: s.name,
        fullName: s.fullName,
        college: s.college,
        academicYear: s.academicYear,
        work: w ?? null,
        grade: grade?.grade ?? null,
        feedback: grade?.feedback ?? null,
      };
    }),
  });
}
