// src/app/api/erp/v1/academic/sync/route.ts
/**
 * POST /api/erp/v1/academic/sync
 * Secure academic dataset synchronization endpoint for Company ERP pipeline (Section 7, 16 & Data Ownership).
 * Architectural Authority:
 *  - The Official College (@fa-hists.edu.eg) is the sovereign authority and source of truth for all academic records.
 *  - Company ERP acts as the authorized delivery, preparation, and synchronization pipeline.
 * Features:
 *  - Strict ERP Authentication (timing-safe API key with rotation, timestamp replay defense, or JWT)
 *  - Idempotency protection via x-idempotency-key
 *  - Batch size enforcement (max 500 enrollments, 100 courses, 100 offerings, 20 faculties per request)
 *  - Data provenance tracking (sourceSystem = 'OFFICIAL_COLLEGE_VIA_ERP', isOfficial = true)
 *  - Evaluation protection: Never overwrites instructor-assigned grades (ProjectGrade / SkillExchangeGrade)
 *  - Transaction safety with rollback on integrity failures
 *  - Privacy-preserving audit logging in ErpSyncAudit (PII redacted)
 */
import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';
import prisma from '@/lib/prisma';
import { verifyErpRequest, verifyErpM2mRequest } from '@/lib/services/erpAuth';
import { AcademicEnrollmentStatus } from '@prisma/client';

export const dynamic = 'force-dynamic';

const MAX_ENROLLMENTS_PER_BATCH = 500;
const MAX_COURSES_PER_BATCH = 100;
const MAX_OFFERINGS_PER_BATCH = 100;
const MAX_FACULTIES_PER_BATCH = 20;

function maskEmail(email: string): string {
  if (!email || typeof email !== 'string') return '[REDACTED]';
  const parts = email.split('@');
  if (parts.length !== 2) return '[REDACTED]';
  const name = parts[0];
  const domain = parts[1];
  const masked = name.length > 3 ? `${name.slice(0, 2)}***${name.slice(-1)}` : '***';
  return `${masked}@${domain}`;
}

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

  // 1. Durable Idempotency Check (rejection of duplicate key with modified payload)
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
        status: existingSync.status,
        recordsProcessed: existingSync.recordsCount,
        details: existingSync.details,
        stats: storedDetails?.summary || storedDetails?.stats,
        message: 'Official academic data synchronized successfully (idempotent replay)',
      });
    }
  }

  const {
    syncType = 'INCREMENTAL', // 'FULL' | 'INCREMENTAL'
    faculties = [],
    courses = [],
    offerings = [],
    enrollments = [],
  } = body;

  // Enforce batch size limits to protect against DoS and memory exhaustion
  if (
    enrollments.length > MAX_ENROLLMENTS_PER_BATCH ||
    courses.length > MAX_COURSES_PER_BATCH ||
    offerings.length > MAX_OFFERINGS_PER_BATCH ||
    faculties.length > MAX_FACULTIES_PER_BATCH
  ) {
    return NextResponse.json(
      {
        error: 'Payload Too Large: Batch exceeds maximum allowable entities per request.',
        maxLimits: {
          enrollments: MAX_ENROLLMENTS_PER_BATCH,
          courses: MAX_COURSES_PER_BATCH,
          offerings: MAX_OFFERINGS_PER_BATCH,
          faculties: MAX_FACULTIES_PER_BATCH,
        },
        received: {
          enrollments: enrollments.length,
          courses: courses.length,
          offerings: offerings.length,
          faculties: faculties.length,
        },
        message: 'Please paginate or stream academic dataset in smaller batches.',
      },
      { status: 413 }
    );
  }

  const stats = {
    facultiesCreated: 0,
    facultiesUpdated: 0,
    coursesCreated: 0,
    coursesUpdated: 0,
    offeringsCreated: 0,
    offeringsUpdated: 0,
    enrollmentsCreated: 0,
    enrollmentsUpdated: 0,
    skipped: 0,
    errors: [] as string[],
  };

  try {
    await prisma.$transaction(async (tx) => {
      // Step A: Sync Faculties
      for (const f of faculties) {
        if (!f.code || !f.nameAr) {
          stats.skipped++;
          continue;
        }
        const existing = await tx.academicFaculty.findUnique({ where: { code: f.code } });
        if (existing) {
          await tx.academicFaculty.update({
            where: { id: existing.id },
            data: {
              nameAr: f.nameAr,
              nameEn: f.nameEn ?? existing.nameEn,
              isOfficial: true,
              externalId: f.externalId ?? existing.externalId,
            },
          });
          stats.facultiesUpdated++;
        } else {
          await tx.academicFaculty.create({
            data: {
              code: f.code,
              nameAr: f.nameAr,
              nameEn: f.nameEn ?? null,
              isOfficial: true,
              externalId: f.externalId ?? null,
            },
          });
          stats.facultiesCreated++;
        }
      }

      // Step B: Sync Courses
      for (const c of courses) {
        if (!c.nameAr || !c.department) {
          stats.skipped++;
          continue;
        }

        const faculty = await tx.academicFaculty.findFirst({
          where: { code: c.department },
        });

        const existingCourse = await tx.academicCourse.findUnique({
          where: {
            nameAr_department: {
              nameAr: c.nameAr,
              department: c.department,
            },
          },
        });

        if (existingCourse) {
          await tx.academicCourse.update({
            where: { id: existingCourse.id },
            data: {
              code: c.code ?? existingCourse.code,
              nameEn: c.nameEn ?? existingCourse.nameEn,
              facultyId: faculty?.id ?? existingCourse.facultyId,
              credits: c.credits ?? existingCourse.credits,
              isOfficial: true,
              sourceSystem: 'COMPANY_ERP',
              externalId: c.externalId ?? existingCourse.externalId,
            },
          });
          stats.coursesUpdated++;
        } else {
          await tx.academicCourse.create({
            data: {
              code: c.code ?? null,
              nameAr: c.nameAr,
              nameEn: c.nameEn ?? null,
              department: c.department,
              facultyId: faculty?.id ?? null,
              credits: c.credits ?? 3,
              isOfficial: true,
              sourceSystem: 'COMPANY_ERP',
              externalId: c.externalId ?? null,
            },
          });
          stats.coursesCreated++;
        }
      }

      // Step C: Sync Offerings & Instructor Assignments
      for (const o of offerings) {
        if (!o.courseNameAr || !o.department || !o.academicYear || !o.term) {
          stats.skipped++;
          continue;
        }

        const course = await tx.academicCourse.findUnique({
          where: {
            nameAr_department: {
              nameAr: o.courseNameAr,
              department: o.department,
            },
          },
        });

        if (!course) {
          stats.errors.push(`Course not found for offering: ${o.courseNameAr} (${o.department})`);
          continue;
        }

        let instructorId: string | null = null;
        if (o.instructorEmail) {
          const instructorUser = await tx.user.findUnique({
            where: { email: o.instructorEmail.toLowerCase().trim() },
          });
          if (instructorUser) {
            instructorId = instructorUser.id;
            // Upgrade role if not already instructor
            if (instructorUser.userRole !== 'INSTRUCTOR') {
              await tx.user.update({
                where: { id: instructorUser.id },
                data: { userRole: 'INSTRUCTOR', tokenVersion: { increment: 1 } },
              });
            }
          }
        }

        const groupName = o.groupName ?? 'شعبة 1';
        const existingOffering = await tx.academicOffering.findUnique({
          where: {
            courseId_academicYear_term_groupName: {
              courseId: course.id,
              academicYear: o.academicYear,
              term: o.term,
              groupName,
            },
          },
        });

        if (existingOffering) {
          await tx.academicOffering.update({
            where: { id: existingOffering.id },
            data: {
              instructorId: instructorId ?? existingOffering.instructorId,
              yearCalendar: o.yearCalendar ?? existingOffering.yearCalendar,
              department: o.department ?? existingOffering.department,
              facultyId: course.facultyId ?? existingOffering.facultyId,
              isOfficial: true,
              sourceSystem: 'OFFICIAL_COLLEGE_VIA_ERP',
              externalId: o.externalId ?? existingOffering.externalId,
            },
          });
          stats.offeringsUpdated++;
        } else {
          await tx.academicOffering.create({
            data: {
              courseId: course.id,
              academicYear: o.academicYear,
              term: o.term,
              groupName,
              department: o.department,
              facultyId: course.facultyId ?? null,
              instructorId,
              yearCalendar: o.yearCalendar ?? '2026-2027',
              isOfficial: true,
              sourceSystem: 'OFFICIAL_COLLEGE_VIA_ERP',
              externalId: o.externalId ?? null,
            },
          });
          stats.offeringsCreated++;
        }
      }

      // Step D: Sync Enrollments (Official college enrollments delivered via ERP pipeline)
      for (const e of enrollments) {
        if (!e.studentEmail || !e.offeringExternalId) {
          stats.skipped++;
          continue;
        }

        const student = await tx.user.findUnique({
          where: { email: e.studentEmail.toLowerCase().trim() },
        });

        const offering = await tx.academicOffering.findUnique({
          where: { externalId: e.offeringExternalId },
        });

        if (!student || !offering) {
          // Sensitive PII redacted in error log: mask student email
          stats.errors.push(`Enrollment unresolved: student=${maskEmail(e.studentEmail)}, offering=${e.offeringExternalId}`);
          continue;
        }

        const statusEnum: AcademicEnrollmentStatus =
          e.status && Object.values(AcademicEnrollmentStatus).includes(e.status)
            ? e.status
            : AcademicEnrollmentStatus.ENROLLED;

        const existingEnrollment = await tx.academicEnrollment.findUnique({
          where: {
            studentId_offeringId: {
              studentId: student.id,
              offeringId: offering.id,
            },
          },
        });

        if (existingEnrollment) {
          await tx.academicEnrollment.update({
            where: { id: existingEnrollment.id },
            data: {
              status: statusEnum,
              isOfficial: true,
              sourceSystem: 'OFFICIAL_COLLEGE_VIA_ERP',
              externalId: e.externalId ?? existingEnrollment.externalId,
            },
          });
          stats.enrollmentsUpdated++;
        } else {
          await tx.academicEnrollment.create({
            data: {
              studentId: student.id,
              offeringId: offering.id,
              status: statusEnum,
              isOfficial: true,
              sourceSystem: 'OFFICIAL_COLLEGE_VIA_ERP',
              externalId: e.externalId ?? null,
            },
          });
          stats.enrollmentsCreated++;
        }
      }

      // Step E: Create Audit Entry (Privacy-Preserving, PII-Redacted)
      const totalCount =
        stats.facultiesCreated +
        stats.facultiesUpdated +
        stats.coursesCreated +
        stats.coursesUpdated +
        stats.offeringsCreated +
        stats.offeringsUpdated +
        stats.enrollmentsCreated +
        stats.enrollmentsUpdated;

      const sanitizedAuditDetails = {
        batchId: body.batchId || idempotencyKey || 'unspecified-batch',
        syncType,
        payloadHash,
        summary: {
          facultiesCreated: stats.facultiesCreated,
          facultiesUpdated: stats.facultiesUpdated,
          coursesCreated: stats.coursesCreated,
          coursesUpdated: stats.coursesUpdated,
          offeringsCreated: stats.offeringsCreated,
          offeringsUpdated: stats.offeringsUpdated,
          enrollmentsCreated: stats.enrollmentsCreated,
          enrollmentsUpdated: stats.enrollmentsUpdated,
          skipped: stats.skipped,
          errorCount: stats.errors.length,
        },
        sanitizedErrors: stats.errors.slice(0, 50),
      };

      await tx.erpSyncAudit.create({
        data: {
          sourceSystem: 'OFFICIAL_COLLEGE_VIA_ERP',
          syncType,
          idempotencyKey,
          status: stats.errors.length > 0 ? 'PARTIAL' : 'SUCCESS',
          recordsCount: totalCount,
          details: sanitizedAuditDetails as any,
          initiatedBy: erpAuth.actor,
        },
      });
    });

    return NextResponse.json({
      success: true,
      syncType,
      stats,
      message: 'Official academic data synchronized successfully',
    });
  } catch (err: any) {
    // Handle concurrent duplicate insertion of identical idempotencyKey (Prisma P2002)
    if (err?.code === 'P2002' && idempotencyKey) {
      const existing = await prisma.erpSyncAudit.findUnique({
        where: { idempotencyKey },
      });
      if (existing) {
        const storedDetails = existing.details as any;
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
          status: existing.status,
          recordsProcessed: existing.recordsCount,
          details: existing.details,
          stats: storedDetails?.summary || storedDetails?.stats,
          message: 'Official academic data synchronized successfully (idempotent replay)',
        });
      }
    }

    // Record failed sync attempt
    if (idempotencyKey) {
      await prisma.erpSyncAudit.create({
        data: {
          sourceSystem: 'COMPANY_ERP',
          syncType,
          idempotencyKey: null, // Avoid secondary unique constraint collision
          status: 'FAILED',
          errorMessage: err.message,
          initiatedBy: erpAuth.actor,
        },
      }).catch(() => {});
    }

    return NextResponse.json(
      {
        error: 'Academic synchronization transaction failed',
        details: err.message,
      },
      { status: 500 }
    );
  }
}
