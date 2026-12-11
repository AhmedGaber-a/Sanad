// GET, POST /api/erp/v2/evaluations/professional
import { NextRequest, NextResponse } from 'next/server';
import erpDb from '@/lib/erp/db';
import {
  isValidScorePercent,
  parseNonEmptyString,
  parseOptionalNote,
} from '@/lib/erp/validation';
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
    const rawCaseId = req.nextUrl.searchParams.get('caseId');
    const caseId = rawCaseId ? parseNonEmptyString(rawCaseId, 100) : null;
    if (rawCaseId && rawCaseId.trim().length > 0 && !caseId) {
      return NextResponse.json({ error: 'Invalid caseId query parameter' }, { status: 400 });
    }

    const items = await erpDb.professionalEvaluation.findMany({
      where: caseId ? { caseId } : undefined,
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ items }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return erpV2ServerError('evaluations.professional.list', err);
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireErpV2Context(req);
  if (!guard.ok) return guard.response;

  const parsed = await parseJsonObject(req);
  if (!parsed.ok) return parsed.response;

  const caseId = parseNonEmptyString(parsed.data.caseId, 100);
  if (!caseId) {
    return NextResponse.json({ error: 'caseId is required' }, { status: 400 });
  }

  const studentId = parseNonEmptyString(parsed.data.studentId, 100);
  if (!studentId) {
    return NextResponse.json({ error: 'studentId is required' }, { status: 400 });
  }

  if (!isValidScorePercent(parsed.data.scorePercent)) {
    return NextResponse.json(
      { error: 'scorePercent must be an integer between 0 and 100' },
      { status: 400 }
    );
  }
  const scorePercent = parsed.data.scorePercent;

  const notesResult = parseOptionalNote(parsed.data.notes);
  if (!notesResult.ok) {
    return NextResponse.json(
      { error: 'notes must be a string up to 2000 characters' },
      { status: 400 }
    );
  }

  if (parsed.data.published !== undefined && typeof parsed.data.published !== 'boolean') {
    return NextResponse.json({ error: 'published must be a boolean' }, { status: 400 });
  }
  const published = parsed.data.published ?? false;

  try {
    const targetCase = await erpDb.companyCase.findUnique({
      where: { id: caseId },
      select: { id: true },
    });
    if (!targetCase) {
      return NextResponse.json({ error: 'Case not found' }, { status: 404 });
    }

    const existing = await erpDb.professionalEvaluation.findUnique({
      where: { caseId },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: 'Evaluation already exists for this case' },
        { status: 409 }
      );
    }

    const item = await erpDb.$transaction(async (tx) => {
      const created = await tx.professionalEvaluation.create({
        data: {
          caseId,
          studentId,
          scorePercent,
          notes: notesResult.value,
          published,
        },
      });

      await writeErpAuditLog(tx, {
        actor: guard.auth.actor,
        action: 'evaluation.professional.create',
        targetType: 'ProfessionalEvaluation',
        targetId: created.id,
        details: { caseId, studentId, scorePercent, published },
      });

      return created;
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    if (getPrismaErrorCode(err) === 'P2002') {
      return NextResponse.json(
        { error: 'Evaluation already exists for this case' },
        { status: 409 }
      );
    }
    return erpV2ServerError('evaluations.professional.create', err);
  }
}
