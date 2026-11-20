// src/app/api/erp/v1/evaluations/route.ts
/**
 * POST /api/erp/v1/evaluations
 * Independent Company Professional Evaluation API for Elite Synergy Company ERP (F-08).
 *
 * Architectural Rules:
 *  - Manages ONLY professional company evaluations (CompanyProjectEvaluation).
 *  - ZERO authority over instructor academic grades (ProjectGrade) or SkillExchangeGrade.
 *  - Draft by default (isPublished defaults to false unless explicitly set to true).
 *  - Existing published evaluations cannot be silently overwritten (409 Conflict).
 *  - Evaluation write + ErpSyncAudit idempotency record are committed atomically in a single transaction.
 */
import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';
import prisma from '@/lib/prisma';
import { verifyErpM2mRequest } from '@/lib/services/erpAuth';
import { sanitizeUserText } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

const VALID_EVALUATION_STATUSES = new Set(['PENDING', 'APPROVED', 'NEEDS_REVISION', 'REJECTED']);

class PublishedEvaluationOverwriteError extends Error {}

export async function POST(req: NextRequest) {
  let rawBody = '';
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json({ error: 'Failed to read request body' }, { status: 400 });
  }

  // Machine-to-Machine data-changing operation: Strictly requires HMAC signature binding method,
  // path, timestamp, nonce, idempotency key, and raw body SHA-256 (no silent fallback).
  const erpAuth = await verifyErpM2mRequest(req, { requireIdempotencyKey: true, rawBody });
  if (!erpAuth) {
    return NextResponse.json(
      { error: 'Unauthorized: Valid ERP HMAC signature with fresh timestamp, nonce, and idempotency key required' },
      { status: 401 }
    );
  }

  const idempotencyKey = (
    req.headers.get('x-idempotency-key') ||
    req.headers.get('idempotency-key') ||
    ''
  ).trim();
  if (!idempotencyKey) {
    return NextResponse.json({ error: 'Missing required x-idempotency-key header' }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  // Exact deterministic request body SHA-256 hash, identical to HMAC signature binding rule
  const payloadHash = createHash('sha256').update(rawBody).digest('hex');

  // 1. Fast-path durable idempotency lookup
  const existingSync = await prisma.erpSyncAudit.findUnique({
    where: { idempotencyKey },
  });
  if (existingSync) {
    const storedDetails = existingSync.details as { payloadHash?: string; evaluation?: unknown } | null;
    if (storedDetails?.payloadHash && storedDetails.payloadHash !== payloadHash) {
      return NextResponse.json(
        { error: 'Idempotency Conflict: Idempotency-Key already used with a different request payload.' },
        { status: 409 }
      );
    }
    return NextResponse.json({
      success: true,
      idempotentReplay: true,
      auditId: existingSync.id,
      message: 'Company professional evaluation recorded successfully (idempotent replay)',
      evaluation: storedDetails?.evaluation,
    });
  }

  const projectId = typeof body.projectId === 'string' ? body.projectId.trim() : '';
  const rawStudentId = typeof body.studentId === 'string' ? body.studentId.trim() : '';
  const studentEmail = typeof body.studentEmail === 'string' ? body.studentEmail.toLowerCase().trim() : '';

  if (!projectId || (!rawStudentId && !studentEmail)) {
    return NextResponse.json(
      { error: 'Missing required fields: projectId and studentId (or studentEmail) are required.' },
      { status: 400 }
    );
  }

  if (studentEmail && !studentEmail.endsWith('@fa-hists.edu.eg')) {
    return NextResponse.json(
      { error: 'Invalid studentEmail domain: must end with @fa-hists.edu.eg' },
      { status: 400 }
    );
  }

  const normalizedStatus =
    body.status === undefined ? 'PENDING' : String(body.status).toUpperCase().trim();
  if (!VALID_EVALUATION_STATUSES.has(normalizedStatus)) {
    return NextResponse.json(
      { error: 'Invalid status. Allowed values: PENDING, APPROVED, NEEDS_REVISION, REJECTED' },
      { status: 400 }
    );
  }

  // Draft-by-default: never auto-publish unless caller explicitly passes isPublished: true
  if (body.isPublished !== undefined && typeof body.isPublished !== 'boolean') {
    return NextResponse.json({ error: 'isPublished must be a boolean' }, { status: 400 });
  }
  const publishFlag = body.isPublished === true;

  // Verify project exists
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, title: true },
  });
  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  // Resolve student
  const student = await prisma.user.findFirst({
    where: {
      OR: [
        ...(rawStudentId ? [{ id: rawStudentId }] : []),
        ...(studentEmail ? [{ email: studentEmail }] : []),
      ],
      userRole: 'STUDENT',
    },
    select: { id: true, name: true, email: true },
  });

  if (!student) {
    return NextResponse.json({ error: 'Student not found or not a student account.' }, { status: 404 });
  }

  const cleanField = (val: unknown, maxLen: number): string | null =>
    typeof val === 'string' && val.trim() ? sanitizeUserText(val).slice(0, maxLen) : null;

  const evalData = {
    evaluatorEmail: erpAuth.actor,
    status: normalizedStatus,
    solutionQuality: cleanField(body.solutionQuality, 100),
    implementationQuality: cleanField(body.implementationQuality, 100),
    professionalStandards: cleanField(body.professionalStandards, 100),
    marketRelevance: cleanField(body.marketRelevance, 100),
    feedback: cleanField(body.feedback, 2000),
    isPublished: publishFlag,
    evaluatedAt: new Date(),
  };

  try {
    // 2. Atomic transaction: enforce immutability of already-published evaluations + upsert + audit/idempotency lock
    const evaluationPayload = await prisma.$transaction(async (tx) => {
      const existingEval = await tx.companyProjectEvaluation.findUnique({
        where: {
          projectId_studentId: {
            projectId: project.id,
            studentId: student.id,
          },
        },
        select: { id: true, isPublished: true },
      });

      if (existingEval?.isPublished) {
        throw new PublishedEvaluationOverwriteError(
          'Published company evaluation is immutable and cannot be silently overwritten.'
        );
      }

      const evaluation = await tx.companyProjectEvaluation.upsert({
        where: {
          projectId_studentId: {
            projectId: project.id,
            studentId: student.id,
          },
        },
        create: {
          projectId: project.id,
          studentId: student.id,
          ...evalData,
        },
        update: evalData,
      });

      const payload = {
        id: evaluation.id,
        projectId: evaluation.projectId,
        studentId: evaluation.studentId,
        status: evaluation.status,
        solutionQuality: evaluation.solutionQuality,
        implementationQuality: evaluation.implementationQuality,
        professionalStandards: evaluation.professionalStandards,
        marketRelevance: evaluation.marketRelevance,
        feedback: evaluation.feedback,
        isPublished: evaluation.isPublished,
        evaluatedAt: evaluation.evaluatedAt,
        evaluator: erpAuth.actor,
      };

      await tx.erpSyncAudit.create({
        data: {
          sourceSystem: 'COMPANY_ERP',
          syncType: 'COMPANY_EVALUATION',
          idempotencyKey,
          status: 'SUCCESS',
          recordsCount: 1,
          details: {
            payloadHash,
            evaluation: payload,
          },
          initiatedBy: erpAuth.actor,
        },
      });

      return payload;
    });

    return NextResponse.json({
      success: true,
      message: 'Company professional evaluation recorded successfully',
      evaluation: evaluationPayload,
    });
  } catch (err: unknown) {
    if (err instanceof PublishedEvaluationOverwriteError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }

    const code = (err as { code?: string })?.code;
    if (code === 'P2002') {
      const existing = await prisma.erpSyncAudit.findUnique({ where: { idempotencyKey } });
      if (existing) {
        const storedDetails = existing.details as { payloadHash?: string; evaluation?: unknown } | null;
        if (storedDetails?.payloadHash && storedDetails.payloadHash !== payloadHash) {
          return NextResponse.json(
            { error: 'Idempotency Conflict: Idempotency-Key already used with a different request payload.' },
            { status: 409 }
          );
        }
        return NextResponse.json({
          success: true,
          idempotentReplay: true,
          auditId: existing.id,
          message: 'Company professional evaluation recorded successfully (idempotent replay)',
          evaluation: storedDetails?.evaluation,
        });
      }
    }

    console.error('Company evaluation persistence error:', code || 'UNKNOWN');
    return NextResponse.json(
      { error: 'Failed to record company professional evaluation' },
      { status: 500 }
    );
  }
}
