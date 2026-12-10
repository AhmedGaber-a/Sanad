// GET  /api/erp/v2/security-reviews?submissionId= -> { items: [review] }
// POST /api/erp/v2/security-reviews { submissionId, result: PASSED | ISSUE, notes? } -> review   (ADMIN, REVIEWER)
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { NO_STORE, auditErp, guardErp, jsonError, parseJsonObject } from '@/lib/services/erpV2';
import { sanitizeUserText } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

const select = { id: true, submissionId: true, result: true, notes: true, reviewedBy: true, createdAt: true } as const;

function serialize(r: { createdAt: Date } & Record<string, unknown>) {
  return { ...r, createdAt: r.createdAt.toISOString() };
}

export async function GET(req: NextRequest) {
  const guard = await guardErp(req, { roles: ['ADMIN', 'REVIEWER'] });
  if (!guard.ok) return guard.response;

  const submissionId = new URL(req.url).searchParams.get('submissionId')?.trim();
  const rows = await prisma.securityReview.findMany({
    where: submissionId ? { submissionId } : undefined,
    select,
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  return NextResponse.json({ items: rows.map(serialize) }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const guard = await guardErp(req, { roles: ['ADMIN', 'REVIEWER'], hasBody: true });
  if (!guard.ok) return guard.response;
  const body = parseJsonObject(guard.rawBody);
  if (!body) return jsonError('Invalid JSON body', 400);

  const submissionId = typeof body.submissionId === 'string' ? body.submissionId.trim() : '';
  const result = typeof body.result === 'string' ? body.result.toUpperCase() : '';
  if (!submissionId) return jsonError('submissionId is required', 400);
  if (result !== 'PASSED' && result !== 'ISSUE') return jsonError('result must be PASSED or ISSUE', 400);
  const notes = sanitizeUserText(body.notes).slice(0, 2000) || null;

  // The ERP lists solo and team submissions together, so the id may belong to either table.
  const [solo, team] = await Promise.all([
    prisma.soloSubmission.findUnique({ where: { id: submissionId }, select: { id: true } }),
    prisma.teamSubmission.findUnique({ where: { id: submissionId }, select: { id: true } }),
  ]);
  if (!solo && !team) return jsonError('submissionId not found', 400);

  const review = await prisma.securityReview.create({
    data: { submissionId, result, notes, reviewedBy: guard.erp.actor },
    select,
  });
  await auditErp(guard.erp.actor, 'SECURITY_REVIEW', submissionId, { result });
  return NextResponse.json(serialize(review), { status: 201 });
}
