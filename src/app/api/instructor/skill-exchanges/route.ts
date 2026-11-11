// GET /api/instructor/skill-exchanges?college=...
// Accepted skill swaps between verified students, with the grade (out of 10) each student already has.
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

  return NextResponse.json({ swaps });
}
