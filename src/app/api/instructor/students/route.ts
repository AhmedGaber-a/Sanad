// src/app/api/instructor/students/route.ts
// What an instructor sees: students' completed projects and approved practical cases.
// No emails, no passwords, no private messages. Instructors cannot change grades or points here.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstructor } from '@/lib/services/instructorAuth';
import { doctorStudentIds } from '@/lib/services/doctorScope';
import { getInstructorOfferingIds } from '@/lib/services/projectAccess';

export const dynamic = 'force-dynamic';

// Fallback when universityId is not filled yet: the number before a university email, e.g. 620230128@fa-hists.edu.eg
const UNIVERSITY_EMAIL = /^(\d{5,})@fa-hists\.edu\.eg$/i;

function studentNumber(universityId: string | null, email: string): string | null {
  if (universityId) return universityId;
  const m = email.match(UNIVERSITY_EMAIL);
  return m ? m[1] : null;
}

export async function GET(req: NextRequest) {
  try {
    const guard = await requireInstructor(req);
    if (guard.error) return guard.error;
    const viewer = guard.viewer;

    const college = new URL(req.url).searchParams.get('college') || '';

    const [scope, instructorOfferingIds] = await Promise.all([
      doctorStudentIds(viewer.id),
      getInstructorOfferingIds(viewer.id),
    ]);
    if (scope.size === 0 || instructorOfferingIds.length === 0) {
      return NextResponse.json({ students: [] });
    }

    const students = await prisma.user.findMany({
      where: {
        id: { in: Array.from(scope) },
        isVerified: true,
        userRole: 'STUDENT',
        ...(college ? { college } : {}),
      },
      select: {
        id: true,
        name: true,
        fullName: true,
        email: true,
        universityId: true,
        college: true,
        academicYear: true,
        specialty: true,
        points: true,
        platformProjects: {
          select: { id: true, title: true, domain: true, grade: true, completedDate: true },
          orderBy: { createdAt: 'desc' },
        },
        soloSubmissions: {
          where: {
            status: 'APPROVED',
            project: { academicOfferingId: { in: instructorOfferingIds } },
          },
          select: { id: true, name: true, grade: true, reviewedAt: true, project: { select: { title: true } } },
          orderBy: { reviewedAt: 'desc' },
        },
      },
      orderBy: { points: 'desc' },
      take: 200,
    });

    return NextResponse.json({
      students: students.map((s) => ({
        id: s.id,
        name: s.name,
        fullName: s.fullName,
        universityId: studentNumber(s.universityId, s.email),
        college: s.college,
        academicYear: s.academicYear,
        specialty: s.specialty,
        points: s.points,
        projects: s.platformProjects,
        approvedCases: s.soloSubmissions.map((c) => ({
          id: c.id,
          caseTitle: c.project?.title ?? '',
          fileName: c.name,
          grade: c.grade,
          reviewedAt: c.reviewedAt,
        })),
      })),
    });
  } catch (error) {
    console.error('Instructor students error:', error);
    return NextResponse.json({ error: 'تعذر تحميل الطلبة' }, { status: 500 });
  }
}
