// src/app/api/instructor/courses/route.ts
/**
 * GET /api/instructor/courses
 * Scoped strictly to the logged-in instructor's assigned course offerings and sections.
 * Returns courses with enrolled student counts, associated projects, and pending submissions.
 */
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstructor } from '@/lib/services/instructorAuth';
import { getInstructorOfferings, resolveCourseCode } from '@/lib/services/academicData';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;

  const doctorId = guard.viewer.id;

  // 1. Fetch assigned offerings from normalized academic data
  const offerings = await getInstructorOfferings(doctorId);

  // 2. Also check legacy sections for backwards compatibility during sync
  const sections = await prisma.section.findMany({
    where: { doctorId },
    orderBy: [{ academicYear: 'asc' }, { term: 'asc' }],
  });

  const coursesList = [];

  if (offerings.length > 0) {
    const allProjectIds = Array.from(
      new Set(offerings.flatMap((off) => off.projects.map((p) => p.id)))
    );

    const pendingSoloByProject = new Map<string, number>();
    const pendingTeamByProject = new Map<string, number>();

    if (allProjectIds.length > 0) {
      const [soloCounts, teamSubs] = await Promise.all([
        prisma.soloSubmission.groupBy({
          by: ['projectId'],
          where: {
            projectId: { in: allProjectIds },
            status: 'PENDING',
          },
          _count: { _all: true },
        }),
        prisma.teamSubmission.findMany({
          where: {
            status: 'PENDING',
            team: { projectId: { in: allProjectIds } },
          },
          select: { team: { select: { projectId: true } } },
        }),
      ]);

      for (const row of soloCounts) {
        pendingSoloByProject.set(row.projectId, row._count._all);
      }
      for (const row of teamSubs) {
        const pid = row.team.projectId;
        if (pid) {
          pendingTeamByProject.set(pid, (pendingTeamByProject.get(pid) ?? 0) + 1);
        }
      }
    }

    for (const off of offerings) {
      const enrolledCount = off.enrollments.filter((e) => e.status === 'ENROLLED').length;
      const pendingSubmissions = off.projects.reduce(
        (sum, p) => sum + (pendingSoloByProject.get(p.id) ?? 0) + (pendingTeamByProject.get(p.id) ?? 0),
        0
      );

      coursesList.push({
        id: off.id,
        courseId: off.course.id,
        courseName: off.course.nameAr,
        courseNameEn: off.course.nameEn,
        courseCode: resolveCourseCode(off.course, off.academicYear),
        faculty: off.course.faculty?.nameAr ?? off.course.department ?? 'Business Information Systems',
        department: off.course.department ?? 'BIS',
        academicYear: off.academicYear,
        term: off.term,
        groupName: off.groupName ?? 'عام',
        yearCalendar: off.yearCalendar ?? '2026-2027',
        isOfficial: off.isOfficial,
        sourceSystem: off.sourceSystem,
        enrolledCount,
        projectsCount: off.projects.length,
        pendingSubmissions,
        status: 'ACTIVE',
      });
    }
  } else if (sections.length > 0) {
    // Legacy section mapping with strict department and academic year scoping
    const { departmentOf } = await import('@/lib/departments');
    const candidateStudents = await prisma.user.findMany({
      where: {
        userRole: 'STUDENT',
        isVerified: true,
        academicYear: { in: Array.from(new Set(sections.map((s) => s.academicYear))) },
      },
      select: { id: true, college: true, academicYear: true },
    });

    for (const sec of sections) {
      const studentCount = candidateStudents.filter(
        (st) => st.academicYear === sec.academicYear && departmentOf(st.college) === sec.dept
      ).length;

      coursesList.push({
        id: sec.id,
        courseId: sec.id,
        courseName: sec.courseName,
        courseNameEn: null,
        courseCode: resolveCourseCode({ nameAr: sec.courseName, department: sec.dept }, sec.academicYear),
        faculty: sec.dept === 'BIS' ? 'نظم معلومات الأعمال' : sec.dept,
        department: sec.dept,
        academicYear: sec.academicYear,
        term: sec.term,
        groupName: sec.groupName,
        yearCalendar: '2026-2027',
        isOfficial: false,
        sourceSystem: 'PROVISIONAL',
        enrolledCount: studentCount,
        projectsCount: 0,
        pendingSubmissions: 0,
        status: 'ACTIVE',
      });
    }
  }

  return NextResponse.json({
    courses: coursesList,
    total: coursesList.length,
  });
}
