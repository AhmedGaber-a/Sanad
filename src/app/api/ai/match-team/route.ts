// src/app/api/ai/match-team/route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { matchStudentToTeams, StudentProfileInput, AvailableTeamInput } from '@/lib/services/aiService';
import { checkRateLimit, tooMany } from '@/lib/services/limits';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً' }, { status: 401 });
    }

    const allowed = await checkRateLimit(`ai-match:${authUser.id}`, 15);
    if (!allowed) {
      return tooMany('تجاوزت الحد المسموح من استفسارات التوافق مع الفرق (15 في الساعة). يرجى المحاولة لاحقاً');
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
