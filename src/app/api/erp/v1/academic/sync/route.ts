// src/app/api/erp/v1/academic/sync/route.ts
/**
 * POST /api/erp/v1/academic/sync
 * Secure academic dataset synchronization endpoint for Company ERP pipeline (F-12).
 * Architectural Authority:
 *  - The Official College (@fa-hists.edu.eg) is the sovereign authority and source of truth for all academic records.
 *  - Company ERP acts as the authorized delivery, preparation, and synchronization pipeline.
 * Features:
 *  - Strict M2M HMAC-SHA256 authentication with timestamp + durable nonce replay defense
 *  - Atomic idempotency protection via x-idempotency-key + payload SHA-256 verification
 *  - Strict input validation & batch size enforcement
 *  - Batch pre-fetching inside 30s transaction to eliminate N+1 queries
 *  - Evaluation protection: Never overwrites instructor-assigned grades (ProjectGrade / SkillExchangeGrade)
 *  - Privacy-preserving audit logging in ErpSyncAudit (all emails masked, zero internal DB errors leaked)
 */
import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';
import prisma from '@/lib/prisma';
import { verifyErpM2mRequest } from '@/lib/services/erpAuth';
import { AcademicEnrollmentStatus } from '@prisma/client';

export const dynamic = 'force-dynamic';

const MAX_ENROLLMENTS_PER_BATCH = 500;
const MAX_COURSES_PER_BATCH = 100;
const MAX_OFFERINGS_PER_BATCH = 100;
const MAX_FACULTIES_PER_BATCH = 20;
const COLLEGE_EMAIL_SUFFIX = '@fa-hists.edu.eg';

function maskEmail(email: string): string {
  if (!email || typeof email !== 'string') return '[REDACTED]';
  const parts = email.split('@');
  if (parts.length !== 2) return '[REDACTED]';
  const name = parts[0];
  const domain = parts[1];
  const masked = name.length > 3 ? `${name.slice(0, 2)}***${name.slice(-1)}` : '***';
  return `${masked}@${domain}`;
}

function isCollegeEmail(email: unknown): email is string {
  return typeof email === 'string' && email.toLowerCase().trim().endsWith(COLLEGE_EMAIL_SUFFIX);
}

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

  const syncType = body.syncType === 'FULL' ? 'FULL' : 'INCREMENTAL';
  const faculties = body.faculties ?? [];
  const courses = body.courses ?? [];
  const offerings = body.offerings ?? [];
  const enrollments = body.enrollments ?? [];

  if (
    !Array.isArray(faculties) ||
    !Array.isArray(courses) ||
    !Array.isArray(offerings) ||
    !Array.isArray(enrollments)
  ) {
    return NextResponse.json(
      { error: 'Validation failed: faculties, courses, offerings, and enrollments must be arrays.' },
      { status: 400 }
    );
  }

  // Enforce batch size limits BEFORE hitting the database to protect against DoS and memory exhaustion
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

  // Pre-validate email domains & numeric bounds before opening a DB query/transaction
  const validationErrors: string[] = [];
  for (let i = 0; i < offerings.length; i++) {
    const o = offerings[i] as Record<string, unknown>;
    if (o?.instructorEmail && !isCollegeEmail(o.instructorEmail)) {
      validationErrors.push(`offerings[${i}]: instructorEmail must use ${COLLEGE_EMAIL_SUFFIX}`);
    }
    if (o?.academicYear !== undefined) {
      const yr = Number(o.academicYear);
      if (!Number.isInteger(yr) || yr < 1 || yr > 5) {
        validationErrors.push(`offerings[${i}]: academicYear must be an integer between 1 and 5`);
      }
    }
    if (o?.term !== undefined) {
      const tm = Number(o.term);
      if (!Number.isInteger(tm) || (tm !== 1 && tm !== 2)) {
        validationErrors.push(`offerings[${i}]: term must be 1 or 2`);
      }
    }
  }
  for (let i = 0; i < enrollments.length; i++) {
    const e = enrollments[i] as Record<string, unknown>;
    if (e?.studentEmail && !isCollegeEmail(e.studentEmail)) {
      validationErrors.push(`enrollments[${i}]: studentEmail must use ${COLLEGE_EMAIL_SUFFIX}`);
    }
  }
  if (validationErrors.length > 0) {
    return NextResponse.json(
      { error: 'Sync payload validation failed', details: validationErrors.slice(0, 20) },
      { status: 400 }
    );
  }

  // Exact deterministic request body SHA-256 hash, identical to HMAC signature binding rule
  const payloadHash = createHash('sha256').update(rawBody).digest('hex');

  // 1. Durable Idempotency Check (rejection of duplicate key with modified payload)
  const existingSync = await prisma.erpSyncAudit.findUnique({
    where: { idempotencyKey },
  });
  if (existingSync) {
    const storedDetails = existingSync.details as {
      payloadHash?: string;
      summary?: unknown;
      stats?: unknown;
    } | null;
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
    await prisma.$transaction(
      async (tx) => {
        // Step A: Sync Faculties
        const facultyByCode = new Map<string, { id: string; nameEn: string | null; externalId: string | null }>();
        const allFacultyCodes = Array.from(
          new Set([
            ...faculties.map((f: any) => (typeof f?.code === 'string' ? f.code.trim() : '')).filter(Boolean),
            ...courses.map((c: any) => (typeof c?.department === 'string' ? c.department.trim() : '')).filter(Boolean),
          ])
        );
        if (allFacultyCodes.length > 0 && typeof tx.academicFaculty.findMany === 'function') {
          const existingFacs = await tx.academicFaculty.findMany({
            where: { code: { in: allFacultyCodes } },
          });
          for (const ef of existingFacs) {
            facultyByCode.set(ef.code, ef);
          }
        }

        for (const f of faculties as any[]) {
          if (typeof f?.code !== 'string' || !f.code.trim() || typeof f?.nameAr !== 'string' || !f.nameAr.trim()) {
            stats.skipped++;
            continue;
          }
          const code = f.code.trim();
          const nameAr = f.nameAr.trim();
          const existing =
            facultyByCode.get(code) ??
            (await tx.academicFaculty.findUnique({ where: { code } }));

          if (existing) {
            const updated = await tx.academicFaculty.update({
              where: { id: existing.id },
              data: {
                nameAr,
                nameEn: f.nameEn ?? existing.nameEn,
                isOfficial: true,
                externalId: f.externalId ?? existing.externalId,
              },
            });
            facultyByCode.set(code, updated);
            stats.facultiesUpdated++;
          } else {
            const created = await tx.academicFaculty.create({
              data: {
                code,
                nameAr,
                nameEn: f.nameEn ?? null,
                isOfficial: true,
                externalId: f.externalId ?? null,
              },
            });
            facultyByCode.set(code, created);
            stats.facultiesCreated++;
          }
        }

        // Step B: Sync Courses
        const courseByKey = new Map<string, { id: string; facultyId: string | null; code: string | null; nameEn: string | null; credits: number | null; externalId: string | null }>();
        for (const c of courses as any[]) {
          if (typeof c?.nameAr !== 'string' || !c.nameAr.trim() || typeof c?.department !== 'string' || !c.department.trim()) {
            stats.skipped++;
            continue;
          }
          const nameAr = c.nameAr.trim();
          const department = c.department.trim();

          const faculty =
            facultyByCode.get(department) ??
            (await tx.academicFaculty.findFirst({ where: { code: department } }));

          const existingCourse = await tx.academicCourse.findUnique({
            where: {
              nameAr_department: { nameAr, department },
            },
          });

          if (existingCourse) {
            const updated = await tx.academicCourse.update({
              where: { id: existingCourse.id },
              data: {
                code: c.code ?? existingCourse.code,
                nameEn: c.nameEn ?? existingCourse.nameEn,
                facultyId: faculty?.id ?? existingCourse.facultyId,
                credits: c.credits ?? existingCourse.credits,
                isOfficial: true,
                sourceSystem: 'OFFICIAL_COLLEGE_VIA_ERP',
                externalId: c.externalId ?? existingCourse.externalId,
              },
            });
            courseByKey.set(`${nameAr}::${department}`, updated);
            stats.coursesUpdated++;
          } else {
            const created = await tx.academicCourse.create({
              data: {
                code: c.code ?? null,
                nameAr,
                nameEn: c.nameEn ?? null,
                department,
                facultyId: faculty?.id ?? null,
                credits: c.credits ?? 3,
                isOfficial: true,
                sourceSystem: 'OFFICIAL_COLLEGE_VIA_ERP',
                externalId: c.externalId ?? null,
              },
            });
            courseByKey.set(`${nameAr}::${department}`, created);
            stats.coursesCreated++;
          }
        }

        // Batch pre-fetch users referenced in offerings and enrollments to avoid N+1 user queries
        const referencedEmails = Array.from(
          new Set([
            ...offerings
              .map((o: any) => (typeof o?.instructorEmail === 'string' ? o.instructorEmail.toLowerCase().trim() : ''))
              .filter(Boolean),
            ...enrollments
              .map((e: any) => (typeof e?.studentEmail === 'string' ? e.studentEmail.toLowerCase().trim() : ''))
              .filter(Boolean),
          ])
        );
        const userByEmail = new Map<string, { id: string; email: string; userRole: string }>();
        if (referencedEmails.length > 0 && typeof tx.user.findMany === 'function') {
          const users = await tx.user.findMany({
            where: { email: { in: referencedEmails } },
            select: { id: true, email: true, userRole: true },
          });
          for (const u of users) {
            userByEmail.set(u.email.toLowerCase(), u);
          }
        }

        // Step C: Sync Offerings & Instructor Assignments
        const offeringByExternalId = new Map<string, { id: string }>();
        for (const o of offerings as any[]) {
          if (!o?.courseNameAr || !o?.department || !o?.academicYear || !o?.term) {
            stats.skipped++;
            continue;
          }
          const courseNameAr = String(o.courseNameAr).trim();
          const department = String(o.department).trim();
          const courseKey = `${courseNameAr}::${department}`;

          const course =
            courseByKey.get(courseKey) ??
            (await tx.academicCourse.findUnique({
              where: { nameAr_department: { nameAr: courseNameAr, department } },
            }));

          if (!course) {
            stats.errors.push(`Course not found for offering: ${courseNameAr} (${department})`);
            continue;
          }

          let instructorId: string | null = null;
          if (o.instructorEmail) {
            const normalizedEmail = String(o.instructorEmail).toLowerCase().trim();
            const instructorUser =
              userByEmail.get(normalizedEmail) ??
              (await tx.user.findUnique({
                where: { email: normalizedEmail },
                select: { id: true, email: true, userRole: true },
              }));
            if (instructorUser && instructorUser.userRole === 'INSTRUCTOR') {
              instructorId = instructorUser.id;
            } else if (instructorUser) {
              // An integration sync never grants roles. Mask email in audit trail.
              stats.errors.push(`Instructor account is not INSTRUCTOR: ${maskEmail(normalizedEmail)}`);
            }
          }

          const groupName = typeof o.groupName === 'string' && o.groupName.trim() ? o.groupName.trim() : 'عام';
          const existingOffering = await tx.academicOffering.findUnique({
            where: {
              courseId_academicYear_term_groupName: {
                courseId: course.id,
                academicYear: Number(o.academicYear),
                term: Number(o.term),
                groupName,
              },
            },
          });

          if (existingOffering) {
            const updated = await tx.academicOffering.update({
              where: { id: existingOffering.id },
              data: {
                instructorId: instructorId ?? existingOffering.instructorId,
                yearCalendar: o.yearCalendar ?? existingOffering.yearCalendar,
                department,
                facultyId: course.facultyId ?? existingOffering.facultyId,
                isOfficial: true,
                sourceSystem: 'OFFICIAL_COLLEGE_VIA_ERP',
                externalId: o.externalId ?? existingOffering.externalId,
              },
            });
            if (updated?.externalId) offeringByExternalId.set(updated.externalId, updated);
            stats.offeringsUpdated++;
          } else {
            const created = await tx.academicOffering.create({
              data: {
                courseId: course.id,
                academicYear: Number(o.academicYear),
                term: Number(o.term),
                groupName,
                department,
                facultyId: course.facultyId ?? null,
                instructorId,
                yearCalendar: o.yearCalendar ?? '2026-2027',
                isOfficial: true,
                sourceSystem: 'OFFICIAL_COLLEGE_VIA_ERP',
                externalId: o.externalId ?? null,
              },
            });
            if (created?.externalId) offeringByExternalId.set(created.externalId, created);
            stats.offeringsCreated++;
          }
        }

        // Batch pre-fetch offerings referenced by enrollments
        const referencedOfferingExtIds = Array.from(
          new Set(
            enrollments
              .map((e: any) => (typeof e?.offeringExternalId === 'string' ? e.offeringExternalId.trim() : ''))
              .filter((id) => id && !offeringByExternalId.has(id))
          )
        );
        if (referencedOfferingExtIds.length > 0 && typeof tx.academicOffering.findMany === 'function') {
          const foundOfferings = await tx.academicOffering.findMany({
            where: { externalId: { in: referencedOfferingExtIds } },
            select: { id: true, externalId: true },
          });
          for (const fo of foundOfferings) {
            if (fo.externalId) offeringByExternalId.set(fo.externalId, fo);
          }
        }

        // Step D: Sync Enrollments (Official college enrollments delivered via ERP pipeline)
        for (const e of enrollments as any[]) {
          if (!e?.studentEmail || !e?.offeringExternalId) {
            stats.skipped++;
            continue;
          }

          const normalizedEmail = String(e.studentEmail).toLowerCase().trim();
          const offeringExtId = String(e.offeringExternalId).trim();

          const student =
            userByEmail.get(normalizedEmail) ??
            (await tx.user.findUnique({
              where: { email: normalizedEmail },
              select: { id: true, email: true, userRole: true },
            }));

          const offering =
            offeringByExternalId.get(offeringExtId) ??
            (await tx.academicOffering.findUnique({
              where: { externalId: offeringExtId },
              select: { id: true },
            }));

          if (!student || student.userRole !== 'STUDENT' || !offering) {
            stats.errors.push(
              `Enrollment unresolved: student=${maskEmail(normalizedEmail)}, offering=${offeringExtId}`
            );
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
          batchId: (typeof body.batchId === 'string' && body.batchId) || idempotencyKey || 'unspecified-batch',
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
            details: sanitizedAuditDetails,
            initiatedBy: erpAuth.actor,
          },
        });
      },
      { timeout: 30000 }
    );

    return NextResponse.json({
      success: true,
      syncType,
      stats,
      message: 'Official academic data synchronized successfully',
    });
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    // Handle concurrent duplicate insertion of identical idempotencyKey (Prisma P2002)
    if (code === 'P2002' && idempotencyKey) {
      const existing = await prisma.erpSyncAudit.findUnique({
        where: { idempotencyKey },
      });
      if (existing) {
        const storedDetails = existing.details as {
          payloadHash?: string;
          summary?: unknown;
          stats?: unknown;
        } | null;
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

    // Record failed sync attempt internally without exposing raw DB messages externally
    if (idempotencyKey) {
      await prisma.erpSyncAudit.create({
        data: {
          sourceSystem: 'OFFICIAL_COLLEGE_VIA_ERP',
          syncType,
          idempotencyKey: null,
          status: 'FAILED',
          errorMessage: code ? `SYNC_ERROR_${code}` : 'SYNC_TRANSACTION_FAILED',
          initiatedBy: erpAuth.actor,
        },
      }).catch(() => {});
    }

    console.error('Academic synchronization transaction failed:', code || 'UNKNOWN');
    return NextResponse.json(
      { error: 'Academic synchronization transaction failed' },
      { status: 500 }
    );
  }
}
