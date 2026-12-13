// src/app/api/ai/project-assistant/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/services/authService';
import { clientIp } from '@/lib/services/ipRisk';
import {
  checkRateLimit,
  rateLimitResponse,
  RATE_LIMIT_CONFIG,
} from '@/lib/services/rateLimit';
import { AiUnavailableError, generateProjectPlan, ProjectBreakdownInput } from '@/lib/services/aiService';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً' }, { status: 401 });
    }

    const ip = clientIp(req.headers);

    // 1. Per-IP rate limiting: prevents automated denial of service against AI endpoints
    const ipCheck = await checkRateLimit({
      scope: 'ai:ip',
      key: ip,
      limit: RATE_LIMIT_CONFIG.AI_IP.limit,
      windowSeconds: RATE_LIMIT_CONFIG.AI_IP.windowSeconds,
    });
    if (!ipCheck.allowed) {
      return rateLimitResponse(
        ipCheck.retryAfter,
        'تم تجاوز الحد الأقصى لعمليات الذكاء الاصطناعي من هذا الجهاز. يرجى المحاولة لاحقاً.'
      );
    }

    // 2. Per-user rate limiting (SEC-04): Max 15 AI requests per user/hour to conserve Gemini API quotas
    const userCheck = await checkRateLimit({
      scope: 'ai:user',
      key: authUser.id,
      limit: RATE_LIMIT_CONFIG.AI_USER.limit,
      windowSeconds: RATE_LIMIT_CONFIG.AI_USER.windowSeconds,
    });
    if (!userCheck.allowed) {
      return rateLimitResponse(
        userCheck.retryAfter,
        'لقد استنفدت الحد المسموح به من طلبات الذكاء الاصطناعي (15 طلباً في الساعة). يرجى المحاولة لاحقاً.'
      );
    }

    const body = await req.json().catch(() => ({}));
    const projectTitle = typeof body.projectTitle === 'string' ? body.projectTitle.trim() : '';
    const teamName = typeof body.teamName === 'string' ? body.teamName.trim() : 'Project Team';
    const domain = typeof body.domain === 'string' ? body.domain.trim() : 'Cross-Disciplinary';
    const goal = typeof body.goal === 'string' ? body.goal.trim() : 'Complete practical project deliverables';
    const deadlineWeeks = Number(body.deadlineWeeks) || 12;
    const lang = body.lang === 'en' ? 'en' : 'ar';

    const teamMembers = Array.isArray(body.teamMembers) && body.teamMembers.length > 0
      ? body.teamMembers
      : [
          {
            name: authUser.fullName || authUser.name,
            role: 'Team Lead',
            domain: authUser.college || 'Cross-Disciplinary',
            skills: authUser.skills,
          },
        ];

    const input: ProjectBreakdownInput = {
      projectTitle: projectTitle || 'Practical Academic Project',
      teamName,
      domain,
      goal,
      teamMembers,
      deadlineWeeks,
      lang,
    };

    try {
      const result = await generateProjectPlan(input);
      return NextResponse.json(result);
    } catch (planError) {
      if (planError instanceof AiUnavailableError) {
        return NextResponse.json(
          { error: 'المساعد الذكي غير متاح الآن، حاول مرة أخرى بعد قليل.' },
          { status: 503 }
        );
      }
      throw planError;
    }
  } catch (error) {
    console.error('AI project-assistant error:', error);
    return NextResponse.json({ error: 'حدث خطأ أثناء إعداد خطة المشروع' }, { status: 500 });
  }
}
