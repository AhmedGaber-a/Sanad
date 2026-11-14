// GET /api/instructor/skill-exchanges?college=...
// Accepted skill swaps between verified students, with the grade (out of 10) each student already has
// and the result of the AI exam each student took on the skill they learned (no questions or answers).
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstructor, STUDENT_WHERE } from '@/lib/services/instructorAuth';

export const dynamic = 'force-dynamic';

const STUDENT_FIELDS = { id: true, name: true, fullName: true, college: true, academicYear: true } as const;

export async function GET(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;

  const college = new URL(req.url).searchParams.get('college') || '';

  const swaps = await prisma.skillSwap.findMany({
    where: {
      status: 'ACCEPTED',
      from: STUDENT_WHERE,
      to: STUDENT_WHERE,
      ...(college ? { OR: [{ from: { college } }, { to: { college } }] } : {}),
    },
    select: {
      id: true,
      giveSkill: true,
      takeSkill: true,
      createdAt: true,
      from: { select: STUDENT_FIELDS },
      to: { select: STUDENT_FIELDS },
      skillGrades: { select: { studentId: true, grade: true, feedback: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });

  // In a swap, `from` teaches giveSkill to `to`, and `to` teaches takeSkill to `from`.
  // The learner's exam is the SkillEndorsement (teacher -> learner, skill) of that direction.
  const userIds = Array.from(new Set(swaps.flatMap((s) => [s.from.id, s.to.id])));
  const endorsements = userIds.length
    ? await prisma.skillEndorsement.findMany({
        where: { learnerId: { in: userIds }, teacherId: { in: userIds } },
        select: { teacherId: true, learnerId: true, skill: true, status: true, score: true, attempts: true },
      })
    : [];
  const norm = (v: string) => v.trim().toLowerCase();
  const findExam = (teacherId: string, learnerId: string, skill: string) => {
    const e = endorsements.find(
      (x) => x.teacherId === teacherId && x.learnerId === learnerId && norm(x.skill) === norm(skill)
    );
    return e ? { status: e.status, score: e.score, attempts: e.attempts } : null;
  };

  const result = swaps.map((s) => ({
    ...s,
    exams: {
      [s.from.id]: { skill: s.takeSkill, exam: findExam(s.to.id, s.from.id, s.takeSkill) },
      [s.to.id]: { skill: s.giveSkill, exam: findExam(s.from.id, s.to.id, s.giveSkill) },
    },
  }));

  return NextResponse.json({ swaps: result });
}
