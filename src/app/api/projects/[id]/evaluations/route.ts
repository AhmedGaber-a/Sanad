// src/app/api/projects/[id]/evaluations/route.ts
/**
 * GET /api/projects/:id/evaluations
 * Retrieves the two strictly independent evaluations for a project:
 *  1. Academic Evaluation — Instructor (up to 20 points, concept understanding)
 *  2. Professional Evaluation — Elite Synergy Company (solution quality, professional standards)
 *
 * Security (F-04):
 *  - Resolves project by id/slug and enforces fail-closed project authorization.
 *  - Students may only view their own published evaluations on projects they are authorized for.
 *  - Instructors may only view evaluations for projects assigned to their exact Course Offering
 *    and for students enrolled in that offering.
 *  - Unpublished drafts NEVER leak through API responses.
 */
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import {
  authorizeStudentForProjectDb,
  isInstructorAuthorizedForProject,
} from '@/lib/services/projectAccess';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const authUser = await getAuthUser(req);
  if (!authUser) {
    return NextResponse.json({ error: 'يرجى تسجيل الدخول' }, { status: 401 });
  }

  const projectParam = params.id;
  const project = await prisma.project.findFirst({
    where: {
      OR: [{ id: projectParam }, { slug: projectParam }],
    },
    select: {
      id: true,
      academicOfferingId: true,
      isPublished: true,
      visibility: true,
    },
  });

  if (!project) {
    return NextResponse.json({ error: 'المشروع غير موجود' }, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const requestedStudentId = searchParams.get('studentId')?.trim() || '';
  const targetStudentId = requestedStudentId || authUser.id;

  if (authUser.userRole === 'STUDENT') {
    if (targetStudentId !== authUser.id) {
      return NextResponse.json({ error: 'غير مصرح بعرض تقييمات طلاب آخرين' }, { status: 403 });
    }
    const access = await authorizeStudentForProjectDb(authUser, project);
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.error || 'غير مصرح بعرض تقييمات هذا المشروع' },
        { status: access.status }
      );
    }
  } else if (authUser.userRole === 'INSTRUCTOR') {
    const assigned = await isInstructorAuthorizedForProject(authUser.id, project);
    if (!assigned) {
      return NextResponse.json(
        { error: 'غير مصرح: هذا المشروع غير مسند لمقرراتك الدراسية' },
        { status: 403 }
      );
    }
    if (requestedStudentId && project.academicOfferingId) {
      const enrolled = await prisma.academicEnrollment.findFirst({
        where: {
          studentId: requestedStudentId,
          offeringId: project.academicOfferingId,
          status: 'ENROLLED',
        },
        select: { id: true },
      });
      if (!enrolled) {
        return NextResponse.json(
          { error: 'غير مصرح: الطالب غير مسجل في هذا المقرر الدراسي' },
          { status: 403 }
        );
      }
    }
  } else {
    return NextResponse.json({ error: 'غير مصرح بالوصول' }, { status: 403 });
  }

  // 1. Fetch Instructor Academic Evaluation (ProjectGrade)
  const academicGrade = await prisma.projectGrade.findUnique({
    where: {
      projectId_studentId: {
        projectId: project.id,
        studentId: targetStudentId,
      },
    },
    include: {
      doctor: {
        select: { id: true, name: true, fullName: true, college: true },
      },
    },
  });

  // 2. Fetch Company Professional Evaluation (CompanyProjectEvaluation)
  const companyEval = await prisma.companyProjectEvaluation.findUnique({
    where: {
      projectId_studentId: {
        projectId: project.id,
        studentId: targetStudentId,
      },
    },
  });

  const isInstructorViewer = authUser.userRole === 'INSTRUCTOR';
  const showAcademic = Boolean(academicGrade && (academicGrade.isPublished || isInstructorViewer));
  const showCompany = Boolean(companyEval && companyEval.isPublished);

  const academicEvaluation = showAcademic && academicGrade ? {
    status: academicGrade.isPublished ? ('EVALUATED' as const) : ('DRAFT' as const),
    isPublished: academicGrade.isPublished,
    score: academicGrade.grade,
    maxScore: 20,
    feedback: academicGrade.feedback,
    evaluatorType: 'INSTRUCTOR' as const,
    evaluatorName: academicGrade.doctor.fullName || academicGrade.doctor.name || 'المشرف الأكاديمي',
    evaluatorCollege: academicGrade.doctor.college || null,
    mode: academicGrade.mode,
    evaluatedAt: academicGrade.updatedAt,
  } : {
    status: 'PENDING' as const,
    score: null,
    maxScore: 20,
    feedback: null,
    evaluatorType: 'INSTRUCTOR' as const,
    message: 'التقييم الأكاديمي قيد المراجعة من قبل أستاذ المقرر.',
  };

  const companyEvaluation = showCompany && companyEval ? {
    status: 'EVALUATED' as const,
    assessmentStatus: companyEval.status,
    solutionQuality: companyEval.solutionQuality,
    implementationQuality: companyEval.implementationQuality,
    professionalStandards: companyEval.professionalStandards,
    marketRelevance: companyEval.marketRelevance,
    feedback: companyEval.feedback,
    evaluatorType: 'COMPANY' as const,
    evaluatorName: 'هيئة المراجعة المهنية — شركة Elite Synergy',
    evaluatedAt: companyEval.evaluatedAt,
  } : {
    status: 'PENDING' as const,
    assessmentStatus: 'PENDING',
    feedback: null,
    evaluatorType: 'COMPANY' as const,
    message: 'التقييم المهني قيد المراجعة من قبل فريق خبراء شركة Elite Synergy.',
  };

  return NextResponse.json(
    {
      projectId: project.id,
      studentId: targetStudentId,
      academicEvaluation,
      companyEvaluation,
    },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}
