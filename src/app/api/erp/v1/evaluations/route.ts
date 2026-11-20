// src/app/api/erp/v1/evaluations/route.ts
/**
 * POST /api/erp/v1/evaluations
 * Independent Company Professional Evaluation API for Elite Synergy Company ERP (Section 6 & 7).
 *
 * Architectural Rule:
 *  - This endpoint manages ONLY professional company evaluations (CompanyProjectEvaluation).
 *  - It has ZERO authority over instructor academic grades (ProjectGrade).
 *  - Academic and professional evaluation workflows remain strictly isolated.
 */
import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';
import prisma from '@/lib/prisma';
import { verifyErpM2mRequest } from '@/lib/services/erpAuth';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  // Machine-to-Machine data-changing operation: Strictly requires HMAC signature binding method,
  // path, timestamp, nonce, idempotency key, and raw body SHA-256 (no silent fallback).
  const erpAuth = await verifyErpM2mRequest(req, { requireIdempotencyKey: true });
  if (!erpAuth) {
    return NextResponse.json(
      { error: 'Unauthorized: Valid ERP HMAC signature with fresh timestamp, nonce, and idempotency key required' },
      { status: 401 }
    );
  }

  const idempotencyKey =
    req.headers.get('x-idempotency-key') || req.headers.get('idempotency-key') || null;

  let rawBody = '';
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json({ error: 'Failed to read request body' }, { status: 400 });
  }

  let body: any;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  // Exact deterministic request body SHA-256 hash, identical to HMAC signature binding rule
  const payloadHash = createHash('sha256').update(rawBody).digest('hex');

  // 1. Durable Idempotency Check for Company Evaluations (Duplicate-delivery protection)
  if (idempotencyKey) {
    const existingSync = await prisma.erpSyncAudit.findUnique({
      where: { idempotencyKey },
    });
    if (existingSync) {
      const storedDetails = existingSync.details as any;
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
  }

  const {
    projectId,
    studentId: rawStudentId,
    studentEmail,
    status = 'APPROVED',
    solutionQuality,
    implementationQuality,
    professionalStandards,
    marketRelevance,
    feedback,
    isPublished = true,
  } = body;

  if (!projectId || (!rawStudentId && !studentEmail)) {
    return NextResponse.json(
      { error: 'Missing required fields: projectId and studentId (or studentEmail) are required.' },
      { status: 400 }
    );
  }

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
        ...(studentEmail ? [{ email: studentEmail.toLowerCase().trim() }] : []),
      ],
      userRole: 'STUDENT',
    },
    select: { id: true, name: true, email: true },
  });

  if (!student) {
    return NextResponse.json({ error: 'Student not found or not a student account.' }, { status: 404 });
  }

  // Save/Update Company Professional Evaluation ONLY (immutable isolation from academic grades)
  const evaluation = await prisma.companyProjectEvaluation.upsert({
    where: {
      projectId_studentId: {
        projectId: project.id,
        studentId: student.id,
      },
    },
    create: {
      projectId: project.id,
      studentId: student.id,
      evaluatorEmail: erpAuth.actor,
      status: String(status).toUpperCase(),
      solutionQuality: solutionQuality ? String(solutionQuality).slice(0, 100) : null,
      implementationQuality: implementationQuality ? String(implementationQuality).slice(0, 100) : null,
      professionalStandards: professionalStandards ? String(professionalStandards).slice(0, 100) : null,
      marketRelevance: marketRelevance ? String(marketRelevance).slice(0, 100) : null,
      feedback: feedback ? String(feedback).slice(0, 2000) : null,
      isPublished: Boolean(isPublished),
      evaluatedAt: new Date(),
    },
    update: {
      evaluatorEmail: erpAuth.actor,
      status: String(status).toUpperCase(),
      solutionQuality: solutionQuality ? String(solutionQuality).slice(0, 100) : null,
      implementationQuality: implementationQuality ? String(implementationQuality).slice(0, 100) : null,
      professionalStandards: professionalStandards ? String(professionalStandards).slice(0, 100) : null,
      marketRelevance: marketRelevance ? String(marketRelevance).slice(0, 100) : null,
      feedback: feedback ? String(feedback).slice(0, 2000) : null,
      isPublished: Boolean(isPublished),
      evaluatedAt: new Date(),
    },
  });

  const evaluationPayload = {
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

  if (idempotencyKey) {
    try {
      await prisma.erpSyncAudit.create({
        data: {
          sourceSystem: 'COMPANY_ERP',
          syncType: 'COMPANY_EVALUATION',
          idempotencyKey,
          status: 'SUCCESS',
          recordsCount: 1,
          details: {
            payloadHash,
            evaluation: evaluationPayload,
          } as any,
          initiatedBy: erpAuth.actor,
        },
      });
    } catch (auditErr: any) {
      if (auditErr?.code === 'P2002') {
        const existing = await prisma.erpSyncAudit.findUnique({ where: { idempotencyKey } });
        if (existing) {
          const storedDetails = existing.details as any;
          if (storedDetails?.payloadHash && storedDetails.payloadHash !== payloadHash) {
            return NextResponse.json(
              { error: 'Idempotency Conflict: Idempotency-Key already used with a different request payload.' },
              { status: 409 }
            );
          }
        }
      }
    }
  }

  return NextResponse.json({
    success: true,
    message: 'Company professional evaluation recorded successfully',
    evaluation: evaluationPayload,
  });
}
