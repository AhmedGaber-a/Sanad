// src/app/api/ai/match-team/route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { clientIp } from '@/lib/services/ipRisk';
import {
  checkRateLimit,
  rateLimitResponse,
  RATE_LIMIT_CONFIG,
} from '@/lib/services/rateLimit';
import { matchStudentToTeams, StudentProfileInput, AvailableTeamInput } from '@/lib/services/aiService';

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

    // Use body fields if provided, otherwise default to authenticated user's profile
    const studentInput: StudentProfileInput = {
      name: body.name || authUser.fullName || authUser.name,
      college: body.college || authUser.college,
      specialty: body.specialty || authUser.specialty,
      skills: Array.isArray(body.skills) && body.skills.length > 0 ? body.skills : (authUser.skills || []),
      bio: body.bio || authUser.bio || undefined,
      points: authUser.points,
    };

    // Query active teams with open slots
    const teamsFromDb = await prisma.team.findMany({
      where: {
        slots: { gt: 0 },
      },
      include: {
        project: {
          select: {
            title: true,
            domain: true,
          },
        },
        members: {
          include: {
            user: {
              select: {
                name: true,
              },
            },
          },
        },
      },
      take: 20,
    });

    const teamsInput: AvailableTeamInput[] = teamsFromDb.map((t) => ({
      id: t.id,
      name: t.name,
      projectTitle: t.project?.title,
      domain: t.project?.domain,
      goal: t.goal || undefined,
      level: t.level,
      slots: t.slots,
      maxSlots: t.maxSlots,
      existingMembers: t.members.map((m) => ({
        name: m.user.name,
        role: m.role,
        domain: m.domain,
      })),
    }));

    const result = await matchStudentToTeams(studentInput, teamsInput);
    return NextResponse.json(result);
  } catch (error) {
    console.error('AI match-team error:', error);
    return NextResponse.json({ error: 'حدث خطأ أثناء مطابقة الفرق الذكية' }, { status: 500 });
  }
}
