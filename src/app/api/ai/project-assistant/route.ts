// src/app/api/ai/project-assistant/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/services/authService';
import { generateProjectPlan, ProjectBreakdownInput } from '@/lib/services/aiService';
import { checkRateLimit, tooMany } from '@/lib/services/limits';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً' }, { status: 401 });
    }

    const allowed = await checkRateLimit(`ai-assistant:${authUser.id}`, 15);
    if (!allowed) {
      return tooMany('تجاوزت الحد المسموح من استفسارات المساعد الذكي (15 في الساعة). يرجى المحاولة لاحقاً');
    }

    const body = await req.json().catch(() => ({}));
    const projectTitle = typeof body.projectTitle === 'string' ? body.projectTitle.trim() : '';
    const teamName = typeof body.teamName === 'string' ? body.teamName.trim() : 'Project Team';
    const domain = typeof body.domain === 'string' ? body.domain.trim() : 'Cross-Disciplinary';
    const goal = typeof body.goal === 'string' ? body.goal.trim() : 'Complete practical project deliverables';
    const deadlineWeeks = Number(body.deadlineWeeks) || 12;

    const teamMembers = Array.isArray(body.teamMembers) && body.teamMembers.length > 0
      ? body.teamMembers
      : [
          {
            name: authUser.fullName || authUser.name,
            role: 'Team Lead',
            domain: 'Engineering',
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
    };

    const result = await generateProjectPlan(input);
    return NextResponse.json(result);
  } catch (error) {
    console.error('AI project-assistant error:', error);
    return NextResponse.json({ error: 'حدث خطأ أثناء إعداد خطة المشروع' }, { status: 500 });
  }
}
