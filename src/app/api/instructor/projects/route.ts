// GET /api/instructor/projects?type=SOLO|TEAM
// Practical-project work for the doctor: one row per student per project,
// with the latest submission and the doctor's grade (out of 20).
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstructor, STUDENT_WHERE } from '@/lib/services/instructorAuth';
import { doctorStudentIds } from '@/lib/services/doctorScope';
import { getInstructorOfferingIds } from '@/lib/services/projectAccess';
import { resolveCourseCode } from '@/lib/services/academicData';

export const dynamic = 'force-dynamic';

const STUDENT_FIELDS = { id: true, name: true, fullName: true, college: true, academicYear: true } as const;

export async function GET(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;

  const url = new URL(req.url);
  const view = url.searchParams.get('view'); // 'projects' | 'grading' | null
  const typeParam = url.searchParams.get('type');
  const type = typeParam === 'TEAM' ? 'TEAM' : 'SOLO';
  const [scope, instructorOfferingIds] = await Promise.all([
    doctorStudentIds(guard.viewer.id),
    getInstructorOfferingIds(guard.viewer.id),
  ]);

  if (instructorOfferingIds.length === 0) {
    return NextResponse.json({ type, rows: [], projects: [], total: 0 });
  }

  const studentIdList = Array.from(scope);
  const ownedProjectWhere = { academicOfferingId: { in: instructorOfferingIds } };

  // If view is 'projects' or 'summary', return aggregate project management data for /instructor/projects
  if (view === 'projects' || view === 'summary') {
    const [assignedProjects, soloSaved, teamMembers] = await Promise.all([
      prisma.project.findMany({
        where: ownedProjectWhere,
        select: {
          id: true,
          title: true,
          slug: true,
          domain: true,
          type: true,
          description: true,
          completionTime: true,
          academicOffering: {
            select: {
              academicYear: true,
              term: true,
              course: {
                select: {
                  code: true,
                  nameAr: true,
                  nameEn: true,
                  department: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
      studentIdList.length > 0
        ? prisma.soloSubmission.findMany({
            where: {
              userId: { in: studentIdList },
              user: STUDENT_WHERE,
              project: ownedProjectWhere,
            },
            include: {
              project: {
                select: {
                  id: true,
                  title: true,
                  slug: true,
                  domain: true,
                  type: true,
                  description: true,
                  completionTime: true,
                  academicOffering: {
                    select: {
                      academicYear: true,
                      term: true,
                      course: { select: { code: true, nameAr: true, department: true } },
                    },
                  },
                },
              },
            },
            take: 500,
          })
        : Promise.resolve([]),
      studentIdList.length > 0
        ? prisma.teamMember.findMany({
            where: {
              userId: { in: studentIdList },
              user: STUDENT_WHERE,
              team: { projectId: { not: null }, project: ownedProjectWhere },
            },
            include: {
              team: {
                include: {
                  project: {
                    select: {
                      id: true,
                      title: true,
                      slug: true,
                      domain: true,
                      type: true,
                      description: true,
                      completionTime: true,
                      academicOffering: {
                        select: {
                          academicYear: true,
                          term: true,
                          course: { select: { code: true, nameAr: true, department: true } },
                        },
                      },
                    },
                  },
                  submissions: {
                    select: { id: true, status: true, grade: true },
                  },
                },
              },
            },
            take: 1000,
          })
        : Promise.resolve([]),
    ]);

    const projectMap = new Map<string, {
      id: string;
      title: string;
      slug: string;
      domain: string;
      type: string;
      description: string | null;
      completionTime: string | null;
      courseCode: string | null;
      courseName: string | null;
      studentIds: Set<string>;
      teamIds: Set<string>;
      submissionsCount: number;
      pendingCount: number;
      approvedCount: number;
    }>();

    const extractCourseInfo = (proj: {
      academicOffering?: {
        academicYear?: number | null;
        term?: number | null;
        course?: { code?: string | null; nameAr?: string | null; department?: string | null } | null;
      } | null;
    }) => {
      const course = proj.academicOffering?.course;
      const courseName = course?.nameAr ?? null;
      const courseCode = course
        ? resolveCourseCode(course, proj.academicOffering?.academicYear ?? null)
        : null;
      return { courseCode, courseName };
    };

    for (const proj of assignedProjects) {
      if (!proj?.id) continue;
      const info = extractCourseInfo(proj);
      projectMap.set(proj.id, {
        id: proj.id,
        title: proj.title,
        slug: proj.slug,
        domain: proj.domain,
        type: proj.type,
        description: proj.description,
        completionTime: proj.completionTime,
        courseCode: info.courseCode,
        courseName: info.courseName,
        studentIds: new Set(),
        teamIds: new Set(),
        submissionsCount: 0,
        pendingCount: 0,
        approvedCount: 0,
      });
    }

    for (const s of soloSaved) {
      if (!s.project) continue;
      if (!projectMap.has(s.project.id)) {
        const info = extractCourseInfo(s.project);
        projectMap.set(s.project.id, {
          id: s.project.id,
          title: s.project.title,
          slug: s.project.slug,
          domain: s.project.domain,
          type: s.project.type,
          description: s.project.description,
          completionTime: s.project.completionTime,
          courseCode: info.courseCode,
          courseName: info.courseName,
          studentIds: new Set(),
          teamIds: new Set(),
          submissionsCount: 0,
          pendingCount: 0,
          approvedCount: 0,
        });
      }
      const p = projectMap.get(s.project.id)!;
      p.studentIds.add(s.userId);
      p.submissionsCount++;
      if (s.status === 'PENDING') p.pendingCount++;
      if (s.status === 'APPROVED') p.approvedCount++;
    }

    for (const tm of teamMembers) {
      const proj = tm.team?.project;
      if (!proj) continue;
      if (!projectMap.has(proj.id)) {
        const info = extractCourseInfo(proj);
        projectMap.set(proj.id, {
          id: proj.id,
          title: proj.title,
          slug: proj.slug,
          domain: proj.domain,
          type: proj.type,
          description: proj.description,
          completionTime: proj.completionTime,
          courseCode: info.courseCode,
          courseName: info.courseName,
          studentIds: new Set(),
          teamIds: new Set(),
          submissionsCount: 0,
          pendingCount: 0,
          approvedCount: 0,
        });
      }
      const p = projectMap.get(proj.id)!;
      p.studentIds.add(tm.userId);
      p.teamIds.add(tm.team.id);
      for (const sub of (tm.team.submissions || [])) {
        p.submissionsCount++;
        if (sub.status === 'PENDING') p.pendingCount++;
        if (sub.status === 'APPROVED') p.approvedCount++;
      }
    }

    const projectsList = Array.from(projectMap.values()).map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      domain: p.domain,
      type: p.type,
      description: p.description,
      completionTime: p.completionTime,
      courseCode: p.courseCode,
      courseName: p.courseName,
      activeStudentsCount: p.studentIds.size,
      activeTeamsCount: p.teamIds.size,
      submissionsCount: p.submissionsCount,
      pendingCount: p.pendingCount,
      approvedCount: p.approvedCount,
    }));

    return NextResponse.json({ projects: projectsList, total: projectsList.length });
  }

  if (scope.size === 0) {
    return NextResponse.json({ type, rows: [], projects: [], total: 0 });
  }

  if (type === 'SOLO') {
    // Scoped strictly at database level to authorized students AND this instructor's offerings
    const subs = await prisma.soloSubmission.findMany({
      where: {
        userId: { in: studentIdList },
        user: STUDENT_WHERE,
        project: ownedProjectWhere,
      },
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
    return NextResponse.json({ type, rows });
  }

  // TEAM: every member of a team working on a project strictly inside this instructor's offerings
  const members = await prisma.teamMember.findMany({
    where: {
      userId: { in: studentIdList },
      user: STUDENT_WHERE,
      team: { projectId: { not: null }, project: ownedProjectWhere },
    },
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
  return NextResponse.json({ type, rows });
}
