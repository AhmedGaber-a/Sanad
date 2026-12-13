// src/app/api/instructor/submissions/route.ts
/**
 * GET /api/instructor/submissions
 * Scoped strictly to submissions from students within the instructor's assigned courses and sections.
 * Supports filtering by status (PENDING, APPROVED, REJECTED) and type (SOLO, TEAM).
 */
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstructor, STUDENT_WHERE } from '@/lib/services/instructorAuth';
import { doctorStudentIds } from '@/lib/services/doctorScope';
import { getInstructorOfferingIds } from '@/lib/services/projectAccess';
import { resolveCourseCode } from '@/lib/services/academicData';
import { communityFileSrc } from '@/lib/utils/communityUpload';
import { SubmissionStatus } from '@prisma/client';

export const dynamic = 'force-dynamic';

const VALID_SUBMISSION_STATUSES = new Set<string>(['PENDING', 'APPROVED', 'REJECTED']);

export async function GET(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;

  const url = new URL(req.url);
  const statusFilter = url.searchParams.get('status'); // PENDING | APPROVED | REJECTED | null
  const modeFilter = url.searchParams.get('mode'); // SOLO | TEAM | null

  let validatedStatus: SubmissionStatus | undefined;
  if (statusFilter) {
    if (!VALID_SUBMISSION_STATUSES.has(statusFilter)) {
      return NextResponse.json(
        { error: 'قيمة حالة التسليم غير صالحة (المسموح: PENDING, APPROVED, REJECTED)' },
        { status: 400 }
      );
    }
    validatedStatus = statusFilter as SubmissionStatus;
  }

  const [scope, instructorOfferingIds] = await Promise.all([
    doctorStudentIds(guard.viewer.id),
    getInstructorOfferingIds(guard.viewer.id),
  ]);
  if (scope.size === 0 || instructorOfferingIds.length === 0) {
    return NextResponse.json({ submissions: [], total: 0, pendingCount: 0, approvedCount: 0 });
  }

  const studentIdList = Array.from(scope);
  const ownedProjectWhere = { academicOfferingId: { in: instructorOfferingIds } };

  // 1. Fetch Solo Submissions strictly within instructor's assigned offerings
  const soloSubmissions = (modeFilter === 'TEAM') ? [] : await prisma.soloSubmission.findMany({
    where: {
      userId: { in: studentIdList },
      user: STUDENT_WHERE,
      project: ownedProjectWhere,
      ...(validatedStatus ? { status: validatedStatus } : {}),
    },
    select: {
      id: true,
      name: true,
      size: true,
      type: true,
      url: true,
      notes: true,
      status: true,
      grade: true,
      feedback: true,
      reviewedAt: true,
      createdAt: true,
      project: {
        select: {
          id: true,
          title: true,
          slug: true,
          academicOffering: {
            select: {
              academicYear: true,
              term: true,
              course: { select: { code: true, nameAr: true, department: true } },
            },
          },
        },
      },
      user: {
        select: {
          id: true,
          name: true,
          fullName: true,
          college: true,
          academicYear: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  // 2. Fetch Team Submissions strictly within instructor's assigned offerings
  const teamSubmissions = (modeFilter === 'SOLO') ? [] : await prisma.teamSubmission.findMany({
    where: {
      team: {
        members: {
          some: {
            userId: { in: studentIdList },
            user: STUDENT_WHERE,
          },
        },
        projectId: { not: null },
        project: ownedProjectWhere,
      },
      ...(validatedStatus ? { status: validatedStatus } : {}),
    },
    include: {
      team: {
        select: {
          id: true,
          name: true,
          project: {
            select: {
              id: true,
              title: true,
              slug: true,
              academicOffering: {
                select: {
                  academicYear: true,
                  term: true,
                  course: { select: { code: true, nameAr: true, department: true } },
                },
              },
            },
          },
          members: {
            take: 1,
            select: {
              user: {
                select: {
                  id: true,
                  name: true,
                  fullName: true,
                  college: true,
                  academicYear: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  // Normalize results
  const items = [];

  for (const s of soloSubmissions) {
    const course = s.project?.academicOffering?.course;
    const courseName = course?.nameAr ?? null;
    const courseCode = course
      ? resolveCourseCode(course, s.project?.academicOffering?.academicYear ?? null)
      : null;
    items.push({
      id: s.id,
      mode: 'SOLO' as const,
      projectName: s.project?.title ?? 'مشروع فردي',
      projectId: s.project?.id,
      projectSlug: s.project?.slug,
      courseCode,
      courseName,
      teamName: null,
      teamId: null,
      studentName: s.user.fullName || s.user.name,
      studentId: s.user.id,
      college: s.user.college,
      academicYear: s.user.academicYear,
      fileName: s.name,
      fileSize: s.size,
      fileType: s.type,
      fileUrl: s.url ? (communityFileSrc(s.url) || s.url) : null,
      notes: s.notes,
      status: s.status,
      grade: s.grade,
      feedback: s.feedback,
      reviewedAt: s.reviewedAt,
      submittedAt: s.createdAt,
    });
  }

  for (const ts of teamSubmissions) {
    const leader = ts.team.members[0]?.user;
    const course = ts.team.project?.academicOffering?.course;
    const courseName = course?.nameAr ?? null;
    const courseCode = course
      ? resolveCourseCode(course, ts.team.project?.academicOffering?.academicYear ?? null)
      : null;
    items.push({
      id: ts.id,
      mode: 'TEAM' as const,
      projectName: ts.team.project?.title ?? 'مشروع جماعي',
      projectId: ts.team.project?.id,
      projectSlug: ts.team.project?.slug,
      courseCode,
      courseName,
      teamName: ts.team.name,
      teamId: ts.team.id,
      studentName: leader ? (leader.fullName || leader.name) : ts.team.name,
      studentId: leader ? leader.id : '',
      college: leader?.college ?? '',
      academicYear: leader?.academicYear ?? null,
      fileName: `${ts.team.name} - مخرجات المشروع`,
      fileSize: 'رابط إلكتروني',
      fileType: 'link',
      fileUrl: ts.url ? (communityFileSrc(ts.url) || ts.url) : null,
      notes: ts.notes,
      status: ts.status,
      grade: ts.grade,
      feedback: ts.feedback,
      reviewedAt: ts.reviewedAt,
      submittedAt: ts.createdAt,
    });
  }

  // Sort newest first
  items.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());

  return NextResponse.json({
    submissions: items,
    total: items.length,
    pendingCount: items.filter((i) => i.status === 'PENDING').length,
    approvedCount: items.filter((i) => i.status === 'APPROVED').length,
  });
}
