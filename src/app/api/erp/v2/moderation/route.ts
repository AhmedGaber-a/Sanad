// GET, POST /api/erp/v2/moderation
import { NextRequest, NextResponse } from 'next/server';
import erpDb from '@/lib/erp/db';
import { isValidModerationDecision, parseNonEmptyString } from '@/lib/erp/validation';
import {
  erpV2ServerError,
  getPrismaErrorCode,
  NO_STORE_HEADERS,
  parseJsonObject,
  requireErpV2Context,
  writeErpAuditLog,
} from '@/lib/erp/v2Route';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = await requireErpV2Context(req);
  if (!guard.ok) return guard.response;

  try {
    const items = await erpDb.moderationDecision.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ items }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return erpV2ServerError('moderation.list', err);
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireErpV2Context(req);
  if (!guard.ok) return guard.response;

  const parsed = await parseJsonObject(req);
  if (!parsed.ok) return parsed.response;

  const communityItemId = parseNonEmptyString(parsed.data.communityItemId, 100);
  if (!communityItemId) {
    return NextResponse.json({ error: 'communityItemId is required' }, { status: 400 });
  }

  if (!isValidModerationDecision(parsed.data.decision)) {
    return NextResponse.json(
      { error: 'decision must be CORRECT or WRONG' },
      { status: 400 }
    );
  }
  const decision = parsed.data.decision;
  const byStaff = guard.auth.actor;

  try {
    const existing = await erpDb.moderationDecision.findUnique({
      where: {
        communityItemId_byStaff: {
          communityItemId,
          byStaff,
        },
      },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: 'Moderation decision already recorded by this staff member' },
        { status: 409 }
      );
    }

    const item = await erpDb.$transaction(async (tx) => {
      const created = await tx.moderationDecision.create({
        data: {
          communityItemId,
          decision,
          byStaff,
        },
      });

      await writeErpAuditLog(tx, {
        actor: byStaff,
        action: 'moderation.decide',
        targetType: 'ModerationDecision',
        targetId: created.id,
        details: { communityItemId, decision },
      });

      return created;
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    if (getPrismaErrorCode(err) === 'P2002') {
      return NextResponse.json(
        { error: 'Moderation decision already recorded by this staff member' },
        { status: 409 }
      );
    }
    return erpV2ServerError('moderation.create', err);
  }
}
