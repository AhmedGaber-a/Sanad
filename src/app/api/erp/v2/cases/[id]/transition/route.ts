// POST /api/erp/v2/cases/[id]/transition
import { NextRequest, NextResponse } from 'next/server';
import erpDb from '@/lib/erp/db';
import { canTransitionCase, isCaseState } from '@/lib/erp/caseStateMachine';
import { parseNonEmptyString, parseOptionalNote } from '@/lib/erp/validation';
import {
  erpV2ServerError,
  parseJsonObject,
  requireErpV2Context,
  writeErpAuditLog,
} from '@/lib/erp/v2Route';

export const dynamic = 'force-dynamic';

class CaseTransitionConflictError extends Error {}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const guard = await requireErpV2Context(req);
  if (!guard.ok) return guard.response;

  const caseId = parseNonEmptyString(params?.id, 100);
  if (!caseId) {
    return NextResponse.json({ error: 'Invalid case id' }, { status: 400 });
  }

  const parsed = await parseJsonObject(req);
  if (!parsed.ok) return parsed.response;

  if (!isCaseState(parsed.data.toState)) {
    return NextResponse.json({ error: 'Valid toState is required' }, { status: 400 });
  }
  const toState = parsed.data.toState;

  const noteResult = parseOptionalNote(parsed.data.note);
  if (!noteResult.ok) {
    return NextResponse.json(
      { error: 'note must be a string up to 2000 characters' },
      { status: 400 }
    );
  }

  try {
    const existing = await erpDb.companyCase.findUnique({ where: { id: caseId } });
    if (!existing) {
      return NextResponse.json({ error: 'Case not found' }, { status: 404 });
    }

    if (!canTransitionCase(existing.state, toState)) {
      return NextResponse.json(
        { error: `Invalid transition from ${existing.state} to ${toState}` },
        { status: 409 }
      );
    }

    const result = await erpDb.$transaction(async (tx) => {
      const claimed = await tx.companyCase.updateMany({
        where: { id: existing.id, state: existing.state },
        data: { state: toState },
      });
      if (claimed.count === 0) {
        throw new CaseTransitionConflictError();
      }

      const item = await tx.companyCase.findUnique({ where: { id: existing.id } });
      const event = await tx.caseEvent.create({
        data: {
          caseId: existing.id,
          fromState: existing.state,
          toState,
          byStaff: guard.auth.actor,
          note: noteResult.value,
        },
      });

      await writeErpAuditLog(tx, {
        actor: guard.auth.actor,
        action: 'case.transition',
        targetType: 'CompanyCase',
        targetId: existing.id,
        details: { fromState: existing.state, toState, note: noteResult.value },
      });

      return { item, event };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof CaseTransitionConflictError) {
      return NextResponse.json({ error: 'Invalid concurrent state transition' }, { status: 409 });
    }
    return erpV2ServerError('cases.transition', err);
  }
}
