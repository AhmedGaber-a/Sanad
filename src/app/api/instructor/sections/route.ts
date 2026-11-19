// GET  /api/instructor/sections : the logged-in doctor's teaching sections
// POST /api/instructor/sections : body { dept, academicYear, term, courseName, groupName }
//   The course must be in the plan (src/lib/data/courses.ts). One row per course, year, term and group.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstructor } from '@/lib/services/instructorAuth';
import { COURSES } from '@/lib/data/courses';

export const dynamic = 'force-dynamic';

const SECTION_SELECT = {
  id: true,
  dept: true,
  academicYear: true,
  term: true,
  courseName: true,
  groupName: true,
} as const;

export async function GET(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;

  const sections = await prisma.section.findMany({
    where: { doctorId: guard.viewer.id },
    select: SECTION_SELECT,
    orderBy: [{ academicYear: 'asc' }, { term: 'asc' }, { courseName: 'asc' }, { groupName: 'asc' }],
  });
  return NextResponse.json({ sections });
}

export async function POST(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;

  const body = await req.json().catch(() => null);
  const dept = typeof body?.dept === 'string' ? body.dept : '';
  const academicYear = Number(body?.academicYear);
  const term = Number(body?.term);
  const courseName = typeof body?.courseName === 'string' ? body.courseName.trim() : '';
  const groupName = typeof body?.groupName === 'string' ? body.groupName.trim().slice(0, 40) : '';

  const inPlan = COURSES.some(
    (c) => c.dept === dept && c.year === academicYear && c.term === term && c.nameAr === courseName
  );
  if (!inPlan) return NextResponse.json({ error: 'المقرر ده مش في الخطة' }, { status: 400 });
  if (!groupName) return NextResponse.json({ error: 'اكتبي اسم الشعبة' }, { status: 400 });

  try {
    const section = await prisma.section.create({
      data: { dept, academicYear, term, courseName, groupName, doctorId: guard.viewer.id },
      select: SECTION_SELECT,
    });
    return NextResponse.json({ section }, { status: 201 });
  } catch (error) {
    if ((error as { code?: string }).code === 'P2002') {
      return NextResponse.json({ error: 'الشعبة دي موجودة قبل كده، اختاري اسم تاني' }, { status: 409 });
    }
    throw error;
  }
}
