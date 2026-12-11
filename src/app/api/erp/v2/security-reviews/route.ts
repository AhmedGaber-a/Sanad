// GET, POST /api/erp/v2/security-reviews
import { NextRequest, NextResponse } from 'next/server';
import erpDb from '@/lib/erp/db';
import {
  isValidSecurityReviewResult,
  parseNonEmptyString,
  parseOptionalNote,
} from '@/lib/erp/validation';
import {
  erpV2ServerError,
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
    const rawSubmissionId = req.nextUrl.searchParams.get('submissionId');
    const submissionId = rawSubmissionId ? parseNonEmptyString(rawSubmissionId, 100) : null;
    if (rawSubmissionId && rawSubmissionId.trim().length > 0 && !submissionId) {
      return NextResponse.json({ error: 'Invalid submissionId query parameter' }, { status: 400 });
    }

    const items = await erpDb.securityReview.findMany({
      where: submissionId ? { submissionId } : undefined,
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ items }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return erpV2ServerError('securityReviews.list', err);
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireErpV2Context(req);
  if (!guard.ok) return guard.response;

  const parsed = await parseJsonObject(req);
  if (!parsed.ok) return parsed.response;

  const submissionId = parseNonEmptyString(parsed.data.submissionId, 100);
  if (!submissionId) {
    return NextResponse.json({ error: 'submissionId is required' }, { status: 400 });
  }

  if (!isValidSecurityReviewResult(parsed.data.result)) {
    return NextResponse.json(
      { error: 'result must be PASSED or ISSUE' },
      { status: 400 }
    );
  }
  const result = parsed.data.result;

  const notesResult = parseOptionalNote(parsed.data.notes);
  if (!notesResult.ok) {
    return NextResponse.json(
      { error: 'notes must be a string up to 2000 characters' },
      { status: 400 }
    );
  }

  const byStaff = guard.auth.actor;

  try {
    const item = await erpDb.$transaction(async (tx) => {
      const created = await tx.securityReview.create({
        data: {
          submissionId,
          result,
          notes: notesResult.value,
          byStaff,
        },
      });

      await writeErpAuditLog(tx, {
        actor: byStaff,
        action: 'security_review.create',
        targetType: 'SecurityReview',
        targetId: created.id,
        details: { submissionId, result },
      });

      return created;
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    return erpV2ServerError('securityReviews.create', err);
  }
}
