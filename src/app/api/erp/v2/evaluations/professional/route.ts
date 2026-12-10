// GET  /api/erp/v2/evaluations/professional?caseId= -> { items: [evaluation] }
// POST /api/erp/v2/evaluations/professional { caseId, studentId, scorePercent, notes?, published } -> evaluation
// Percentage-based company evaluation, separate from the instructor's academic grade.
// A published evaluation is final: overwriting it returns 409.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { NO_STORE, auditErp, guardErp, jsonError, parseJsonObject } from '@/lib/services/erpV2';
import { sanitizeUserText } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

const select = {
  id: true,
  caseId: true,
  studentId: true,
  scorePercent: true,
  notes: true,
  published: true,
  createdAt: true,
} as const;

function serialize(e: { createdAt: Date } & Record<string, unknown>) {
  return { ...e, createdAt: e.createdAt.toISOString() };
}

export async function GET(req: NextRequest) {
  const guard = await guardErp(req);
  if (!guard.ok) return guard.response;

  const caseId = new URL(req.url).searchParams.get('caseId')?.trim();
  if (!caseId) return jsonError('caseId is required', 400);

  const rows = await prisma.caseProfessionalEvaluation.findMany({
    where: { caseId },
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

  const caseId = typeof body.caseId === 'string' ? body.caseId.trim() : '';
  const studentId = typeof body.studentId === 'string' ? body.studentId.trim() : '';
  const score = body.scorePercent;
  if (!caseId || !studentId) return jsonError('caseId and studentId are required', 400);
  if (typeof score !== 'number' || !Number.isInteger(score) || score < 0 || score > 100) {
    return jsonError('scorePercent must be an integer from 0 to 100', 400);
  }
  if (body.published !== undefined && typeof body.published !== 'boolean') {
    return jsonError('published must be a boolean', 400);
  }
  const published = body.published === true; // draft by default
  const notes = sanitizeUserText(body.notes).slice(0, 2000) || null;

  const [theCase, student] = await Promise.all([
    prisma.companyCase.findUnique({ where: { id: caseId }, select: { id: true } }),
    prisma.user.findUnique({ where: { id: studentId }, select: { id: true, userRole: true } }),
  ]);
  if (!theCase) return jsonError('caseId not found', 400);
  if (!student || student.userRole !== 'STUDENT') return jsonError('studentId is not a student', 400);

  const existing = await prisma.caseProfessionalEvaluation.findUnique({
    where: { caseId_studentId: { caseId, studentId } },
    select: { published: true },
  });
  if (existing?.published) return jsonError('Evaluation is already published and cannot be changed', 409);

  const saved = await prisma.caseProfessionalEvaluation.upsert({
    where: { caseId_studentId: { caseId, studentId } },
    create: { caseId, studentId, scorePercent: score, notes, published, evaluatorEmail: guard.erp.actor },
    update: { scorePercent: score, notes, published, evaluatorEmail: guard.erp.actor },
    select,
  });
  await auditErp(guard.erp.actor, 'CASE_EVALUATION_SAVE', saved.id, { caseId, studentId, score, published });
  return NextResponse.json(serialize(saved), { status: existing ? 200 : 201 });
}
