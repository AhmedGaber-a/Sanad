// src/app/api/projects/route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { requireInstructor } from '@/lib/services/instructorAuth';
import { isStudentAuthorizedForProject } from '@/lib/services/projectAccess';
import { resolveCourseCode } from '@/lib/services/academicData';
import { sanitizeUserText } from '@/lib/utils/sanitize';
import { ProjectType } from '@prisma/client';

export const dynamic = 'force-dynamic';

// ── Helpers ──────────────────────────────────────────────────

/** Parse a value to an integer, returning the fallback when the result is NaN. */
function safeInt(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isNaN(n) ? fallback : Math.floor(n);
}

/** Strip dangerous protocols (javascript:, data:, vbscript:) from every string in an array. */
function sanitizeStringArray(arr: unknown): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((v): v is string => typeof v === 'string')
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .map((s) => {
      // Block javascript: / data: / vbscript: URLs
      if (/^\s*(javascript|data|vbscript)\s*:/i.test(s)) return '';
      return s;
    })
    .filter((s) => s.length > 0);
}

/**
 * Generate a URL-safe slug from a title.
 * Latin characters are lowercased and kept; Arabic (\u0600-\u06FF) characters are preserved.
 * If the resulting base is empty, falls back to "project-<randomSuffix>".
 */
function generateSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const suffix = Math.random().toString(36).substring(2, 6);
  return base.length > 0 ? `${base}-${suffix}` : `project-${suffix}`;
}

// ── GET /api/projects ────────────────────────────────────────

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const typeParam = searchParams.get('type');
    const domain = searchParams.get('domain');

    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً' }, { status: 401 });
    }

    // Only filter by type when the param is explicitly SOLO or TEAM.
    let projectType: ProjectType | undefined;
    if (typeParam) {
      const upper = typeParam.toUpperCase();
      if (upper === 'SOLO') projectType = ProjectType.SOLO;
      else if (upper === 'TEAM') projectType = ProjectType.TEAM;
      // Any other value → no type filter (show all).
    }

    // Approved Project Visibility Scoping (Course-Linked & Explicit Public Access)
    let offeringFilter: Record<string, unknown> = {};
    let enrolledOfferingsCount = 0;
    let enrolledOfferingIds: string[] = [];

    if (authUser.userRole === 'STUDENT') {
      // Students only see published projects linked to courses they are officially enrolled in,
      // plus explicitly published PUBLIC projects.
      const currentStudentId = authUser.id;
      const enrollments = await prisma.academicEnrollment.findMany({
        where: {
          studentId: currentStudentId,
          status: 'ENROLLED',
        },
        select: { offeringId: true },
      });
      enrolledOfferingsCount = enrollments.length;
      enrolledOfferingIds = enrollments.map((e) => e.offeringId);

      offeringFilter = {
        isPublished: true,
        OR: [
          ...(enrolledOfferingIds.length > 0 ? [{ academicOfferingId: { in: enrolledOfferingIds } }] : []),
          { academicOfferingId: null, visibility: 'PUBLIC' },
        ],
      };
    } else if (authUser.userRole === 'INSTRUCTOR') {
      // Instructors ALWAYS only see projects within their assigned course offerings (never foreign drafts).
      offeringFilter = {
        academicOffering: { instructorId: authUser.id },
      };
    } else {
      return NextResponse.json({ error: 'غير مصرح بالوصول إلى المشاريع' }, { status: 403 });
    }

    const projects = await prisma.project.findMany({
      where: {
        ...(projectType ? { type: projectType } : {}),
        ...(domain ? { domain: { equals: domain, mode: 'insensitive' as const } } : {}),
        ...offeringFilter,
      },
      include: {
        academicOffering: {
          include: {
            course: true,
          },
        },
        teams: {
          include: {
            members: {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    fullName: true,
                    avatarType: true,
                    avatar: true,
                  },
                },
              },
            },
          },
        },
        // Use _count instead of loading all soloSubmission records into memory
        _count: {
          select: { soloSubmissions: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    // Enforce centralized visibility policy: course projects must be enrolled,
    // unlinked projects must be explicitly published AND marked PUBLIC.
    const visibleProjects = authUser.userRole === 'STUDENT'
      ? projects.filter((p) => isStudentAuthorizedForProject(authUser, p, enrolledOfferingIds).allowed)
      : projects;

    const formattedProjects = visibleProjects.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      description: p.description,
      type: p.type,
      maxTeams: p.maxTeams,
      teamsCount: p.teams.length,
      availableTeamsCount: Math.max(0, p.maxTeams - p.teams.length),
      domain: p.domain,
      forStudents: p.forStudents,
      level: p.level,
      doctor: p.doctor,
      score: p.score,
      completionTime: p.completionTime,
      maxSlots: p.maxSlots,
      isMega: p.isMega,
      phases: p.phases,
      category: p.category,
      academicOfferingId: p.academicOfferingId,
      courseName: p.academicOffering?.course?.nameAr || null,
      courseCode: p.academicOffering?.course
        ? resolveCourseCode(p.academicOffering.course, p.academicOffering.academicYear)
        : null,
      teams: p.teams.map((t) => ({
        id: t.slug || t.id,
        dbId: t.id,
        name: t.name,
        emoji: t.emoji,
        slots: t.slots,
        maxSlots: t.maxSlots,
        level: t.level,
        membersCount: t.members.length,
        members: t.members.map((m) => m.user.name),
      })),
      submissionsCount: p._count.soloSubmissions,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));

    return NextResponse.json({
      projects: formattedProjects,
      enrolledOfferingsCount: authUser?.userRole === 'STUDENT' ? enrolledOfferingsCount : undefined,
    });
  } catch (error) {
    console.error('Fetch projects error:', error);
    return NextResponse.json({ error: 'Failed to fetch projects' }, { status: 500 });
  }
}

// ── POST /api/projects ───────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const guard = await requireInstructor(req);
    if (guard.error) return guard.error;
    const authUser = guard.viewer;

    const body = await req.json();
    const {
      title,
      description,
      type = 'TEAM',
      maxTeams = 5,
      domain = 'Cross-Disciplinary',
      forStudents = 'All Departments — Level 4',
      level = 4,
      doctor = authUser.fullName || authUser.name || 'Professor',
      score = 1000,
      completionTime = '3 months',
      maxSlots = 11,
      isMega = false,
      phases = ['Planning & Requirements', 'Architecture & Prototyping', 'Execution & Integration', 'Final Defense'],
      companyBackground,
      businessProblem,
      relevantData = [],
      tasksToSolve = [],
      expectedDeliverables = [],
      category = 'Cross-Disciplinary',
      academicOfferingId,
    } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: 'عنوان المشروع مطلوب' }, { status: 400 });
    }

    // Scoping Rule (Section 5): If associating with an academic offering, verify instructor assignment
    let validatedOfferingId: string | null = null;
    const currentInstructorId = authUser.id || (authUser as any).userId;
    if (academicOfferingId) {
      const assignedOffering = await prisma.academicOffering.findFirst({
        where: { id: academicOfferingId, instructorId: currentInstructorId },
      });
      if (!assignedOffering) {
        return NextResponse.json(
          { error: 'غير مصرح: يمكنك فقط إنشاء وإدارة مشاريع للمقررات الدراسية المسندة إليك رسمياً.' },
          { status: 403 }
        );
      }
      validatedOfferingId = assignedOffering.id;
    }

    // Safe integer parsing with NaN guards
    const safeMaxTeams = safeInt(maxTeams, 5);
    const safeLevel = safeInt(level, 4);
    const safeScore = safeInt(score, 1000);
    const safeMaxSlots = safeInt(maxSlots, 11);

    // Arabic-aware slug generation
    const slug = generateSlug(title.trim());

    // Sanitize string arrays and block javascript: URLs
    const safePhases = sanitizeStringArray(phases);
    const safeRelevantData = sanitizeStringArray(relevantData);
    const safeTasksToSolve = sanitizeStringArray(tasksToSolve);
    const safeExpectedDeliverables = sanitizeStringArray(expectedDeliverables);

    // Resolve professor name for schema consistency
    const professorName = typeof doctor === 'string' && doctor.trim()
      ? doctor.trim()
      : (authUser.fullName || authUser.name || 'Professor');

    const cleanTitle = sanitizeUserText(title).slice(0, 200);
    const cleanDescription =
      typeof description === 'string' && description.trim()
        ? sanitizeUserText(description).slice(0, 5000)
        : 'Academic practical challenge uploaded by faculty professor.';

    const newProject = await prisma.project.create({
      data: {
        slug,
        title: cleanTitle,
        description: cleanDescription,
        type: String(type).toUpperCase() === 'SOLO' ? ProjectType.SOLO : ProjectType.TEAM,
        maxTeams: safeMaxTeams,
        domain,
        forStudents,
        level: safeLevel,
        doctor: professorName,
        score: safeScore,
        completionTime,
        maxSlots: safeMaxSlots,
        isMega: Boolean(isMega),
        phases: safePhases,
        companyBackground:
          typeof companyBackground === 'string' && companyBackground.trim()
            ? sanitizeUserText(companyBackground).slice(0, 5000)
            : null,
        businessProblem:
          typeof businessProblem === 'string' && businessProblem.trim()
            ? sanitizeUserText(businessProblem).slice(0, 5000)
            : null,
        relevantData: safeRelevantData,
        tasksToSolve: safeTasksToSolve,
        expectedDeliverables: safeExpectedDeliverables,
        category,
        isPublished: Boolean(body.isPublished ?? false),
        visibility: validatedOfferingId
          ? 'COURSE_ENROLLED'
          : body.visibility === 'PUBLIC'
            ? 'PUBLIC'
            : 'COURSE_ENROLLED',
        academicOfferingId: validatedOfferingId,
      },
    });

    return NextResponse.json({ success: true, project: newProject }, { status: 201 });
  } catch (error) {
    console.error('Create project error:', error);
    return NextResponse.json({ error: 'Failed to create project' }, { status: 500 });
  }
}
