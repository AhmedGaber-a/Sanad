// GET /api/instructor/projects?type=SOLO|TEAM
// Practical-project work for the doctor: one row per student per project,
// with the latest submission and the doctor's grade (out of 20).
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstructor, STUDENT_WHERE } from '@/lib/services/instructorAuth';
import { doctorStudentIds } from '@/lib/services/doctorScope';

export const dynamic = 'force-dynamic';

const STUDENT_FIELDS = { id: true, name: true, fullName: true, college: true, academicYear: true } as const;

export async function GET(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;

  const type = new URL(req.url).searchParams.get('type') === 'TEAM' ? 'TEAM' : 'SOLO';
  const scope = await doctorStudentIds(guard.viewer.id);

  if (type === 'SOLO') {
    const subs = await prisma.soloSubmission.findMany({
      where: { user: STUDENT_WHERE },
      select: {
        name: true,
        url: true,
        status: true,
        createdAt: true,
        project: { select: { id: true, title: true } },
        user: { select: STUDENT_FIELDS },
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });

    // Newest first, so the first submission per student per project is the latest.
    const latest = new Map<string, (typeof subs)[number]>();
    for (const s of subs) {
      const k = `${s.project.id}:${s.user.id}`;
      if (!latest.has(k)) latest.set(k, s);
    }
    const items = Array.from(latest.entries());
    const grades = items.length
      ? await prisma.projectGrade.findMany({
          where: { mode: 'SOLO', OR: items.map(([, s]) => ({ projectId: s.project.id, studentId: s.user.id })) },
          select: { projectId: true, studentId: true, grade: true, feedback: true },
        })
      : [];
    const gradeMap = new Map(grades.map((g) => [`${g.projectId}:${g.studentId}`, g]));

    const rows = items.map(([key, s]) => {
      const g = gradeMap.get(key);
      return {
        key,
        mode: 'SOLO' as const,
        project: s.project,
        team: null,
        student: s.user,
        work: { name: s.name, url: s.url, status: s.status, submittedAt: s.createdAt },
        grade: g ? { grade: g.grade, feedback: g.feedback } : null,
      };
    });
    return NextResponse.json({ type, rows: rows.filter((r) => scope.has(r.student.id)) });
  }

  // TEAM: every member of a team that works on a project.
  const members = await prisma.teamMember.findMany({
    where: { user: STUDENT_WHERE, team: { projectId: { not: null } } },
    select: {
      user: { select: STUDENT_FIELDS },
      team: {
        select: {
          id: true,
          name: true,
          project: { select: { id: true, title: true } },
        },
      },
    },
    take: 1000,
  });

  const latest = new Map<string, (typeof members)[number]>();
  for (const m of members) {
    if (!m.team.project) continue;
    const k = `${m.team.project.id}:${m.user.id}`;
    if (!latest.has(k)) latest.set(k, m);
  }
  const items = Array.from(latest.entries());

  // Batch-fetch the latest submission for every unique team in a single query
  const uniqueTeamIds = Array.from(new Set(items.map(([, m]) => m.team.id)));
  const teamSubmissions = uniqueTeamIds.length
    ? await prisma.teamSubmission.findMany({
        where: { teamId: { in: uniqueTeamIds } },
        orderBy: { createdAt: 'desc' },
        select: { teamId: true, url: true, status: true, createdAt: true },
      })
    : [];

  const submissionMap = new Map<string, (typeof teamSubmissions)[number]>();
  for (const sub of teamSubmissions) {
    if (!submissionMap.has(sub.teamId)) {
      submissionMap.set(sub.teamId, sub);
    }
  }

  const grades = items.length
    ? await prisma.projectGrade.findMany({
        where: { mode: 'TEAM', OR: items.map(([, m]) => ({ projectId: m.team.project!.id, studentId: m.user.id })) },
        select: { projectId: true, studentId: true, grade: true, feedback: true },
      })
    : [];
  const gradeMap = new Map(grades.map((g) => [`${g.projectId}:${g.studentId}`, g]));

  const rows = items.map(([key, m]) => {
    const g = gradeMap.get(key);
    const sub = submissionMap.get(m.team.id) ?? null;
    return {
      key,
      mode: 'TEAM' as const,
      project: m.team.project!,
      team: { id: m.team.id, name: m.team.name },
      student: m.user,
      work: { name: null, url: sub?.url ?? null, status: sub?.status ?? null, submittedAt: sub?.createdAt ?? null },
      grade: g ? { grade: g.grade, feedback: g.feedback } : null,
    };
  });
  return NextResponse.json({ type, rows: rows.filter((r) => scope.has(r.student.id)) });
}
