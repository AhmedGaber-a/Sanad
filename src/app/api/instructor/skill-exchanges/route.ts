// GET /api/instructor/skill-exchanges?college=...
// Accepted skill swaps between verified students, with the grade (out of 10) each student already has
// and the result of the AI exam each student took on the skill they learned (no questions or answers).
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstructor, STUDENT_WHERE } from '@/lib/services/instructorAuth';
import { swapEvidence } from '@/lib/swapEvidence';
import { doctorStudentIds } from '@/lib/services/doctorScope';

export const dynamic = 'force-dynamic';

const STUDENT_FIELDS = { id: true, name: true, fullName: true, college: true, academicYear: true } as const;

export async function GET(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;

  const college = new URL(req.url).searchParams.get('college') || '';
  const scope = await doctorStudentIds(guard.viewer.id);
  const scopeIds = Array.from(scope);
  if (scopeIds.length === 0) {
    return NextResponse.json({ swaps: [] });
  }

  const swaps = await prisma.skillSwap.findMany({
    where: {
      status: 'ACCEPTED',
      from: STUDENT_WHERE,
      to: STUDENT_WHERE,
      AND: [
        { OR: [{ fromId: { in: scopeIds } }, { toId: { in: scopeIds } }] },
        ...(college ? [{ OR: [{ from: { college } }, { to: { college } }] }] : []),
      ],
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
    take: 200,
  });

  // In a swap, `from` teaches giveSkill to `to`, and `to` teaches takeSkill to `from`.
  // The learner's exam is the SkillEndorsement (teacher -> learner, skill) of that direction.
  const userIds = Array.from(new Set(swaps.flatMap((s) => [s.from.id, s.to.id])));
  const endorsements = userIds.length
    ? await prisma.skillEndorsement.findMany({
        where: { learnerId: { in: scopeIds }, teacherId: { in: userIds } },
        select: { teacherId: true, learnerId: true, skill: true, status: true, score: true, attempts: true },
      })
    : [];
  const norm = (v: string) => v.trim().toLowerCase();
  const findExam = (teacherId: string, learnerId: string, skill: string) => {
    if (!scope.has(learnerId)) return null;
    const e = endorsements.find(
      (x) => x.teacherId === teacherId && x.learnerId === learnerId && norm(x.skill) === norm(skill)
    );
    return e ? { status: e.status, score: e.score, attempts: e.attempts } : null;
  };

  // Shared-room activity: how many items each student wrote (counts only, never the content).
  const rooms = userIds.length
    ? await prisma.collabRoom.findMany({
        where: { userAId: { in: userIds }, userBId: { in: userIds } },
        select: { id: true, userAId: true, userBId: true },
      })
    : [];
  const itemCounts = rooms.length
    ? await prisma.collabItem.groupBy({
        by: ['roomId', 'authorId'],
        where: { roomId: { in: rooms.map((r) => r.id) } },
        _count: { _all: true },
      })
    : [];
  const roomFor = (a: string, b: string) => {
    const [x, y] = [a, b].sort();
    return rooms.find((r) => r.userAId === x && r.userBId === y) ?? null;
  };
  const itemsBy = (roomId: string | undefined, authorId: string) =>
    roomId ? itemCounts.find((c) => c.roomId === roomId && c.authorId === authorId)?._count._all ?? 0 : 0;

  // Expose private grades and exam scores strictly for students inside this instructor's scope.
  const result = swaps.map((s) => {
    const examFrom = findExam(s.to.id, s.from.id, s.takeSkill); // `from` learned takeSkill
    const examTo = findExam(s.from.id, s.to.id, s.giveSkill); // `to` learned giveSkill
    const room = roomFor(s.from.id, s.to.id);
    const roomItems: [number, number] = [itemsBy(room?.id, s.from.id), itemsBy(room?.id, s.to.id)];
    const scopedGrades = s.skillGrades.filter((g) => scope.has(g.studentId));
    return {
      ...s,
      skillGrades: scopedGrades,
      exams: {
        ...(scope.has(s.from.id) ? { [s.from.id]: { skill: s.takeSkill, exam: examFrom } } : {}),
        ...(scope.has(s.to.id) ? { [s.to.id]: { skill: s.giveSkill, exam: examTo } } : {}),
      },
      evidence: {
        ...swapEvidence({ examAttempts: [examFrom?.attempts ?? 0, examTo?.attempts ?? 0], roomItems }),
        roomItems: { [s.from.id]: roomItems[0], [s.to.id]: roomItems[1] },
      },
    };
  });

  return NextResponse.json({ swaps: result });
}
