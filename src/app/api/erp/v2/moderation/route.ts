// POST /api/erp/v2/moderation { communityItemId, decision: CORRECT | WRONG } -> { success: true }
// Staff feedback on the AI moderation decision for a community post. Stored in the audit log
// so it can be used later to tune the AI filter.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { auditErp, guardErp, jsonError, parseJsonObject } from '@/lib/services/erpV2';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const guard = await guardErp(req, { roles: ['ADMIN', 'MODERATOR'], hasBody: true });
  if (!guard.ok) return guard.response;
  const body = parseJsonObject(guard.rawBody);
  if (!body) return jsonError('Invalid JSON body', 400);

  const communityItemId = typeof body.communityItemId === 'string' ? body.communityItemId.trim() : '';
  const decision = typeof body.decision === 'string' ? body.decision.toUpperCase() : '';
  if (!communityItemId) return jsonError('communityItemId is required', 400);
  if (decision !== 'CORRECT' && decision !== 'WRONG') return jsonError('decision must be CORRECT or WRONG', 400);

  const post = await prisma.post.findUnique({
    where: { id: communityItemId },
    select: { id: true, moderationStatus: true },
  });
  if (!post) return jsonError('Community item not found', 404);

  await auditErp(guard.erp.actor, 'AI_MODERATION_FEEDBACK', post.id, {
    decision,
    moderationStatus: post.moderationStatus,
  });
  return NextResponse.json({ success: true });
}
