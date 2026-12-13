// src/app/api/community/posts/[id]/report/route.ts
// Report inappropriate community content cleanly with duplicate-report guard.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { canUseCommunity } from '@/lib/departments';
import { isMissingTableError } from '@/lib/services/learningListService';
import { sanitizeUserText } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

const VALID_REASONS = new Set(['SPAM', 'INAPPROPRIATE', 'HARASSMENT', 'OFF_TOPIC', 'OTHER']);

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const authUser = await getAuthUser(req);
  if (!authUser) {
    return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً' }, { status: 401 });
  }

  const post = await prisma.post.findUnique({
    where: { id: params.id },
    select: { id: true, authorId: true, community: true },
  });
  if (!post) {
    return NextResponse.json({ error: 'المنشور غير موجود' }, { status: 404 });
  }
  if (!canUseCommunity(authUser.college, post.community)) {
    return NextResponse.json({ error: 'هذا المنشور في مجتمع قسم آخر' }, { status: 403 });
  }
  if (post.authorId === authUser.id) {
    return NextResponse.json({ error: 'لا يمكنك الإبلاغ عن منشورك الخاص' }, { status: 400 });
  }

  const body = await req.json().catch(() => ({}));
  const rawReason = typeof body.reason === 'string' ? body.reason.trim().toUpperCase() : 'INAPPROPRIATE';
  const reason = VALID_REASONS.has(rawReason) ? rawReason : 'OTHER';
  const details = typeof body.details === 'string' && body.details.trim()
    ? sanitizeUserText(body.details).slice(0, 500).trim()
    : null;

  try {
    await prisma.postReport.create({
      data: {
        postId: post.id,
        reporterId: authUser.id,
        reason,
        details,
      },
    });
    return NextResponse.json({ success: true, message: 'تم استلام البلاغ وسيتم مراجعته من فريق الإشراف.' }, { status: 201 });
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'P2002') {
      return NextResponse.json({ error: 'سبق أن أرسلت بلاغاً عن هذا المنشور.' }, { status: 409 });
    }
    if (isMissingTableError(err)) {
      // Safe fallback to ErpAuditLog before PostReport table migration is deployed
      await prisma.erpAuditLog.create({
        data: {
          actor: authUser.email,
          action: 'COMMUNITY_POST_REPORT',
          target: post.id,
          payload: { reason, details, reporterId: authUser.id },
        },
      }).catch(() => {});
      return NextResponse.json({ success: true, message: 'تم استلام البلاغ وسيتم مراجعته من فريق الإشراف.' }, { status: 201 });
    }
    console.error('Report community post error:', err);
    return NextResponse.json({ error: 'تعذر إرسال البلاغ' }, { status: 500 });
  }
}
