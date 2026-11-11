// GET /api/instructor/skill-exchanges?college=...
// Skill exchanges between students (teacher -> learner, with the AI exam result).
// Instructors see who exchanged which skill and the score, so they can grade it as coursework.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstructor, STUDENT_WHERE } from '@/lib/services/instructorAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;

  const college = new URL(req.url).searchParams.get('college') || '';

  const exchanges = await prisma.skillEndorsement.findMany({
    where: {
      learner: { ...STUDENT_WHERE, ...(college ? { college } : {}) },
    },
    select: {
      id: true,
      skill: true,
      status: true,
      score: true,
      attempts: true,
      updatedAt: true,
      teacher: { select: { id: true, name: true, college: true } },
      learner: { select: { id: true, name: true, college: true } },
    },
    orderBy: { updatedAt: 'desc' },
    take: 300,
  });

  return NextResponse.json({ exchanges });
}
