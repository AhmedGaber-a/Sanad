// POST /api/erp/v2/cases/:id/transition { toState, note? } -> case   (ADMIN, REVIEWER)
// Only the next state in the workflow is allowed, so a case cannot skip a review step.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { CASE_STATES, nextCaseState, serializeCase } from '@/lib/services/erpCases';
import { auditErp, guardErp, jsonError, parseJsonObject } from '@/lib/services/erpV2';
import { sanitizeUserText } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const guard = await guardErp(req, { roles: ['ADMIN', 'REVIEWER'], hasBody: true });
  if (!guard.ok) return guard.response;
  const body = parseJsonObject(guard.rawBody);
  if (!body) return jsonError('Invalid JSON body', 400);

  const toState = typeof body.toState === 'string' ? body.toState.toUpperCase() : '';
  if (!(CASE_STATES as readonly string[]).includes(toState)) return jsonError('Invalid toState', 400);
  const note = sanitizeUserText(body.note).slice(0, 1000);

  const current = await prisma.companyCase.findUnique({ where: { id: params.id }, select: { state: true } });
  if (!current) return jsonError('Case not found', 404);
  if (nextCaseState(current.state) !== toState) {
    return jsonError(`Cannot move from ${current.state} to ${toState}`, 409);
  }

  // updateMany with the old state makes the transition atomic: a concurrent move loses with 409.
  const moved = await prisma.companyCase.updateMany({
    where: { id: params.id, state: current.state },
    data: { state: toState },
  });
  if (moved.count !== 1) return jsonError('Case was changed by someone else, reload and retry', 409);

  const updated = await prisma.companyCase.findUnique({
    where: { id: params.id },
    include: { company: { select: { name: true } } },
  });
  await auditErp(guard.erp.actor, 'CASE_TRANSITION', params.id, { from: current.state, to: toState, note });
  return NextResponse.json(serializeCase(updated!));
}
