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

  // Security Rule (Section 8): Instructors must never self-assign courses or sections.
  // Assignments are strictly provisioned by administrative authorities or ERP synchronization.
  return NextResponse.json(
    { error: 'غير مصرح بتعيين المقررات ذاتياً. تعيين المقررات والشعب يتم حصراً عبر إدارة الكلية ونظام الربط الرسمي (ERP)' },
    { status: 403 }
  );
}
