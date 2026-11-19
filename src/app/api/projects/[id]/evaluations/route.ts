// src/app/api/projects/[id]/evaluations/route.ts
/**
 * GET /api/projects/:id/evaluations
 * Retrieves the two strictly independent evaluations for a project (Section 6):
 *  1. Academic Evaluation — Instructor (up to 20 points, concept understanding)
 *  2. Professional Evaluation — Elite Synergy Company (solution quality, professional standards)
 *
 * Enforces server-side authorization:
 *  - Students only see their own evaluations.
 *  - Unpublished evaluations remain hidden with clean pending states.
 *  - Zero combined score or cross-contamination between the two evaluations.
 */
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const authUser = await getAuthUser(req);
  if (!authUser) {
    return NextResponse.json({ error: 'يرجى تسجيل الدخول' }, { status: 401 });
  }

  const projectId = params.id;
  const { searchParams } = new URL(req.url);
  const targetStudentId = searchParams.get('studentId') || authUser.id;

  // Access control: Students can only view their own evaluations
  if (authUser.userRole === 'STUDENT' && targetStudentId !== authUser.id) {
    return NextResponse.json({ error: 'غير مصرح بعرض تقييمات طلاب آخرين' }, { status: 403 });
  }

  // 1. Fetch Instructor Academic Evaluation (ProjectGrade)
  const academicGrade = await prisma.projectGrade.findUnique({
    where: {
      projectId_studentId: {
        projectId,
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
        projectId,
        studentId: targetStudentId,
      },
    },
  });

  const academicEvaluation = academicGrade && academicGrade.isPublished ? {
    status: 'EVALUATED' as const,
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

  const companyEvaluation = companyEval && companyEval.isPublished ? {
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

  return NextResponse.json({
    projectId,
    studentId: targetStudentId,
    academicEvaluation,
    companyEvaluation,
  });
}
