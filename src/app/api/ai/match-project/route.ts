// src/app/api/ai/match-project/route.ts
// Suggests PRACTICAL PROJECTS (general + subject-linked) that fit the student's skills and enrolled subjects.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { clientIp } from '@/lib/services/ipRisk';
import { checkRateLimit, rateLimitResponse, RATE_LIMIT_CONFIG } from '@/lib/services/rateLimit';
import { matchStudentToProjects, ProjectMatchInput } from '@/lib/services/aiService';
import { isStudentAuthorizedForProject } from '@/lib/services/projectAccess';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً' }, { status: 401 });
    }
    if (authUser.userRole !== 'STUDENT') {
      return NextResponse.json({ error: 'اقتراح المشروعات مخصص لحسابات الطلاب فقط' }, { status: 403 });
    }

    const ip = clientIp(req.headers);
    const ipCheck = await checkRateLimit({
      scope: 'ai:ip',
      key: ip,
      limit: RATE_LIMIT_CONFIG.AI_IP.limit,
      windowSeconds: RATE_LIMIT_CONFIG.AI_IP.windowSeconds,
    });
    if (!ipCheck.allowed) {
      return rateLimitResponse(ipCheck.retryAfter, 'تم تجاوز الحد الأقصى لعمليات الذكاء الاصطناعي من هذا الجهاز. يرجى المحاولة لاحقاً.');
    }

    const userCheck = await checkRateLimit({
      scope: 'ai:user',
      key: authUser.id,
      limit: RATE_LIMIT_CONFIG.AI_USER.limit,
      windowSeconds: RATE_LIMIT_CONFIG.AI_USER.windowSeconds,
    });
    if (!userCheck.allowed) {
      return rateLimitResponse(userCheck.retryAfter, 'لقد استنفدت الحد المسموح به من طلبات الذكاء الاصطناعي. يرجى المحاولة لاحقاً.');
    }

    // Official enrollments decide which subject projects the student may see.
    const enrollments = await prisma.academicEnrollment.findMany({
      where: { studentId: authUser.id, status: 'ENROLLED' },
      select: { offeringId: true, offering: { select: { course: { select: { nameAr: true, nameEn: true } } } } },
    });
    const enrolledOfferingIds = enrollments.map((e) => e.offeringId);
    const enrolledCourses: string[] = Array.from(
      new Set(enrollments.map((e) => String(e.offering.course.nameAr)).filter(Boolean))
    );

    const projects = await prisma.project.findMany({
      where: {
        isPublished: true,
        OR: [
          ...(enrolledOfferingIds.length > 0 ? [{ academicOfferingId: { in: enrolledOfferingIds } }] : []),
          { academicOfferingId: null, visibility: 'PUBLIC' },
        ],
      },
      include: { academicOffering: { include: { course: { select: { nameAr: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    const visible = projects.filter(
      (p) => isStudentAuthorizedForProject(authUser, p, enrolledOfferingIds).allowed
    );

    const projectInputs: ProjectMatchInput[] = visible.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      domain: p.domain,
      type: p.type,
      courseName: p.academicOffering?.course.nameAr ?? null,
      isGeneral: !p.academicOfferingId,
      tasks: p.tasksToSolve,
    }));

    const result = await matchStudentToProjects(
      {
        name: authUser.fullName || authUser.name || '',
        skills: Array.isArray(authUser.skills) ? authUser.skills : [],
        enrolledCourses,
      },
      projectInputs
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error('AI match-project error:', error);
    return NextResponse.json({ error: 'حدث خطأ أثناء اقتراح المشروعات' }, { status: 500 });
  }
}
