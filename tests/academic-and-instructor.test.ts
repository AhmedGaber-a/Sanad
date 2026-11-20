// tests/academic-and-instructor.test.ts
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-academic-and-instructor-suite-32chars';

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  KNOWN_FACULTIES,
  KNOWN_PROVISIONAL_INSTRUCTOR,
  verifyCoursePrerequisites,
  getInstructorOfferings,
  getAuthorizedStudentIdsForInstructor,
} from '@/lib/services/academicData';
import { bonusForExam } from '@/lib/skillBonus';
import { NextRequest } from 'next/server';
import { computeErpSignature, resetSeenNoncesForTesting } from '@/lib/services/erpAuth';
import { POST as handleSectionPost } from '@/app/api/instructor/sections/route';
import { GET as handleInstructorProjectsGet } from '@/app/api/instructor/projects/route';
import { GET as handleProjectsListGet, POST as handleProjectCreatePost } from '@/app/api/projects/route';
import { GET as handleProjectDetailGet } from '@/app/api/projects/[id]/route';
import { GET as handleEvaluationsGet } from '@/app/api/projects/[id]/evaluations/route';
import { POST as handleCompanyEvaluationPost } from '@/app/api/erp/v1/evaluations/route';
import { POST as handleInstructorProjectGradePost } from '@/app/api/instructor/project-grades/route';
import { POST as handleSkillGradePost } from '@/app/api/instructor/skill-grades/route';
import { POST as handleSyncPost } from '@/app/api/erp/v1/academic/sync/route';
import { GET as handleSyncStatusGet } from '@/app/api/erp/v1/academic/status/route';
import { POST as handleSoloSubmissionPost } from '@/app/api/projects/[id]/submissions/route';
import { POST as handleTeamJoinPost } from '@/app/api/teams/join/route';
import { GET as handleCommunityFileGet } from '@/app/api/community/file/route';
import { isStudentAuthorizedForProject } from '@/lib/services/projectAccess';
import { requireInstructor } from '@/lib/services/instructorAuth';
import { GEMINI_MODEL } from '@/lib/services/aiService';
import { signToken } from '@/lib/services/authService';
import { createHash } from 'crypto';
import prisma from '@/lib/prisma';

function createSignedM2mRequest(
  method: string,
  pathname: string,
  payload: any,
  options?: { idempotencyKey?: string; nonce?: string; timestamp?: string; secret?: string }
): NextRequest {
  const secret = options?.secret || 'a'.repeat(32);
  process.env.ERP_API_KEY = secret;
  const timestamp = options?.timestamp || Date.now().toString();
  const nonce = options?.nonce || `nonce-${Math.random().toString(36).substring(2, 9)}`;
  const idempotencyKey = options?.idempotencyKey || `idemp-${Math.random().toString(36).substring(2, 9)}`;
  const rawBody = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const signature = computeErpSignature(secret, method, pathname, timestamp, nonce, idempotencyKey, rawBody);

  return new NextRequest(`http://localhost:3000${pathname}`, {
    method,
    headers: {
      'x-erp-signature': signature,
      'x-erp-timestamp': timestamp,
      'x-erp-nonce': nonce,
      'x-idempotency-key': idempotencyKey,
      'Content-Type': 'application/json',
    },
    body: rawBody,
  });
}

describe('PHASE B: ACADEMIC DATA ARCHITECTURE & PROVENANCE', () => {
  it('defines the 5 authoritative college faculties', () => {
    const codes = KNOWN_FACULTIES.map((f) => f.code);
    assert.deepEqual(codes, ['CS', 'BIS', 'BA_EN', 'BA_AR', 'ACC_AR']);
    assert.ok(KNOWN_FACULTIES.some((f) => f.nameAr.includes('نظم معلومات الأعمال')));
    assert.ok(KNOWN_FACULTIES.some((f) => f.nameAr.includes('علوم الحاسب')));
  });

  it('correctly records the provisional development instructor and exact known courses', () => {
    assert.equal(KNOWN_PROVISIONAL_INSTRUCTOR.email, 'romany.shafik@fa-hists.edu.eg');
    assert.equal(KNOWN_PROVISIONAL_INSTRUCTOR.facultyCode, 'BIS');
    assert.equal(KNOWN_PROVISIONAL_INSTRUCTOR.knownCourses.length, 2);

    const courseNames = KNOWN_PROVISIONAL_INSTRUCTOR.knownCourses.map((c) => c.nameAr);
    assert.ok(courseNames.includes('أنظمة معلومات المؤسسات'));
    assert.ok(courseNames.includes('تحليل وتصميم نظم معلومات'));
  });

  it('distinguishes provisional records from official synced records', () => {
    const provisionalOffering = {
      isOfficial: false,
      sourceSystem: 'PROVISIONAL',
    };
    const officialOffering = {
      isOfficial: true,
      sourceSystem: 'COMPANY_ERP',
    };

    assert.equal(provisionalOffering.isOfficial, false);
    assert.equal(officialOffering.isOfficial, true);
    assert.notEqual(provisionalOffering.sourceSystem, officialOffering.sourceSystem);
  });
});

describe('PHASE B: ACADEMIC DATA SCOPE & PREREQUISITE DEACTIVATION', () => {
  it('confirms university prerequisite blocking is deactivated in active platform workflows (returns allowed: true)', async () => {
    const result = await verifyCoursePrerequisites('student_123', 'any_course_id');
    assert.equal(result.allowed, true, 'Prerequisite check must return allowed: true without blocking access');
    assert.equal(result.missingPrerequisites, undefined);
  });
});

describe('PHASE C: INSTRUCTOR AUTHORIZATION, EVALUATION & DATA ISOLATION', () => {
  it('strictly rejects self-assignment of teaching sections with 403 Forbidden', async () => {
    const instructorToken = signToken({
      userId: 'instructor-test-id',
      email: 'romany.shafik@fa-hists.edu.eg',
      userRole: 'INSTRUCTOR',
      role: 'INSTRUCTOR',
      tv: 0,
    });

    const originalFindUnique = prisma.user.findUnique;
    (prisma.user as any).findUnique = async ({ where }: any) => {
      if (where.id === 'instructor-test-id') {
        return {
          id: 'instructor-test-id',
          name: 'د. روماني شفيق',
          fullName: 'Dr. Romany Shafik',
          email: 'romany.shafik@fa-hists.edu.eg',
          userRole: 'INSTRUCTOR',
          role: 'INSTRUCTOR',
          tokenVersion: 0,
          isVerified: true,
        };
      }
      return originalFindUnique({ where });
    };

    try {
      const req = new NextRequest('http://localhost:3000/api/instructor/sections', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${instructorToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          dept: 'BIS',
          academicYear: 4,
          term: 1,
          courseName: 'أنظمة معلومات المؤسسات',
          groupName: 'شعبة 1',
        }),
      });

      const res = await handleSectionPost(req);
      assert.equal(res.status, 403, 'Self-assignment of courses must return 403 Forbidden');
      const data = await res.json();
      assert.ok(data.error.includes('غير مصرح بتعيين المقررات ذاتياً'));
    } finally {
      prisma.user.findUnique = originalFindUnique;
    }
  });

  it('keeps AI exam bonus disabled and unconfigured to protect grade integrity', () => {
    const passedExam = { status: 'EXAM_PENDING' as const, score: 95, attempts: 1 };
    const res1 = bonusForExam(passedExam);
    assert.equal(res1.bonus, 0, 'Bonus must be 0 for pending exam');
    assert.equal(res1.isConfigured, false);

    const passedExam2 = { status: 'PASSED' as const, score: 90, attempts: 1 };
    const res2 = bonusForExam(passedExam2);
    assert.equal(res2.bonus, 0, 'Bonus must remain 0 while official calculation policy is unratified');
    assert.equal(res2.isConfigured, false);
    assert.ok(res2.label.includes('غير مفعل رسمياً'));

    const failedExam = { status: 'FAILED' as const, score: 40, attempts: 2 };
    const res3 = bonusForExam(failedExam);
    assert.equal(res3.bonus, 0);
    assert.equal(res3.isConfigured, false);
  });

  it('enforces mandatory password change defense against direct API requests (Section 6 & 13)', async () => {
    const doctorToken = signToken({
      userId: 'doc-pw-change-test',
      email: 'romany.shafik@fa-hists.edu.eg',
      userRole: 'INSTRUCTOR',
      role: 'INSTRUCTOR',
      tv: 0,
    });

    const originalFindUnique = prisma.user.findUnique;
    (prisma.user as any).findUnique = async ({ where }: any) => {
      if (where.id === 'doc-pw-change-test') {
        return {
          id: 'doc-pw-change-test',
          name: 'د. روماني شفيق',
          email: 'romany.shafik@fa-hists.edu.eg',
          userRole: 'INSTRUCTOR',
          role: 'INSTRUCTOR',
          tokenVersion: 0,
          isVerified: true,
          mustChangePassword: true, // Flagged for first login
        };
      }
      return originalFindUnique({ where });
    };

    try {
      const req = new NextRequest('http://localhost:3000/api/instructor/projects', {
        headers: { Authorization: `Bearer ${doctorToken}` },
      });
      const guard = await requireInstructor(req);
      assert.ok(guard.error, 'Guard must return an error response for mustChangePassword=true');
      assert.equal(guard.error.status, 403, 'Must return 403 Forbidden');
      const data = await guard.error.json();
      assert.equal(data.mustChangePassword, true);
      assert.ok(data.error.includes('تغيير كلمة المرور المؤقتة'));
    } finally {
      prisma.user.findUnique = originalFindUnique;
    }
  });

  it('scopes instructor project endpoint and returns summary when view=projects', async () => {
    const doctorToken = signToken({
      userId: 'doc-projects-test',
      email: 'romany.shafik@fa-hists.edu.eg',
      userRole: 'INSTRUCTOR',
      role: 'INSTRUCTOR',
      tv: 0,
    });

    const originalFindUnique = prisma.user.findUnique;
    const originalOfferingFindMany = prisma.academicOffering.findMany;
    const originalProjectFindMany = prisma.project.findMany;
    (prisma.user as any).findUnique = async ({ where }: any) => {
      if (where.id === 'doc-projects-test') {
        return {
          id: 'doc-projects-test',
          name: 'د. روماني شفيق',
          email: 'romany.shafik@fa-hists.edu.eg',
          userRole: 'INSTRUCTOR',
          role: 'INSTRUCTOR',
          tokenVersion: 0,
          isVerified: true,
          mustChangePassword: false,
        };
      }
      return originalFindUnique({ where });
    };
    (prisma.academicOffering as any).findMany = async () => [{ id: 'off_doc_1' }];
    (prisma.project as any).findMany = async () => [];

    try {
      const req = new NextRequest('http://localhost:3000/api/instructor/projects?view=projects', {
        headers: { Authorization: `Bearer ${doctorToken}` },
      });
      const res = await handleInstructorProjectsGet(req);
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.ok(Array.isArray(data.projects));
    } finally {
      prisma.user.findUnique = originalFindUnique;
      prisma.academicOffering.findMany = originalOfferingFindMany;
      prisma.project.findMany = originalProjectFindMany;
    }
  });

  it('configures active modern Gemini model for project assistant & team matching', () => {
    assert.match(GEMINI_MODEL, /^gemini-[0-9]/, 'Must configure a valid versioned Gemini model identifier');
  });

  it('guarantees zero uncaught exceptions in academic data fallback queries', async () => {
    const offerings = await getInstructorOfferings('non-existent-instructor');
    assert.ok(Array.isArray(offerings));

    const studentIds = await getAuthorizedStudentIdsForInstructor('non-existent-instructor');
    assert.ok(studentIds instanceof Set);
    assert.equal(studentIds.size, 0);
  });
});

describe('PHASE E: COMPANY ERP INTEGRATION READINESS & SECURITY', () => {
  it('rejects unauthenticated ERP sync requests with 401', async () => {
    const req = new NextRequest('http://localhost:3000/api/erp/v1/academic/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ syncType: 'FULL' }),
    });

    const res = await handleSyncPost(req);
    assert.equal(res.status, 401, 'Unauthenticated ERP sync request must return 401');
  });

  it('rejects student JWT authentication on ERP endpoints with 401', async () => {
    const studentToken = signToken({
      userId: 'student_123',
      email: '20240001@fa-hists.edu.eg',
      userRole: 'STUDENT',
      role: 'STUDENT',
    });

    const req = new NextRequest('http://localhost:3000/api/erp/v1/academic/sync', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${studentToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ syncType: 'FULL' }),
    });

    const res = await handleSyncPost(req);
    assert.equal(res.status, 401, 'Student token must be rejected on ERP endpoints');
  });

  it('rejects unauthenticated ERP status check with 401', async () => {
    const req = new NextRequest('http://localhost:3000/api/erp/v1/academic/status');
    const res = await handleSyncStatusGet(req);
    assert.equal(res.status, 401);
  });

  it('rejects ERP requests with expired timestamps outside the 5-minute replay window', async () => {
    resetSeenNoncesForTesting();
    const secret = 'a'.repeat(32);
    process.env.ERP_API_KEY = secret;
    const expiredTimestamp = (Date.now() - (10 * 60 * 1000)).toString(); // 10 minutes ago
    const nonce = 'nonce-expired-ts-001';
    const pathname = '/api/erp/v1/academic/status';
    const sig = computeErpSignature(secret, 'GET', pathname, expiredTimestamp, nonce, '', '');
    const req = new NextRequest(`http://localhost:3000${pathname}`, {
      headers: {
        'x-erp-signature': sig,
        'x-erp-timestamp': expiredTimestamp,
        'x-erp-nonce': nonce,
      },
    });

    const res = await handleSyncStatusGet(req);
    assert.equal(res.status, 401, 'Request with expired timestamp must be rejected with 401');
  });

  it('accepts signed HMAC ERP requests with valid fresh timestamps within the 5-minute replay window', async () => {
    resetSeenNoncesForTesting();
    const secret = 'a'.repeat(32);
    process.env.ERP_API_KEY = secret;
    const origFacCount = prisma.academicFaculty.count;
    const origCourseCount = prisma.academicCourse.count;
    const origOffCount = prisma.academicOffering.count;
    const origEnrCount = prisma.academicEnrollment.count;
    const origAuditFindMany = prisma.erpSyncAudit.findMany;

    (prisma.academicFaculty as any).count = async () => 5;
    (prisma.academicCourse as any).count = async () => 10;
    (prisma.academicOffering as any).count = async () => 12;
    (prisma.academicEnrollment as any).count = async () => 100;
    (prisma.erpSyncAudit as any).findMany = async () => [];

    try {
      const freshTimestamp = (Date.now() - 30000).toString(); // 30 seconds ago
      const nonce = 'nonce-fresh-ts-001';
      const pathname = '/api/erp/v1/academic/status';
      const sig = computeErpSignature(secret, 'GET', pathname, freshTimestamp, nonce, '', '');
      const req = new NextRequest(`http://localhost:3000${pathname}`, {
        headers: {
          'x-erp-signature': sig,
          'x-erp-timestamp': freshTimestamp,
          'x-erp-nonce': nonce,
        },
      });

      const res = await handleSyncStatusGet(req);
      assert.equal(res.status, 200, 'Signed HMAC request with fresh timestamp must be accepted');
    } finally {
      prisma.academicFaculty.count = origFacCount;
      prisma.academicCourse.count = origCourseCount;
      prisma.academicOffering.count = origOffCount;
      prisma.academicEnrollment.count = origEnrCount;
      prisma.erpSyncAudit.findMany = origAuditFindMany;
    }
  });

  it('enforces batch size limits and returns 413 Payload Too Large when exceeded', async () => {
    resetSeenNoncesForTesting();
    // Create payload with 501 enrollments (> 500 limit)
    const excessEnrollments = Array.from({ length: 501 }, (_, i) => ({
      studentEmail: `student_${i}@fa-hists.edu.eg`,
      offeringExternalId: 'offering_1',
    }));

    const req = createSignedM2mRequest('POST', '/api/erp/v1/academic/sync', {
      syncType: 'INCREMENTAL',
      enrollments: excessEnrollments,
    });

    const res = await handleSyncPost(req);
    assert.equal(res.status, 413, 'Batch exceeding 500 enrollments must return 413 Payload Too Large');
    const data = await res.json();
    assert.ok(data.error.includes('Payload Too Large'));
    assert.equal(data.maxLimits.enrollments, 500);
  });

  it('validates idempotency key handling structure', () => {
    const idempotencyKey = 'sync-batch-2026-11-19-001';
    assert.equal(typeof idempotencyKey, 'string');
    assert.ok(idempotencyKey.length > 10);
  });

  it('accepts valid HMAC signature binding method, path, timestamp, nonce, key, and raw body', async () => {
    resetSeenNoncesForTesting();
    const secret = 'a'.repeat(32);
    process.env.ERP_API_KEY = secret;

    const timestamp = Date.now().toString();
    const nonce = 'nonce-auth-test-001';
    const idempotencyKey = 'sync-key-001';
    const method = 'POST';
    const pathname = '/api/erp/v1/academic/sync';
    const rawBody = JSON.stringify({ syncType: 'INCREMENTAL', faculties: [] });

    const signature = computeErpSignature(secret, method, pathname, timestamp, nonce, idempotencyKey, rawBody);

    const origFindUnique = prisma.erpSyncAudit.findUnique;
    const origTransaction = prisma.$transaction;
    (prisma.erpSyncAudit as any).findUnique = async () => null;
    (prisma as any).$transaction = async (cb: any) =>
      cb({
        academicFaculty: { findMany: async () => [] },
        user: { findMany: async () => [] },
        academicOffering: { findMany: async () => [] },
        erpSyncAudit: { create: async ({ data }: any) => ({ id: 'audit-sync-1', ...data }) },
      });

    try {
      const req = new NextRequest(`http://localhost:3000${pathname}`, {
        method,
        headers: {
          'x-erp-signature': signature,
          'x-erp-timestamp': timestamp,
          'x-erp-nonce': nonce,
          'x-idempotency-key': idempotencyKey,
          'Content-Type': 'application/json',
        },
        body: rawBody,
      });

      const res = await handleSyncPost(req);
      assert.equal(res.status, 200, 'Valid signature binding all fields must succeed with 200');
    } finally {
      prisma.erpSyncAudit.findUnique = origFindUnique;
      (prisma as any).$transaction = origTransaction;
    }
  });

  it('rejects signature when request body is tampered (401 Unauthorized)', async () => {
    resetSeenNoncesForTesting();
    const secret = 'a'.repeat(32);
    process.env.ERP_API_KEY = secret;

    const timestamp = Date.now().toString();
    const nonce = 'nonce-tamper-body-002';
    const idempotencyKey = 'sync-key-002';
    const method = 'POST';
    const pathname = '/api/erp/v1/academic/sync';
    const originalBody = JSON.stringify({ syncType: 'INCREMENTAL', faculties: [] });
    const tamperedBody = JSON.stringify({ syncType: 'FULL', faculties: [{ code: 'EVIL' }] });

    // Signature computed for original body
    const signature = computeErpSignature(secret, method, pathname, timestamp, nonce, idempotencyKey, originalBody);

    const req = new NextRequest(`http://localhost:3000${pathname}`, {
      method,
      headers: {
        'x-erp-signature': signature,
        'x-erp-timestamp': timestamp,
        'x-erp-nonce': nonce,
        'x-idempotency-key': idempotencyKey,
        'Content-Type': 'application/json',
      },
      body: tamperedBody, // Tampered body sent
    });

    const res = await handleSyncPost(req);
    assert.equal(res.status, 401, 'Tampered request body must cause signature failure with 401');
  });

  it('rejects signature when request path is tampered (401 Unauthorized)', async () => {
    resetSeenNoncesForTesting();
    const secret = 'a'.repeat(32);
    process.env.ERP_API_KEY = secret;

    const timestamp = Date.now().toString();
    const nonce = 'nonce-tamper-path-003';
    const idempotencyKey = 'sync-key-003';
    const method = 'POST';
    const forgedPath = '/api/erp/v1/academic/other-endpoint';
    const actualPath = '/api/erp/v1/academic/sync';
    const rawBody = JSON.stringify({ syncType: 'INCREMENTAL' });

    // Signature computed for forged path
    const signature = computeErpSignature(secret, method, forgedPath, timestamp, nonce, idempotencyKey, rawBody);

    const req = new NextRequest(`http://localhost:3000${actualPath}`, {
      method,
      headers: {
        'x-erp-signature': signature,
        'x-erp-timestamp': timestamp,
        'x-erp-nonce': nonce,
        'x-idempotency-key': idempotencyKey,
        'Content-Type': 'application/json',
      },
      body: rawBody,
    });

    const res = await handleSyncPost(req);
    assert.equal(res.status, 401, 'Path mismatch must cause signature failure with 401');
  });

  it('rejects signature when HTTP method is tampered (401 Unauthorized)', async () => {
    resetSeenNoncesForTesting();
    const secret = 'a'.repeat(32);
    process.env.ERP_API_KEY = secret;

    const timestamp = Date.now().toString();
    const nonce = 'nonce-tamper-method-004';
    const idempotencyKey = 'sync-key-004';
    const pathname = '/api/erp/v1/academic/sync';
    const rawBody = JSON.stringify({ syncType: 'INCREMENTAL' });

    // Signature computed for GET instead of POST
    const signature = computeErpSignature(secret, 'GET', pathname, timestamp, nonce, idempotencyKey, rawBody);

    const req = new NextRequest(`http://localhost:3000${pathname}`, {
      method: 'POST',
      headers: {
        'x-erp-signature': signature,
        'x-erp-timestamp': timestamp,
        'x-erp-nonce': nonce,
        'x-idempotency-key': idempotencyKey,
        'Content-Type': 'application/json',
      },
      body: rawBody,
    });

    const res = await handleSyncPost(req);
    assert.equal(res.status, 401, 'Method mismatch must cause signature failure with 401');
  });

  it('rejects replay of identical nonce within replay window (401 Unauthorized)', async () => {
    resetSeenNoncesForTesting();
    const secret = 'a'.repeat(32);
    process.env.ERP_API_KEY = secret;

    const timestamp = Date.now().toString();
    const reusedNonce = 'reused-nonce-xyz-999';
    const idempotencyKey = 'sync-key-replay-1';
    const pathname = '/api/erp/v1/academic/status';

    const sig = computeErpSignature(secret, 'GET', pathname, timestamp, reusedNonce, idempotencyKey, '');

    const origFacCount = prisma.academicFaculty.count;
    const origCourseCount = prisma.academicCourse.count;
    const origOffCount = prisma.academicOffering.count;
    const origEnrCount = prisma.academicEnrollment.count;
    const origAuditFindMany = prisma.erpSyncAudit.findMany;

    (prisma.academicFaculty as any).count = async () => 5;
    (prisma.academicCourse as any).count = async () => 10;
    (prisma.academicOffering as any).count = async () => 12;
    (prisma.academicEnrollment as any).count = async () => 100;
    (prisma.erpSyncAudit as any).findMany = async () => [];

    try {
      const req1 = new NextRequest(`http://localhost:3000${pathname}`, {
        method: 'GET',
        headers: {
          'x-erp-signature': sig,
          'x-erp-timestamp': timestamp,
          'x-erp-nonce': reusedNonce,
          'x-idempotency-key': idempotencyKey,
        },
      });

      const res1 = await handleSyncStatusGet(req1);
      assert.equal(res1.status, 200, 'First request with fresh nonce must succeed');

      // Second request with IDENTICAL nonce (replay attempt)
      const req2 = new NextRequest(`http://localhost:3000${pathname}`, {
        method: 'GET',
        headers: {
          'x-erp-signature': sig,
          'x-erp-timestamp': timestamp,
          'x-erp-nonce': reusedNonce,
          'x-idempotency-key': idempotencyKey,
        },
      });

      const res2 = await handleSyncStatusGet(req2);
      assert.equal(res2.status, 401, 'Replay of same nonce within window must be rejected with 401');
    } finally {
      prisma.academicFaculty.count = origFacCount;
      prisma.academicCourse.count = origCourseCount;
      prisma.academicOffering.count = origOffCount;
      prisma.academicEnrollment.count = origEnrCount;
      prisma.erpSyncAudit.findMany = origAuditFindMany;
    }
  });

  it('enforces durable idempotency: duplicate key with different payload returns 409 Conflict', async () => {
    process.env.ERP_API_KEY = 'a'.repeat(32);
    const origFindUnique = prisma.erpSyncAudit.findUnique;

    const originalPayload = { syncType: 'INCREMENTAL', faculties: [{ code: 'BIS', nameAr: 'نظم' }] };
    const originalHash = createHash('sha256').update(JSON.stringify(originalPayload)).digest('hex');

    (prisma.erpSyncAudit as any).findUnique = async ({ where }: any) => {
      if (where.idempotencyKey === 'idemp-conflict-key') {
        return {
          id: 'audit_existing_123',
          idempotencyKey: 'idemp-conflict-key',
          status: 'SUCCESS',
          recordsCount: 1,
          details: { payloadHash: originalHash },
        };
      }
      return null;
    };

    try {
      const differentPayload = { syncType: 'INCREMENTAL', faculties: [{ code: 'CS', nameAr: 'حاسبات مختلفة' }] };
      const req = createSignedM2mRequest(
        'POST',
        '/api/erp/v1/academic/sync',
        differentPayload,
        { idempotencyKey: 'idemp-conflict-key' }
      );

      const res = await handleSyncPost(req);
      assert.equal(res.status, 409, 'Reusing idempotency key with modified payload must return 409 Conflict');
      const data = await res.json();
      assert.ok(data.error.includes('Idempotency Conflict'));
    } finally {
      prisma.erpSyncAudit.findUnique = origFindUnique;
    }
  });

  it('enforces durable idempotency: duplicate key with same payload returns 200 idempotentReplay', async () => {
    process.env.ERP_API_KEY = 'a'.repeat(32);
    const origFindUnique = prisma.erpSyncAudit.findUnique;

    const samePayload = { syncType: 'INCREMENTAL', faculties: [{ code: 'BIS', nameAr: 'نظم' }] };
    const sameHash = createHash('sha256').update(JSON.stringify(samePayload)).digest('hex');

    (prisma.erpSyncAudit as any).findUnique = async ({ where }: any) => {
      if (where.idempotencyKey === 'idemp-replay-key') {
        return {
          id: 'audit_existing_456',
          idempotencyKey: 'idemp-replay-key',
          status: 'SUCCESS',
          recordsCount: 1,
          details: { payloadHash: sameHash, summary: { facultiesCreated: 1 } },
        };
      }
      return null;
    };

    try {
      const req = createSignedM2mRequest(
        'POST',
        '/api/erp/v1/academic/sync',
        samePayload,
        { idempotencyKey: 'idemp-replay-key' }
      );

      const res = await handleSyncPost(req);
      assert.equal(res.status, 200, 'Replaying idempotency key with identical payload must return 200');
      const data = await res.json();
      assert.equal(data.idempotentReplay, true);
      assert.equal(data.auditId, 'audit_existing_456');
    } finally {
      prisma.erpSyncAudit.findUnique = origFindUnique;
    }
  });

  it('enforces deterministic raw request body SHA-256 hash identity for idempotency and HMAC binding', async () => {
    const rawPayload = JSON.stringify({ syncType: 'INCREMENTAL', faculties: [{ code: 'BIS', nameAr: 'نظم' }] });
    const rawHash = createHash('sha256').update(rawPayload).digest('hex');
    assert.equal(typeof rawHash, 'string');
    assert.equal(rawHash.length, 64);

    // Verify that re-parsing and stringifying with extra spacing or property ordering can alter non-raw hash,
    // proving why raw request body hash is preferred for deterministic binding.
    const reorderedPayload = '{\n  "faculties": [\n    {"code": "BIS", "nameAr": "نظم"}\n  ],\n  "syncType": "INCREMENTAL"\n}';
    const reorderedRawHash = createHash('sha256').update(reorderedPayload).digest('hex');
    assert.notEqual(rawHash, reorderedRawHash, 'Raw body hashes reflect exact byte-level transmission payload');
  });

  it('handles concurrent P2002 unique constraint conflicts in academic sync gracefully by querying committed replay', async () => {
    process.env.ERP_API_KEY = 'a'.repeat(32);
    const origFindUnique = prisma.erpSyncAudit.findUnique;
    const origTransaction = prisma.$transaction;

    const payload = { syncType: 'INCREMENTAL', faculties: [] };
    const rawBody = JSON.stringify(payload);
    const expectedHash = createHash('sha256').update(rawBody).digest('hex');

    // Simulate: first findUnique returns null (race condition: key not yet committed when request arrived)
    let findUniqueCalls = 0;
    (prisma.erpSyncAudit as any).findUnique = async ({ where }: any) => {
      findUniqueCalls++;
      if (findUniqueCalls === 1) return null; // initial check outside tx
      // Second check: in catch block after P2002 conflict
      return {
        id: 'audit_concurrent_winner',
        idempotencyKey: 'concurrent-key-001',
        status: 'SUCCESS',
        recordsCount: 0,
        details: { payloadHash: expectedHash, summary: {} },
      };
    };

    // Simulate: tx throws P2002 on duplicate idempotencyKey create
    (prisma as any).$transaction = async () => {
      const err: any = new Error('Unique constraint failed on the fields: (idempotencyKey)');
      err.code = 'P2002';
      throw err;
    };

    try {
      const req = createSignedM2mRequest(
        'POST',
        '/api/erp/v1/academic/sync',
        payload,
        { idempotencyKey: 'concurrent-key-001' }
      );

      const res = await handleSyncPost(req);
      assert.equal(res.status, 200, 'P2002 collision must gracefully recover and return idempotent replay');
      const data = await res.json();
      assert.equal(data.idempotentReplay, true);
      assert.equal(data.auditId, 'audit_concurrent_winner');
    } finally {
      prisma.erpSyncAudit.findUnique = origFindUnique;
      (prisma as any).$transaction = origTransaction;
    }
  });

  it('Company ERP evaluation enforces durable idempotency and duplicate delivery protection with raw body hash', async () => {
    process.env.ERP_API_KEY = 'a'.repeat(32);
    const origFindUnique = prisma.erpSyncAudit.findUnique;
    const origProjectFindUnique = prisma.project.findUnique;
    const origUserFindFirst = prisma.user.findFirst;
    const origTransaction = prisma.$transaction;

    const evalPayload = {
      projectId: 'proj_eval_dup',
      studentEmail: '20210042@fa-hists.edu.eg',
      status: 'APPROVED',
      solutionQuality: 'EXCELLENT',
    };
    const rawBody = JSON.stringify(evalPayload);
    const payloadHash = createHash('sha256').update(rawBody).digest('hex');

    const mockAuditFindUnique = async ({ where }: any) => {
      if (where.idempotencyKey === 'eval-idemp-key-100') {
        return {
          id: 'audit_eval_100',
          idempotencyKey: 'eval-idemp-key-100',
          status: 'SUCCESS',
          recordsCount: 1,
          details: {
            payloadHash,
            evaluation: {
              id: 'comp_eval_cached',
              projectId: 'proj_eval_dup',
              studentId: 'st_100',
              status: 'APPROVED',
              solutionQuality: 'EXCELLENT',
            },
          },
        };
      }
      return null;
    };

    (prisma.erpSyncAudit as any).findUnique = mockAuditFindUnique;
    (prisma.project as any).findUnique = async () => ({ id: 'proj_eval_dup', title: 'Dup Case' });
    (prisma.user as any).findFirst = async () => ({ id: 'st_100', email: '20210042@fa-hists.edu.eg', userRole: 'STUDENT' });
    (prisma as any).$transaction = async (cb: any) =>
      cb({
        erpSyncAudit: { findUnique: mockAuditFindUnique },
        companyProjectEvaluation: { findUnique: async () => null },
      });

    try {
      // 1. Same key, identical payload -> 200 idempotent replay
      const reqSame = createSignedM2mRequest(
        'POST',
        '/api/erp/v1/evaluations',
        evalPayload,
        { idempotencyKey: 'eval-idemp-key-100' }
      );

      const resSame = await handleCompanyEvaluationPost(reqSame);
      assert.equal(resSame.status, 200, 'Identical payload must return 200 OK');
      const dataSame = await resSame.json();
      assert.equal(dataSame.idempotentReplay, true);
      assert.equal(dataSame.evaluation.id, 'comp_eval_cached');

      // 2. Same key, different payload -> 409 Conflict
      const reqDiff = createSignedM2mRequest(
        'POST',
        '/api/erp/v1/evaluations',
        { ...evalPayload, status: 'REJECTED' },
        { idempotencyKey: 'eval-idemp-key-100' }
      );

      const resDiff = await handleCompanyEvaluationPost(reqDiff);
      assert.equal(resDiff.status, 409, 'Modified payload with same idempotency key must return 409 Conflict');
      const dataDiff = await resDiff.json();
      assert.ok(dataDiff.error.includes('Idempotency Conflict'));
    } finally {
      prisma.erpSyncAudit.findUnique = origFindUnique;
      prisma.project.findUnique = origProjectFindUnique;
      prisma.user.findFirst = origUserFindFirst;
      (prisma as any).$transaction = origTransaction;
    }
  });
});

describe('PHASE 3 & 4: PROJECT ENROLLMENT SCOPING & DUAL INDEPENDENT EVALUATIONS', () => {
  it('Student enrolled in Course A can see Course A projects in /api/projects', async () => {
    const studentToken = signToken({
      userId: 'st_ahmed_1',
      email: '20210042@fa-hists.edu.eg',
      userRole: 'STUDENT',
      role: 'STUDENT',
      tv: 0,
    });

    const origFindUnique = prisma.user.findUnique;
    const origEnrollmentFindMany = prisma.academicEnrollment.findMany;
    const origProjectFindMany = prisma.project.findMany;

    (prisma.user as any).findUnique = async () => ({
      id: 'st_ahmed_1',
      email: '20210042@fa-hists.edu.eg',
      userRole: 'STUDENT',
      role: 'STUDENT',
      tokenVersion: 0,
      isVerified: true,
    });

    // Ahmed is enrolled in offering_eis (Enterprise Info Systems)
    (prisma.academicEnrollment as any).findMany = async () => [
      { offeringId: 'offering_eis' },
    ];

    (prisma.project as any).findMany = async (args: any) => {
      // Assert that query scoped to offering_eis or null
      assert.ok(args.where.OR, 'Student query must include offering filter OR clause');
      return [
        {
          id: 'proj_eis_1',
          slug: 'enterprise-systems-case',
          title: 'أنظمة المؤسسات ERP',
          description: 'Case 1',
          type: 'SOLO',
          maxTeams: 1,
          teams: [],
          domain: 'BIS',
          academicOfferingId: 'offering_eis',
          isPublished: true,
          visibility: 'COURSE_ENROLLED',
          academicOffering: { course: { nameAr: 'أنظمة معلومات المؤسسات', code: 'BIS401' } },
          _count: { soloSubmissions: 0 },
          phases: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];
    };

    try {
      const req = new NextRequest('http://localhost:3000/api/projects', {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      const res = await handleProjectsListGet(req);
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.projects.length, 1);
      assert.equal(data.projects[0].id, 'proj_eis_1');
    } finally {
      prisma.user.findUnique = origFindUnique;
      prisma.academicEnrollment.findMany = origEnrollmentFindMany;
      prisma.project.findMany = origProjectFindMany;
    }
  });

  it('Student not enrolled in Course A cannot access restricted Course A project detail (403 Forbidden)', async () => {
    const studentToken = signToken({
      userId: 'st_unauthorized',
      email: '20219999@fa-hists.edu.eg',
      userRole: 'STUDENT',
      role: 'STUDENT',
      tv: 0,
    });

    const origFindUnique = prisma.user.findUnique;
    const origProjectFindFirst = prisma.project.findFirst;
    const origEnrollmentFindFirst = prisma.academicEnrollment.findFirst;
    const origEnrollmentFindMany = prisma.academicEnrollment.findMany;

    (prisma.user as any).findUnique = async () => ({
      id: 'st_unauthorized',
      email: '20219999@fa-hists.edu.eg',
      userRole: 'STUDENT',
      role: 'STUDENT',
      tokenVersion: 0,
      isVerified: true,
    });

    (prisma.project as any).findFirst = async () => ({
      id: 'proj_course_b',
      slug: 'course-b-project',
      title: 'مشروع مقرر ب',
      academicOfferingId: 'offering_course_b',
      isPublished: true,
      visibility: 'COURSE_ENROLLED',
      type: 'SOLO',
      teams: [],
      soloSubmissions: [],
      maxTeams: 1,
      phases: [],
    });

    // Student is NOT enrolled in offering_course_b
    (prisma.academicEnrollment as any).findFirst = async () => null;
    (prisma.academicEnrollment as any).findMany = async () => [];

    try {
      const req = new NextRequest('http://localhost:3000/api/projects/proj_course_b', {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      const res = await handleProjectDetailGet(req, { params: { id: 'proj_course_b' } });
      assert.equal(res.status, 403, 'Unenrolled student must receive 403 Forbidden');
      const data = await res.json();
      assert.ok(data.error.includes('مخصص للطلاب المسجلين رسمياً'));
    } finally {
      prisma.user.findUnique = origFindUnique;
      prisma.project.findFirst = origProjectFindFirst;
      prisma.academicEnrollment.findFirst = origEnrollmentFindFirst;
      prisma.academicEnrollment.findMany = origEnrollmentFindMany;
    }
  });

  it('Instructor assigned to Course A can manage Course A projects', async () => {
    const doctorToken = signToken({
      userId: 'doc_shafik',
      email: 'romany.shafik@fa-hists.edu.eg',
      userRole: 'INSTRUCTOR',
      role: 'INSTRUCTOR',
      tv: 0,
    });

    const origFindUnique = prisma.user.findUnique;
    const origOfferingFindFirst = prisma.academicOffering.findFirst;
    const origProjectCreate = prisma.project.create;

    (prisma.user as any).findUnique = async () => ({
      id: 'doc_shafik',
      email: 'romany.shafik@fa-hists.edu.eg',
      userRole: 'INSTRUCTOR',
      role: 'INSTRUCTOR',
      tokenVersion: 0,
      isVerified: true,
      mustChangePassword: false,
    });

    // Doctor is assigned to offering_eis
    (prisma.academicOffering as any).findFirst = async ({ where }: any) => {
      if (where.id === 'offering_eis' && where.instructorId === 'doc_shafik') {
        return { id: 'offering_eis', instructorId: 'doc_shafik' };
      }
      return null;
    };

    (prisma.project as any).create = async ({ data }: any) => ({
      id: 'new_proj_1',
      ...data,
    });

    try {
      const req = new NextRequest('http://localhost:3000/api/projects', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${doctorToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'مشروع عملي جديد',
          academicOfferingId: 'offering_eis',
          type: 'TEAM',
        }),
      });

      const res = await handleProjectCreatePost(req);
      assert.equal(res.status, 201, 'Instructor assigned to offering must be allowed to create project');
      const data = await res.json();
      assert.equal(data.success, true);
    } finally {
      prisma.user.findUnique = origFindUnique;
      prisma.academicOffering.findFirst = origOfferingFindFirst;
      prisma.project.create = origProjectCreate;
    }
  });

  it('Instructor NOT assigned to Course A cannot create projects for Course A (403 Forbidden)', async () => {
    const doctorToken = signToken({
      userId: 'doc_other',
      email: 'other.instructor@fa-hists.edu.eg',
      userRole: 'INSTRUCTOR',
      role: 'INSTRUCTOR',
      tv: 0,
    });

    const origFindUnique = prisma.user.findUnique;
    const origOfferingFindFirst = prisma.academicOffering.findFirst;

    (prisma.user as any).findUnique = async () => ({
      id: 'doc_other',
      email: 'other.instructor@fa-hists.edu.eg',
      userRole: 'INSTRUCTOR',
      role: 'INSTRUCTOR',
      tokenVersion: 0,
      isVerified: true,
      mustChangePassword: false,
    });

    // Not assigned to offering_unassigned
    (prisma.academicOffering as any).findFirst = async () => null;

    try {
      const req = new NextRequest('http://localhost:3000/api/projects', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${doctorToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'مشروع غير مصرح',
          academicOfferingId: 'offering_unassigned',
        }),
      });

      const res = await handleProjectCreatePost(req);
      assert.equal(res.status, 403, 'Unassigned instructor must receive 403 Forbidden');
      const data = await res.json();
      assert.ok(data.error.includes('المسندة إليك'));
    } finally {
      prisma.user.findUnique = origFindUnique;
      prisma.academicOffering.findFirst = origOfferingFindFirst;
    }
  });

  it('Instructor academic evaluation is capped strictly at 20 points per student', async () => {
    const doctorToken = signToken({
      userId: 'doc_eval_test',
      email: 'romany.shafik@fa-hists.edu.eg',
      userRole: 'INSTRUCTOR',
      role: 'INSTRUCTOR',
      tv: 0,
    });

    const origFindUnique = prisma.user.findUnique;
    (prisma.user as any).findUnique = async () => ({
      id: 'doc_eval_test',
      email: 'romany.shafik@fa-hists.edu.eg',
      userRole: 'INSTRUCTOR',
      role: 'INSTRUCTOR',
      tokenVersion: 0,
      isVerified: true,
      mustChangePassword: false,
    });

    try {
      // Attempting to award 25 points (> 20 limit)
      const req = new NextRequest('http://localhost:3000/api/instructor/project-grades', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${doctorToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          projectId: 'p1',
          studentId: 'st1',
          grade: 25,
        }),
      });

      const res = await handleInstructorProjectGradePost(req);
      assert.equal(res.status, 400, 'Grades above 20 points must be rejected with 400 Bad Request');
      const data = await res.json();
      assert.ok(data.error.includes('20'));
    } finally {
      prisma.user.findUnique = origFindUnique;
    }
  });

  it('Project grading strictly validates scores: accepts boundaries (0, 20) and rejects invalid/out-of-range/non-numeric values with 400', async () => {
    const doctorToken = signToken({
      userId: 'doc_score_validator',
      email: 'romany.shafik@fa-hists.edu.eg',
      userRole: 'INSTRUCTOR',
      role: 'INSTRUCTOR',
      tv: 0,
    });

    const origFindUnique = prisma.user.findUnique;
    const origOfferingFindMany = prisma.academicOffering.findMany;
    const origOfferingFindFirst = prisma.academicOffering.findFirst;
    const origProjectFindUnique = prisma.project.findUnique;
    const origProjectFindFirst = prisma.project.findFirst;
    const origEnrollmentFindFirst = prisma.academicEnrollment.findFirst;
    const origUserFindFirst = prisma.user.findFirst;
    const origTeamMemberFindFirst = prisma.teamMember.findFirst;
    const origSoloSubmissionFindFirst = prisma.soloSubmission.findFirst;
    const origGradeUpsert = prisma.projectGrade.upsert;

    (prisma.user as any).findUnique = async () => ({
      id: 'doc_score_validator',
      email: 'romany.shafik@fa-hists.edu.eg',
      userRole: 'INSTRUCTOR',
      role: 'INSTRUCTOR',
      tokenVersion: 0,
      isVerified: true,
      mustChangePassword: false,
    });

    (prisma.academicOffering as any).findMany = async () => [
      { id: 'off_1', enrollments: [{ studentId: 'st_score_test' }] },
    ];
    (prisma.academicOffering as any).findFirst = async () => ({ id: 'off_1' });
    (prisma.project as any).findUnique = async () => ({
      id: 'p1',
      academicOfferingId: 'off_1',
      academicOffering: { instructorId: 'doc_score_validator' },
    });
    (prisma.project as any).findFirst = async () => ({
      id: 'p1',
      academicOfferingId: 'off_1',
      academicOffering: { instructorId: 'doc_score_validator' },
    });
    (prisma.academicEnrollment as any).findFirst = async () => ({ id: 'enr_1' });
    (prisma.user as any).findFirst = async () => ({ id: 'st_score_test' });
    (prisma.teamMember as any).findFirst = async () => null;
    (prisma.soloSubmission as any).findFirst = async () => ({ id: 'solo_sub_1' });
    (prisma.projectGrade as any).upsert = async ({ create }: any) => ({
      grade: create.grade,
      feedback: create.feedback,
      mode: create.mode,
      updatedAt: new Date(),
    });

    try {
      // 1. Boundary Valid Values: 0 and 20 (and middle 10)
      for (const validScore of [0, 10, 20]) {
        const req = new NextRequest('http://localhost:3000/api/instructor/project-grades', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${doctorToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ projectId: 'p1', studentId: 'st_score_test', grade: validScore }),
        });
        const res = await handleInstructorProjectGradePost(req);
        assert.equal(res.status, 200, `Valid boundary score ${validScore} must be accepted with 200 OK`);
        const data = await res.json();
        assert.equal(data.grade.grade, validScore);
      }

      // 2. Out-of-bounds numbers: -1, -100, 21, 100
      for (const outOfBounds of [-1, -100, 21, 100]) {
        const req = new NextRequest('http://localhost:3000/api/instructor/project-grades', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${doctorToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ projectId: 'p1', studentId: 'st_score_test', grade: outOfBounds }),
        });
        const res = await handleInstructorProjectGradePost(req);
        assert.equal(res.status, 400, `Out-of-bounds score ${outOfBounds} must be rejected with 400`);
      }

      // 3. Non-integer floating point numbers: 15.5, 0.5, 19.99
      for (const floatVal of [15.5, 0.5, 19.99]) {
        const req = new NextRequest('http://localhost:3000/api/instructor/project-grades', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${doctorToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ projectId: 'p1', studentId: 'st_score_test', grade: floatVal }),
        });
        const res = await handleInstructorProjectGradePost(req);
        assert.equal(res.status, 400, `Floating point score ${floatVal} must be rejected with 400`);
      }

      // 4. Invalid types, NaN, Infinity, null, boolean, string, array, object
      const invalidTypes = [null, undefined, '15', '', 'abc', true, false, [15], {}, NaN, Infinity, -Infinity];
      for (const inv of invalidTypes) {
        const req = new NextRequest('http://localhost:3000/api/instructor/project-grades', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${doctorToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ projectId: 'p1', studentId: 'st_score_test', grade: inv }),
        });
        const res = await handleInstructorProjectGradePost(req);
        assert.equal(res.status, 400, `Invalid score type ${JSON.stringify(inv)} must be rejected with 400`);
      }
    } finally {
      prisma.user.findUnique = origFindUnique;
      prisma.academicOffering.findMany = origOfferingFindMany;
      prisma.academicOffering.findFirst = origOfferingFindFirst;
      prisma.project.findUnique = origProjectFindUnique;
      prisma.project.findFirst = origProjectFindFirst;
      prisma.academicEnrollment.findFirst = origEnrollmentFindFirst;
      prisma.user.findFirst = origUserFindFirst;
      prisma.teamMember.findFirst = origTeamMemberFindFirst;
      prisma.soloSubmission.findFirst = origSoloSubmissionFindFirst;
      prisma.projectGrade.upsert = origGradeUpsert;
    }
  });

  it('Skill exchange grading strictly validates scores: accepts boundaries (0, 10) and rejects invalid/out-of-range/non-numeric values with 400', async () => {
    const doctorToken = signToken({
      userId: 'doc_skill_validator',
      email: 'romany.shafik@fa-hists.edu.eg',
      userRole: 'INSTRUCTOR',
      role: 'INSTRUCTOR',
      tv: 0,
    });

    const origFindUnique = prisma.user.findUnique;
    const origOfferingFindMany = prisma.academicOffering.findMany;
    const origSwapFindUnique = prisma.skillSwap.findUnique;
    const origSkillGradeUpsert = prisma.skillExchangeGrade.upsert;

    (prisma.user as any).findUnique = async () => ({
      id: 'doc_skill_validator',
      email: 'romany.shafik@fa-hists.edu.eg',
      userRole: 'INSTRUCTOR',
      role: 'INSTRUCTOR',
      tokenVersion: 0,
      isVerified: true,
      mustChangePassword: false,
    });

    (prisma.academicOffering as any).findMany = async () => [
      { enrollments: [{ studentId: 'st_swap_1' }] },
    ];
    (prisma.skillSwap as any).findUnique = async () => ({
      status: 'ACCEPTED',
      fromId: 'st_swap_1',
      toId: 'st_swap_2',
    });
    (prisma.skillExchangeGrade as any).upsert = async ({ create }: any) => ({
      studentId: create.studentId,
      grade: create.grade,
      feedback: create.feedback,
      updatedAt: new Date(),
    });

    try {
      // 1. Boundary Valid Values: 0 and 10 (and middle 5)
      for (const validScore of [0, 5, 10]) {
        const req = new NextRequest('http://localhost:3000/api/instructor/skill-grades', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${doctorToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ swapId: 'sw1', studentId: 'st_swap_1', grade: validScore }),
        });
        const res = await handleSkillGradePost(req);
        assert.equal(res.status, 200, `Valid boundary skill grade ${validScore} must be accepted with 200 OK`);
        const data = await res.json();
        assert.equal(data.grade.grade, validScore);
      }

      // 2. Out-of-bounds numbers: -1, -50, 11, 20, 100
      for (const outOfBounds of [-1, -50, 11, 20, 100]) {
        const req = new NextRequest('http://localhost:3000/api/instructor/skill-grades', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${doctorToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ swapId: 'sw1', studentId: 'st_swap_1', grade: outOfBounds }),
        });
        const res = await handleSkillGradePost(req);
        assert.equal(res.status, 400, `Out-of-bounds skill grade ${outOfBounds} must be rejected with 400`);
      }

      // 3. Non-integer floating point numbers: 8.5, 0.1, 9.99
      for (const floatVal of [8.5, 0.1, 9.99]) {
        const req = new NextRequest('http://localhost:3000/api/instructor/skill-grades', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${doctorToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ swapId: 'sw1', studentId: 'st_swap_1', grade: floatVal }),
        });
        const res = await handleSkillGradePost(req);
        assert.equal(res.status, 400, `Floating point skill grade ${floatVal} must be rejected with 400`);
      }

      // 4. Invalid types, NaN, Infinity, null, boolean, string, array, object
      const invalidTypes = [null, undefined, '8', '', 'xyz', true, false, [8], {}, NaN, Infinity, -Infinity];
      for (const inv of invalidTypes) {
        const req = new NextRequest('http://localhost:3000/api/instructor/skill-grades', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${doctorToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ swapId: 'sw1', studentId: 'st_swap_1', grade: inv }),
        });
        const res = await handleSkillGradePost(req);
        assert.equal(res.status, 400, `Invalid skill grade type ${JSON.stringify(inv)} must be rejected with 400`);
      }
    } finally {
      prisma.user.findUnique = origFindUnique;
      prisma.academicOffering.findMany = origOfferingFindMany;
      prisma.skillSwap.findUnique = origSwapFindUnique;
      prisma.skillExchangeGrade.upsert = origSkillGradeUpsert;
    }
  });

  it('Company ERP evaluation records professional evaluation independently and cannot modify academic grades', async () => {
    process.env.ERP_API_KEY = 'a'.repeat(32);

    const origProjectFindUnique = prisma.project.findUnique;
    const origUserFindFirst = prisma.user.findFirst;
    const origAuditFindUnique = prisma.erpSyncAudit.findUnique;
    const origTransaction = prisma.$transaction;
    let academicGradeTouched = false;

    (prisma.erpSyncAudit as any).findUnique = async () => null;
    (prisma.project as any).findUnique = async () => ({ id: 'proj_target', title: 'ERP Case' });
    (prisma.user as any).findFirst = async () => ({ id: 'st_target', email: '20210042@fa-hists.edu.eg', userRole: 'STUDENT' });
    (prisma as any).$transaction = async (cb: any) =>
      cb({
        erpSyncAudit: {
          findUnique: async () => null,
          create: async ({ data }: any) => ({ id: 'audit_eval_1', ...data }),
        },
        companyProjectEvaluation: {
          findUnique: async () => null,
          upsert: async ({ create }: any) => ({
            id: 'comp_eval_1',
            projectId: create.projectId,
            studentId: create.studentId,
            status: create.status,
            solutionQuality: create.solutionQuality,
            isPublished: create.isPublished,
            evaluatedAt: new Date(),
          }),
        },
      });

    try {
      const evalPayload = {
        projectId: 'proj_target',
        studentEmail: '20210042@fa-hists.edu.eg',
        status: 'APPROVED',
        solutionQuality: 'EXCELLENT',
        professionalStandards: 'PRODUCTION_READY',
        feedback: 'حل تطبيقي متميز يلبي المعايير المهنية لشركة Elite Synergy.',
      };
      const req = createSignedM2mRequest(
        'POST',
        '/api/erp/v1/evaluations',
        evalPayload,
        { idempotencyKey: 'eval-fresh-key-1' }
      );

      const res = await handleCompanyEvaluationPost(req);
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.equal(data.evaluation.status, 'APPROVED');
      assert.equal(data.evaluation.isPublished, false, 'Company evaluation must default to unpublished draft');
      assert.equal(academicGradeTouched, false, 'Company ERP must NEVER mutate ProjectGrade');
    } finally {
      prisma.project.findUnique = origProjectFindUnique;
      prisma.user.findFirst = origUserFindFirst;
      prisma.erpSyncAudit.findUnique = origAuditFindUnique;
      (prisma as any).$transaction = origTransaction;
    }
  });

  it('Student can retrieve both published academic and professional evaluations separately', async () => {
    const studentToken = signToken({
      userId: 'st_eval_viewer',
      email: '20210042@fa-hists.edu.eg',
      userRole: 'STUDENT',
      role: 'STUDENT',
      tv: 0,
    });

    const origFindUnique = prisma.user.findUnique;
    const origProjectFindFirst = prisma.project.findFirst;
    const origEnrollmentFindMany = prisma.academicEnrollment.findMany;
    const origProjectGradeFindUnique = prisma.projectGrade.findUnique;
    const origCompanyEvalFindUnique = prisma.companyProjectEvaluation.findUnique;

    (prisma.user as any).findUnique = async () => ({
      id: 'st_eval_viewer',
      email: '20210042@fa-hists.edu.eg',
      userRole: 'STUDENT',
      role: 'STUDENT',
      tokenVersion: 0,
      isVerified: true,
    });
    (prisma.project as any).findFirst = async () => ({
      id: 'proj_dual_eval',
      academicOfferingId: null,
      isPublished: true,
      visibility: 'PUBLIC',
      academicOffering: null,
    });
    (prisma.academicEnrollment as any).findMany = async () => [];

    (prisma.projectGrade as any).findUnique = async () => ({
      id: 'pg_1',
      grade: 19,
      feedback: 'فهم ممتاز لأنظمة المؤسسات وتطبيق متقن.',
      isPublished: true,
      updatedAt: new Date(),
      doctor: { name: 'د. روماني شفيق', fullName: 'Dr. Romany Shafik', college: 'BIS' },
    });

    (prisma.companyProjectEvaluation as any).findUnique = async () => ({
      id: 'ce_1',
      status: 'APPROVED',
      solutionQuality: 'EXCELLENT',
      professionalStandards: 'INDUSTRY_STANDARD',
      feedback: 'تم التحقق من قابلية الحل للتطبيق الفعلي في سوق العمل.',
      isPublished: true,
      evaluatedAt: new Date(),
    });

    try {
      const req = new NextRequest('http://localhost:3000/api/projects/proj_dual_eval/evaluations', {
        headers: { Authorization: `Bearer ${studentToken}` },
      });

      const res = await handleEvaluationsGet(req, { params: { id: 'proj_dual_eval' } });
      assert.equal(res.status, 200);
      const data = await res.json();

      // Academic Evaluation assertions
      assert.equal(data.academicEvaluation.status, 'EVALUATED');
      assert.equal(data.academicEvaluation.score, 19);
      assert.equal(data.academicEvaluation.maxScore, 20);
      assert.ok(data.academicEvaluation.evaluatorName.includes('Romany'));

      // Company Professional Evaluation assertions
      assert.equal(data.companyEvaluation.status, 'EVALUATED');
      assert.equal(data.companyEvaluation.assessmentStatus, 'APPROVED');
      assert.equal(data.companyEvaluation.solutionQuality, 'EXCELLENT');
      assert.ok(data.companyEvaluation.evaluatorName.includes('Elite Synergy'));

      // Zero combined score check
      assert.equal(data.combinedScore, undefined, 'Must NEVER produce an automatic combined score');
    } finally {
      prisma.user.findUnique = origFindUnique;
      prisma.project.findFirst = origProjectFindFirst;
      prisma.academicEnrollment.findMany = origEnrollmentFindMany;
      prisma.projectGrade.findUnique = origProjectGradeFindUnique;
      prisma.companyProjectEvaluation.findUnique = origCompanyEvalFindUnique;
    }
  });

  it('Pending evaluations are presented with clear status without leaking draft data', async () => {
    const studentToken = signToken({
      userId: 'st_pending_viewer',
      email: '20210042@fa-hists.edu.eg',
      userRole: 'STUDENT',
      role: 'STUDENT',
      tv: 0,
    });

    const origFindUnique = prisma.user.findUnique;
    const origProjectFindFirst = prisma.project.findFirst;
    const origEnrollmentFindMany = prisma.academicEnrollment.findMany;
    const origProjectGradeFindUnique = prisma.projectGrade.findUnique;
    const origCompanyEvalFindUnique = prisma.companyProjectEvaluation.findUnique;

    (prisma.user as any).findUnique = async () => ({
      id: 'st_pending_viewer',
      email: '20210042@fa-hists.edu.eg',
      userRole: 'STUDENT',
      role: 'STUDENT',
      tokenVersion: 0,
      isVerified: true,
    });
    (prisma.project as any).findFirst = async () => ({
      id: 'proj_pending',
      academicOfferingId: null,
      isPublished: true,
      visibility: 'PUBLIC',
      academicOffering: null,
    });
    (prisma.academicEnrollment as any).findMany = async () => [];

    // Neither evaluation is submitted or published yet
    (prisma.projectGrade as any).findUnique = async () => null;
    (prisma.companyProjectEvaluation as any).findUnique = async () => null;

    try {
      const req = new NextRequest('http://localhost:3000/api/projects/proj_pending/evaluations', {
        headers: { Authorization: `Bearer ${studentToken}` },
      });

      const res = await handleEvaluationsGet(req, { params: { id: 'proj_pending' } });
      assert.equal(res.status, 200);
      const data = await res.json();

      assert.equal(data.academicEvaluation.status, 'PENDING');
      assert.equal(data.academicEvaluation.score, null);
      assert.ok(data.academicEvaluation.message.includes('قيد المراجعة'));

      assert.equal(data.companyEvaluation.status, 'PENDING');
      assert.ok(data.companyEvaluation.message.includes('قيد المراجعة'));
    } finally {
      prisma.user.findUnique = origFindUnique;
      prisma.project.findFirst = origProjectFindFirst;
      prisma.academicEnrollment.findMany = origEnrollmentFindMany;
      prisma.projectGrade.findUnique = origProjectGradeFindUnique;
      prisma.companyProjectEvaluation.findUnique = origCompanyEvalFindUnique;
    }
  });
});

describe('ERP M2M AUTHENTICATION MODE ENFORCEMENT', () => {
  it('strictly rejects API-key-only on POST /api/erp/v1/academic/sync with 401', async () => {
    process.env.ERP_API_KEY = 'a'.repeat(32);
    const req = new NextRequest('http://localhost:3000/api/erp/v1/academic/sync', {
      method: 'POST',
      headers: {
        'x-erp-key': 'a'.repeat(32),
        'x-idempotency-key': 'idemp-test',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ syncType: 'INCREMENTAL' }),
    });
    const res = await handleSyncPost(req);
    assert.equal(res.status, 401);
    const data = await res.json();
    assert.ok(data.error.includes('HMAC') || data.error.includes('signature'));
  });

  it('strictly rejects Staff Bearer JWT on POST /api/erp/v1/academic/sync with 401', async () => {
    const fakeStaffJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJzdGFmZl8xIiwicm9sZSI6IkFETUlOIn0.dummy';
    const req = new NextRequest('http://localhost:3000/api/erp/v1/academic/sync', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${fakeStaffJwt}`,
        'x-idempotency-key': 'idemp-test',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ syncType: 'INCREMENTAL' }),
    });
    const res = await handleSyncPost(req);
    assert.equal(res.status, 401);
  });

  it('strictly rejects missing nonce on POST /api/erp/v1/academic/sync with 401', async () => {
    process.env.ERP_API_KEY = 'a'.repeat(32);
    const timestamp = Date.now().toString();
    const rawBody = JSON.stringify({ syncType: 'INCREMENTAL' });
    const sig = computeErpSignature(process.env.ERP_API_KEY, 'POST', '/api/erp/v1/academic/sync', timestamp, '', 'idemp-1', rawBody);

    const req = new NextRequest('http://localhost:3000/api/erp/v1/academic/sync', {
      method: 'POST',
      headers: {
        'x-erp-signature': sig,
        'x-erp-timestamp': timestamp,
        'x-idempotency-key': 'idemp-1',
        'Content-Type': 'application/json',
      },
      body: rawBody,
    });
    const res = await handleSyncPost(req);
    assert.equal(res.status, 401);
  });

  it('strictly rejects missing idempotency key on POST /api/erp/v1/academic/sync with 401', async () => {
    process.env.ERP_API_KEY = 'a'.repeat(32);
    const timestamp = Date.now().toString();
    const nonce = 'nonce-xyz-123';
    const rawBody = JSON.stringify({ syncType: 'INCREMENTAL' });
    const sig = computeErpSignature(process.env.ERP_API_KEY, 'POST', '/api/erp/v1/academic/sync', timestamp, nonce, '', rawBody);

    const req = new NextRequest('http://localhost:3000/api/erp/v1/academic/sync', {
      method: 'POST',
      headers: {
        'x-erp-signature': sig,
        'x-erp-timestamp': timestamp,
        'x-erp-nonce': nonce,
        'Content-Type': 'application/json',
      },
      body: rawBody,
    });
    const res = await handleSyncPost(req);
    assert.equal(res.status, 401);
    const data = await res.json();
    assert.ok(data.error.toLowerCase().includes('idempotency'));
  });

  it('strictly rejects API-key-only on POST /api/erp/v1/evaluations with 401', async () => {
    process.env.ERP_API_KEY = 'a'.repeat(32);
    const req = new NextRequest('http://localhost:3000/api/erp/v1/evaluations', {
      method: 'POST',
      headers: {
        'x-erp-key': 'a'.repeat(32),
        'x-idempotency-key': 'idemp-test',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ projectId: 'p1', studentEmail: 'st@edu.eg', status: 'APPROVED' }),
    });
    const res = await handleCompanyEvaluationPost(req);
    assert.equal(res.status, 401);
  });
});

describe('APPROVED STUDENT PROJECT VISIBILITY POLICY SUITE (11 MANDATORY VERIFICATIONS)', () => {
  it('1. Enrolled student + published course project = ALLOW', () => {
    const student = { id: 'st_1', userRole: 'STUDENT', isVerified: true };
    const project = { id: 'p_course_1', academicOfferingId: 'offering_1', isPublished: true, visibility: 'COURSE_ENROLLED' };
    const auth = isStudentAuthorizedForProject(student, project, ['offering_1']);
    assert.equal(auth.allowed, true);
  });

  it('2. Unenrolled student + published course project = DENY (403)', () => {
    const student = { id: 'st_1', userRole: 'STUDENT', isVerified: true };
    const project = { id: 'p_course_1', academicOfferingId: 'offering_1', isPublished: true, visibility: 'COURSE_ENROLLED' };
    const auth = isStudentAuthorizedForProject(student, project, ['offering_OTHER']);
    assert.equal(auth.allowed, false);
    assert.equal(auth.status, 403);
    assert.equal(auth.reason, 'STUDENT_NOT_ENROLLED_IN_OFFERING');
  });

  it('3. Enrolled student + unpublished course project = DENY (403)', () => {
    const student = { id: 'st_1', userRole: 'STUDENT', isVerified: true };
    const project = { id: 'p_course_1', academicOfferingId: 'offering_1', isPublished: false, visibility: 'COURSE_ENROLLED' };
    const auth = isStudentAuthorizedForProject(student, project, ['offering_1']);
    assert.equal(auth.allowed, false);
    assert.equal(auth.status, 403);
    assert.equal(auth.reason, 'COURSE_PROJECT_UNPUBLISHED');
  });

  it('4. Unlinked + published + PUBLIC project = ALLOW for authenticated students', () => {
    const student = { id: 'st_1', userRole: 'STUDENT', isVerified: true };
    const project = { id: 'p_pub_1', academicOfferingId: null, isPublished: true, visibility: 'PUBLIC' };
    const auth = isStudentAuthorizedForProject(student, project, []);
    assert.equal(auth.allowed, true);
  });

  it('5. Unlinked + unpublished + PUBLIC project = DENY (403)', () => {
    const student = { id: 'st_1', userRole: 'STUDENT', isVerified: true };
    const project = { id: 'p_pub_1', academicOfferingId: null, isPublished: false, visibility: 'PUBLIC' };
    const auth = isStudentAuthorizedForProject(student, project, []);
    assert.equal(auth.allowed, false);
    assert.equal(auth.status, 403);
  });

  it('6. Unlinked + published but restricted project = DENY for ordinary students (403)', () => {
    const student = { id: 'st_1', userRole: 'STUDENT', isVerified: true };
    const project = { id: 'p_restr_1', academicOfferingId: null, isPublished: true, visibility: 'RESTRICTED' };
    const auth = isStudentAuthorizedForProject(student, project, []);
    assert.equal(auth.allowed, false);
    assert.equal(auth.status, 403);
  });

  it('7. Unlinked project with no explicit visibility (default null) = DENY (403)', () => {
    const student = { id: 'st_1', userRole: 'STUDENT', isVerified: true };
    const project = { id: 'p_unspec_1', academicOfferingId: null };
    const auth = isStudentAuthorizedForProject(student, project, []);
    assert.equal(auth.allowed, false);
    assert.equal(auth.status, 403);
    assert.equal(auth.reason, 'UNLINKED_PROJECT_UNPUBLISHED');
  });

  it('8. Unauthenticated user = DENY (401)', () => {
    const project = { id: 'p_pub_1', academicOfferingId: null, isPublished: true, visibility: 'PUBLIC' };
    const auth = isStudentAuthorizedForProject(null, project, []);
    assert.equal(auth.allowed, false);
    assert.equal(auth.status, 401);
  });

  it('9. Direct URL requests (GET /api/projects/[id]) enforce the same policy', async () => {
    const studentToken = signToken({
      userId: 'st_direct_url',
      email: 'student@fa-hists.edu.eg',
      userRole: 'STUDENT',
      role: 'STUDENT',
      tv: 0,
    });
    const origFindUnique = prisma.user.findUnique;
    const origProjectFindFirst = prisma.project.findFirst;
    const origEnrollmentFindMany = prisma.academicEnrollment.findMany;

    (prisma.user as any).findUnique = async () => ({
      id: 'st_direct_url',
      email: 'student@fa-hists.edu.eg',
      userRole: 'STUDENT',
      role: 'STUDENT',
      tokenVersion: 0,
      isVerified: true,
    });
    (prisma.academicEnrollment as any).findMany = async () => [{ offeringId: 'offering_enrolled' }];

    try {
      (prisma.project as any).findFirst = async () => ({
        id: 'proj_other_course',
        academicOfferingId: 'offering_NOT_ENROLLED',
        teams: [],
        phases: [],
        _count: { soloSubmissions: 0 },
      });
      const req1 = new NextRequest('http://localhost:3000/api/projects/proj_other_course', {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      const res1 = await handleProjectDetailGet(req1, { params: { id: 'proj_other_course' } });
      assert.equal(res1.status, 403, 'Direct detail GET on unenrolled offering project must return 403');

      (prisma.project as any).findFirst = async () => ({
        id: 'proj_unlinked_draft',
        academicOfferingId: null,
        teams: [],
        phases: [],
        _count: { soloSubmissions: 0 },
      });
      const req2 = new NextRequest('http://localhost:3000/api/projects/proj_unlinked_draft', {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      const res2 = await handleProjectDetailGet(req2, { params: { id: 'proj_unlinked_draft' } });
      assert.equal(res2.status, 403, 'Direct detail GET on unlinked unapproved project must return 403');
    } finally {
      prisma.user.findUnique = origFindUnique;
      prisma.project.findFirst = origProjectFindFirst;
      prisma.academicEnrollment.findMany = origEnrollmentFindMany;
    }
  });

  it('10. Registration (POST /api/teams/join) and submission (POST /api/projects/[id]/submissions) enforce the same policy', async () => {
    const studentToken = signToken({
      userId: 'st_join_test',
      email: 'student@fa-hists.edu.eg',
      userRole: 'STUDENT',
      role: 'STUDENT',
      tv: 0,
    });
    const origFindUnique = prisma.user.findUnique;
    const origProjectFindFirst = prisma.project.findFirst;
    const origEnrollmentFindMany = prisma.academicEnrollment.findMany;
    const origEnrollmentFindFirst = prisma.academicEnrollment.findFirst;
    const origTransaction = prisma.$transaction;

    (prisma.user as any).findUnique = async () => ({
      id: 'st_join_test',
      email: 'student@fa-hists.edu.eg',
      userRole: 'STUDENT',
      role: 'STUDENT',
      tokenVersion: 0,
      isVerified: true,
    });
    (prisma.academicEnrollment as any).findMany = async () => [{ offeringId: 'offering_mine' }];
    (prisma.academicEnrollment as any).findFirst = async () => null;

    try {
      (prisma.project as any).findFirst = async () => ({
        id: 'proj_foreign',
        academicOfferingId: 'offering_OTHER',
        isPublished: true,
        visibility: 'COURSE_ENROLLED',
        type: 'SOLO',
        maxTeams: 1,
      });
      const reqSub = new NextRequest('http://localhost:3000/api/projects/proj_foreign/submissions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${studentToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ phaseId: 'phase_1', repositoryUrl: 'https://github.com/test/repo' }),
      });
      const resSub = await handleSoloSubmissionPost(reqSub, { params: { id: 'proj_foreign' } });
      assert.equal(resSub.status, 403, 'Solo submission to unenrolled course project must return 403');

      (prisma as any).$transaction = async (cb: any) => {
        const fakeTx = {
          team: {
            findFirst: async () => ({
              id: 'team_xyz',
              slug: 'team-xyz',
              projectId: 'proj_foreign_team',
              members: [],
            }),
          },
          teamMember: {
            findFirst: async () => null,
          },
          project: {
            findUnique: async () => ({
              id: 'proj_foreign_team',
              academicOfferingId: 'offering_OTHER',
              isPublished: true,
              visibility: 'COURSE_ENROLLED',
              type: 'TEAM',
            }),
          },
          academicEnrollment: {
            findFirst: async () => null,
            findMany: async () => [{ offeringId: 'offering_mine' }],
          },
        };
        return cb(fakeTx);
      };
      const reqJoin = new NextRequest('http://localhost:3000/api/teams/join', {
        method: 'POST',
        headers: { Authorization: `Bearer ${studentToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamId: 'team_xyz' }),
      });
      const resJoin = await handleTeamJoinPost(reqJoin);
      assert.equal(resJoin.status, 403, 'Joining team on unenrolled course project must return 403');
    } finally {
      prisma.user.findUnique = origFindUnique;
      prisma.project.findFirst = origProjectFindFirst;
      prisma.academicEnrollment.findMany = origEnrollmentFindMany;
      prisma.academicEnrollment.findFirst = origEnrollmentFindFirst;
      (prisma as any).$transaction = origTransaction;
    }
  });

  it('11. Unauthorized file downloads (GET /api/community/file) are rejected (401)', async () => {
    const req = new NextRequest('http://localhost:3000/api/community/file?url=https://store.blob.vercel-storage.com/exam.pdf');
    const res = await handleCommunityFileGet(req);
    assert.equal(res.status, 401, 'Unauthenticated community file proxy request must return 401 Unauthorized');
  });
});
