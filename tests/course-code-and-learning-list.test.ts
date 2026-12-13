// tests/course-code-and-learning-list.test.ts
// Offline unit & API route tests for Course Identifier Codes (رقم معرف المادة),
// Learning List workflows (Student / Instructor / ERP v2), and Community Post Reporting.
process.env.ERP_JWT_SECRET =
  process.env.ERP_JWT_SECRET || 'erp-v2-test-jwt-secret-at-least-32-characters';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'main-test-jwt-secret-at-least-32-characters';

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { NextRequest } from 'next/server';

import prisma from '@/lib/prisma';
import { signToken } from '@/lib/services/authService';
import {
  listErpCoursesWithOfferings,
  resolveCourseOfferingFromInput,
} from '@/lib/services/academicData';
import { COURSES, findCatalogCourseCode } from '@/lib/data/courses';
import {
  AiUnavailableError,
  generateProjectPlan,
  matchStudentToProjects,
  matchStudentToTeams,
} from '@/lib/services/aiService';
import { GET as erpCoursesGet } from '@/app/api/erp/v2/courses/route';
import { POST as erpProjectsPost } from '@/app/api/erp/v2/projects/route';
import { PATCH as erpProjectPatch } from '@/app/api/erp/v2/projects/[id]/route';
import {
  GET as erpLearningGet,
  POST as erpLearningPost,
} from '@/app/api/erp/v2/learning-list/route';
import { PATCH as erpLearningPatch } from '@/app/api/erp/v2/learning-list/[id]/route';
import {
  POST as studentLearningPost,
  DELETE as studentLearningDelete,
} from '@/app/api/learning-list/my/route';
import { POST as instructorLearningPost } from '@/app/api/instructor/learning-list/route';
import { POST as communityReportPost } from '@/app/api/community/posts/[id]/report/route';
import { PATCH as communityPostPatch } from '@/app/api/community/[id]/route';
import { POST as communityCommentPost } from '@/app/api/community/posts/[id]/comments/route';

function makeStaffJwt(staffId: string, role = 'ADMIN'): string {
  return jwt.sign({ staffId, role, typ: 'erp' }, process.env.ERP_JWT_SECRET!, {
    expiresIn: '1h',
  });
}

async function withMockedStaff<T>(
  staffRecord: { id: string; email: string; role: string; active: boolean } | null,
  fn: () => Promise<T>
): Promise<T> {
  const originalFindUnique = prisma.erpStaff.findUnique;
  (prisma.erpStaff as unknown as { findUnique: unknown }).findUnique = async () =>
    staffRecord;
  try {
    return await fn();
  } finally {
    (prisma.erpStaff as unknown as { findUnique: unknown }).findUnique =
      originalFindUnique;
  }
}

describe('Course Identifier Codes (رقم معرف المادة) & ERP v2 Course Linking', () => {
  it('lists courses from DB and curriculum catalog with unique courseCode values', async () => {
    const origCourseFindMany = prisma.academicCourse.findMany;
    (prisma.academicCourse as unknown as { findMany: unknown }).findMany = async () => [
      {
        id: 'crs_1',
        code: 'BIS414',
        nameAr: 'أنظمة معلومات المؤسسات',
        nameEn: 'Enterprise Information Systems',
        department: 'BIS',
        isOfficial: true,
        offerings: [
          {
            id: 'off_bis414_1',
            groupName: 'مجموعة 1',
            academicYear: 4,
            term: 1,
            isOfficial: true,
            instructor: { name: 'د. روماني', fullName: 'د. روماني شفيق' },
            _count: { projects: 2, enrollments: 35 },
          },
        ],
      },
    ];

    try {
      const all = await listErpCoursesWithOfferings();
      assert.ok(all.length >= 45, 'Must include catalog + DB courses');
      const eis = all.find((c) => c.courseCode === 'BIS414');
      assert.ok(eis, 'EIS course must have courseCode BIS414');
      assert.equal(eis.offerings[0]?.id, 'off_bis414_1');

      const searched = await listErpCoursesWithOfferings({ search: 'BIS323' });
      assert.equal(searched.length, 1);
      assert.equal(searched[0]?.courseCode, 'BIS323');
      assert.equal(searched[0]?.isProvisioned, false);
    } finally {
      (prisma.academicCourse as unknown as { findMany: unknown }).findMany = origCourseFindMany;
    }
  });

  it('GET /api/erp/v2/courses requires auth (401) and returns courseCode items for staff JWT', async () => {
    const unauthReq = new NextRequest('http://localhost:3000/api/erp/v2/courses');
    const unauthRes = await erpCoursesGet(unauthReq);
    assert.equal(unauthRes.status, 401);

    const origCourseFindMany = prisma.academicCourse.findMany;
    (prisma.academicCourse as unknown as { findMany: unknown }).findMany = async () => [];
    const token = makeStaffJwt('staff_1', 'STAFF');

    try {
      const res = await withMockedStaff(
        { id: 'staff_1', email: 'staff@sanad.com', role: 'STAFF', active: true },
        () =>
          erpCoursesGet(
            new NextRequest('http://localhost:3000/api/erp/v2/courses?search=BIS411', {
              headers: { Authorization: `Bearer ${token}` },
            })
          )
      );
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.total, 1);
      assert.equal(data.items[0].courseCode, 'BIS411');
    } finally {
      (prisma.academicCourse as unknown as { findMany: unknown }).findMany = origCourseFindMany;
    }
  });

  it('resolveCourseOfferingFromInput resolves known courseCode and rejects unknown codes (400)', async () => {
    const origCourseFindMany = prisma.academicCourse.findMany;
    const origCourseUpdate = prisma.academicCourse.update;
    (prisma.academicCourse as unknown as { findMany: unknown }).findMany = async () => [
      {
        id: 'crs_bis312',
        code: null,
        nameAr: 'قواعد بيانات',
        nameEn: 'Databases',
        department: 'BIS',
        facultyId: 'fac_bis',
        offerings: [
          { id: 'off_bis312_a', academicYear: 3, term: 1, groupName: 'عام', isOfficial: true },
        ],
      },
    ];
    (prisma.academicCourse as unknown as { update: unknown }).update = async () => ({});

    try {
      const ok = await resolveCourseOfferingFromInput({ courseCode: 'bis312' });
      assert.equal(ok.ok, true);
      if (ok.ok) {
        assert.equal(ok.offering?.id, 'off_bis312_a');
        assert.equal(ok.offering?.course.code, 'BIS312');
      }

      const bad = await resolveCourseOfferingFromInput({ courseCode: 'UNKNOWN999' });
      assert.equal(bad.ok, false);
      if (!bad.ok) {
        assert.equal(bad.status, 400);
      }
    } finally {
      (prisma.academicCourse as unknown as { findMany: unknown }).findMany = origCourseFindMany;
      (prisma.academicCourse as unknown as { update: unknown }).update = origCourseUpdate;
    }
  });

  it('POST /api/erp/v2/projects attaches project directly to offering matched by courseCode', async () => {
    const origCourseFindMany = prisma.academicCourse.findMany;
    const origProjCreate = prisma.project.create;
    const origAuditCreate = prisma.erpAuditLog.create;

    let capturedCreateData: Record<string, unknown> | null = null;
    (prisma.academicCourse as unknown as { findMany: unknown }).findMany = async () => [
      {
        id: 'crs_414',
        code: 'BIS414',
        nameAr: 'أنظمة معلومات المؤسسات',
        nameEn: 'Enterprise Information Systems',
        department: 'BIS',
        facultyId: 'fac_bis',
        offerings: [
          { id: 'off_target_414', academicYear: 4, term: 1, groupName: 'عام', isOfficial: true },
        ],
      },
    ];
    (prisma.project as unknown as { create: unknown }).create = async ({ data }: { data: Record<string, unknown> }) => {
      capturedCreateData = data;
      return {
        id: 'proj_new_1',
        slug: data.slug,
        title: data.title,
        description: data.description,
        type: data.type,
        domain: data.domain,
        isPublished: data.isPublished,
        visibility: data.visibility,
        academicOfferingId: data.academicOfferingId,
        createdAt: new Date('2026-12-12T10:00:00Z'),
        academicOffering: {
          academicYear: 4,
          term: 1,
          groupName: 'عام',
          course: { code: 'BIS414', nameAr: 'أنظمة معلومات المؤسسات', department: 'BIS' },
        },
      };
    };
    (prisma.erpAuditLog as unknown as { create: unknown }).create = async () => ({});

    const token = makeStaffJwt('admin_1', 'ADMIN');
    try {
      const res = await withMockedStaff(
        { id: 'admin_1', email: 'admin@sanad.com', role: 'ADMIN', active: true },
        () =>
          erpProjectsPost(
            new NextRequest('http://localhost:3000/api/erp/v2/projects', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                title: 'مشروع تخطيط موارد ERP',
                description: 'تطبيق عملي متكامل على وحدة المبيعات والمخازن.',
                type: 'TEAM',
                domain: 'ERP Systems',
                courseCode: 'BIS414',
                isPublished: true,
              }),
            })
          )
      );

      assert.equal(res.status, 201);
      const data = await res.json();
      assert.equal(data.academicOfferingId, 'off_target_414');
      assert.equal(data.courseCode, 'BIS414');
      assert.equal(data.visibility, 'COURSE_ENROLLED');
      assert.equal((capturedCreateData as unknown as { academicOfferingId: string })?.academicOfferingId, 'off_target_414');

      // Unknown courseCode must return 400
      const badRes = await withMockedStaff(
        { id: 'admin_1', email: 'admin@sanad.com', role: 'ADMIN', active: true },
        () =>
          erpProjectsPost(
            new NextRequest('http://localhost:3000/api/erp/v2/projects', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                title: 'حالة برقم مادة غير موجود',
                description: 'اختبار التحقق من رقم المعرف',
                type: 'SOLO',
                courseCode: 'NONEXISTENT999',
              }),
            })
          )
      );
      assert.equal(badRes.status, 400);
    } finally {
      (prisma.academicCourse as unknown as { findMany: unknown }).findMany = origCourseFindMany;
      (prisma.project as unknown as { create: unknown }).create = origProjCreate;
      (prisma.erpAuditLog as unknown as { create: unknown }).create = origAuditCreate;
    }
  });
});

describe('Learning List (قائمة التعلم) & Review-to-Publish Governance', () => {
  it('GET /api/erp/v2/learning-list returns safe schemaPending=true fallback when DB table is absent (P2021)', async () => {
    const origFindMany = prisma.learningResourceItem.findMany;
    (prisma.learningResourceItem as unknown as { findMany: unknown }).findMany = async () => {
      const err = new Error('The table LearningResourceItem does not exist') as Error & { code: string };
      err.code = 'P2021';
      throw err;
    };

    const token = makeStaffJwt('staff_1', 'STAFF');
    try {
      const res = await withMockedStaff(
        { id: 'staff_1', email: 'staff@sanad.com', role: 'STAFF', active: true },
        () =>
          erpLearningGet(
            new NextRequest('http://localhost:3000/api/erp/v2/learning-list', {
              headers: { Authorization: `Bearer ${token}` },
            })
          )
      );
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.schemaPending, true);
      assert.deepEqual(data.items, []);
      assert.ok(Array.isArray(data.categories) && data.categories.length >= 6);
    } finally {
      (prisma.learningResourceItem as unknown as { findMany: unknown }).findMany = origFindMany;
    }
  });

  it('POST /api/erp/v2/learning-list never auto-publishes even if caller requests status=PUBLISHED', async () => {
    const origCreate = prisma.learningResourceItem.create;
    const origAudit = prisma.erpAuditLog.create;
    let savedStatus = '';

    (prisma.learningResourceItem as unknown as { create: unknown }).create = async ({ data }: { data: Record<string, unknown> }) => {
      savedStatus = String(data.status);
      return { id: 'lr_1', ...data, createdAt: new Date(), updatedAt: new Date() };
    };
    (prisma.erpAuditLog as unknown as { create: unknown }).create = async () => ({});

    const token = makeStaffJwt('staff_1', 'STAFF');
    try {
      const res = await withMockedStaff(
        { id: 'staff_1', email: 'staff@sanad.com', role: 'STAFF', active: true },
        () =>
          erpLearningPost(
            new NextRequest('http://localhost:3000/api/erp/v2/learning-list', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                title: 'دليل تصميم قواعد البيانات العلائقية',
                description: 'شرح عملي لطبيعة البيانات والتطبيع حتى 3NF.',
                category: 'INFORMATION_SYSTEMS',
                resourceType: 'TUTORIAL',
                resourceUrl: 'https://learn.microsoft.com/sql',
                status: 'PUBLISHED',
              }),
            })
          )
      );

      assert.equal(res.status, 201);
      assert.equal(savedStatus, 'DRAFT', 'Requests specifying PUBLISHED must downgrade to DRAFT');
    } finally {
      (prisma.learningResourceItem as unknown as { create: unknown }).create = origCreate;
      (prisma.erpAuditLog as unknown as { create: unknown }).create = origAudit;
    }
  });

  it('PATCH /api/erp/v2/learning-list/[id] enforces DRAFT->IN_REVIEW->PUBLISHED gate and role authorization', async () => {
    const origFindUnique = prisma.learningResourceItem.findUnique;
    const origUpdate = prisma.learningResourceItem.update;
    const origAudit = prisma.erpAuditLog.create;

    let currentStatus = 'DRAFT';
    (prisma.learningResourceItem as unknown as { findUnique: unknown }).findUnique = async () => ({
      id: 'lr_gate_1',
      title: 'مورد تعليمي',
      titleEn: null,
      description: 'وصف عملي',
      category: 'PROGRAMMING',
      learningObjective: null,
      level: 'BEGINNER',
      durationLabel: null,
      resourceType: 'LINK',
      resourceUrl: 'https://developer.mozilla.org',
      isExternal: true,
      courseCode: null,
      academicOfferingId: null,
      projectId: null,
      status: currentStatus,
    });
    (prisma.learningResourceItem as unknown as { update: unknown }).update = async ({ data }: { data: Record<string, unknown> }) => {
      if (data.status) currentStatus = String(data.status);
      return { id: 'lr_gate_1', ...data, status: currentStatus };
    };
    (prisma.erpAuditLog as unknown as { create: unknown }).create = async () => ({});

    const staffJwt = makeStaffJwt('staff_basic', 'STAFF');
    const reviewerJwt = makeStaffJwt('rev_1', 'REVIEWER');

    try {
      // 1. Plain STAFF cannot publish (403)
      const staffPub = await withMockedStaff(
        { id: 'staff_basic', email: 'basic@sanad.com', role: 'STAFF', active: true },
        () =>
          erpLearningPatch(
            new NextRequest('http://localhost:3000/api/erp/v2/learning-list/lr_gate_1', {
              method: 'PATCH',
              headers: { Authorization: `Bearer ${staffJwt}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'PUBLISH' }),
            }),
            { params: { id: 'lr_gate_1' } }
          )
      );
      assert.equal(staffPub.status, 403);

      // 2. REVIEWER cannot publish directly from DRAFT without SUBMIT_REVIEW first (409)
      const draftPub = await withMockedStaff(
        { id: 'rev_1', email: 'rev@sanad.com', role: 'REVIEWER', active: true },
        () =>
          erpLearningPatch(
            new NextRequest('http://localhost:3000/api/erp/v2/learning-list/lr_gate_1', {
              method: 'PATCH',
              headers: { Authorization: `Bearer ${reviewerJwt}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'PUBLISH' }),
            }),
            { params: { id: 'lr_gate_1' } }
          )
      );
      assert.equal(draftPub.status, 409);

      // 3. Submit to IN_REVIEW, then REVIEWER publishes (200)
      const subRes = await withMockedStaff(
        { id: 'staff_basic', email: 'basic@sanad.com', role: 'STAFF', active: true },
        () =>
          erpLearningPatch(
            new NextRequest('http://localhost:3000/api/erp/v2/learning-list/lr_gate_1', {
              method: 'PATCH',
              headers: { Authorization: `Bearer ${staffJwt}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'SUBMIT_REVIEW' }),
            }),
            { params: { id: 'lr_gate_1' } }
          )
      );
      assert.equal(subRes.status, 200);
      assert.equal(currentStatus, 'IN_REVIEW');

      const pubRes = await withMockedStaff(
        { id: 'rev_1', email: 'rev@sanad.com', role: 'REVIEWER', active: true },
        () =>
          erpLearningPatch(
            new NextRequest('http://localhost:3000/api/erp/v2/learning-list/lr_gate_1', {
              method: 'PATCH',
              headers: { Authorization: `Bearer ${reviewerJwt}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'PUBLISH', reviewNote: 'تم التحقق من الجودة' }),
            }),
            { params: { id: 'lr_gate_1' } }
          )
      );
      assert.equal(pubRes.status, 200);
      assert.equal(currentStatus, 'PUBLISHED');
    } finally {
      (prisma.learningResourceItem as unknown as { findUnique: unknown }).findUnique = origFindUnique;
      (prisma.learningResourceItem as unknown as { update: unknown }).update = origUpdate;
      (prisma.erpAuditLog as unknown as { create: unknown }).create = origAudit;
    }
  });

  it('POST/DELETE /api/learning-list/my enforces STUDENT role and allows saving & completing published items', async () => {
    const origUserFind = prisma.user.findUnique;
    const origItemFind = prisma.learningResourceItem.findUnique;
    const origEntryUpsert = prisma.studentLearningListEntry.upsert;
    const origEntryDeleteMany = prisma.studentLearningListEntry.deleteMany;

    const studentToken = signToken({
      userId: 'stu_learn_1',
      email: 'stu@fa-hists.edu.eg',
      userRole: 'STUDENT',
      role: 'Student',
      tv: 0,
    });
    const instrToken = signToken({
      userId: 'doc_learn_1',
      email: 'doc@fa-hists.edu.eg',
      userRole: 'INSTRUCTOR',
      role: 'INSTRUCTOR',
      tv: 0,
    });

    (prisma.user as unknown as { findUnique: unknown }).findUnique = async ({ where }: { where: { id?: string } }) => {
      if (where.id === 'stu_learn_1') {
        return {
          id: 'stu_learn_1',
          email: 'stu@fa-hists.edu.eg',
          name: 'طالب',
          userRole: 'STUDENT',
          role: 'Student',
          college: 'BIS',
          academicYear: 4,
          tokenVersion: 0,
          isVerified: true,
          mustChangePassword: false,
        };
      }
      return {
        id: 'doc_learn_1',
        email: 'doc@fa-hists.edu.eg',
        name: 'دكتور',
        userRole: 'INSTRUCTOR',
        role: 'INSTRUCTOR',
        college: 'BIS',
        tokenVersion: 0,
        isVerified: true,
        mustChangePassword: false,
      };
    };

    (prisma.learningResourceItem as unknown as { findUnique: unknown }).findUnique = async ({ where }: { where: { id: string } }) => {
      if (where.id === 'pub_1') return { id: 'pub_1', status: 'PUBLISHED' };
      if (where.id === 'draft_1') return { id: 'draft_1', status: 'DRAFT' };
      return null;
    };
    (prisma.studentLearningListEntry as unknown as { upsert: unknown }).upsert = async ({ create }: { create: Record<string, unknown> }) => ({
      id: 'entry_1',
      ...create,
    });
    (prisma.studentLearningListEntry as unknown as { deleteMany: unknown }).deleteMany = async () => ({ count: 1 });

    try {
      const nonStudent = await studentLearningPost(
        new NextRequest('http://localhost:3000/api/learning-list/my', {
          method: 'POST',
          headers: { Authorization: `Bearer ${instrToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ resourceId: 'pub_1' }),
        })
      );
      assert.equal(nonStudent.status, 403);

      const draftAttempt = await studentLearningPost(
        new NextRequest('http://localhost:3000/api/learning-list/my', {
          method: 'POST',
          headers: { Authorization: `Bearer ${studentToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ resourceId: 'draft_1' }),
        })
      );
      assert.equal(draftAttempt.status, 404);

      const saveComplete = await studentLearningPost(
        new NextRequest('http://localhost:3000/api/learning-list/my', {
          method: 'POST',
          headers: { Authorization: `Bearer ${studentToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ resourceId: 'pub_1', completed: true }),
        })
      );
      assert.equal(saveComplete.status, 200);
      const savedData = await saveComplete.json();
      assert.equal(savedData.entry.completed, true);

      const delRes = await studentLearningDelete(
        new NextRequest('http://localhost:3000/api/learning-list/my?resourceId=pub_1', {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${studentToken}` },
        })
      );
      assert.equal(delRes.status, 200);
    } finally {
      (prisma.user as unknown as { findUnique: unknown }).findUnique = origUserFind;
      (prisma.learningResourceItem as unknown as { findUnique: unknown }).findUnique = origItemFind;
      (prisma.studentLearningListEntry as unknown as { upsert: unknown }).upsert = origEntryUpsert;
      (prisma.studentLearningListEntry as unknown as { deleteMany: unknown }).deleteMany = origEntryDeleteMany;
    }
  });

  it('POST /api/instructor/learning-list blocks unauthorized offerings (403) and saves own course recommendations as IN_REVIEW', async () => {
    const origUserFind = prisma.user.findUnique;
    const origOffFindFirst = prisma.academicOffering.findFirst;
    const origItemCreate = prisma.learningResourceItem.create;

    const docToken = signToken({
      userId: 'doc_lr_1',
      email: 'doc_lr@fa-hists.edu.eg',
      userRole: 'INSTRUCTOR',
      role: 'INSTRUCTOR',
      tv: 0,
    });

    (prisma.user as unknown as { findUnique: unknown }).findUnique = async () => ({
      id: 'doc_lr_1',
      email: 'doc_lr@fa-hists.edu.eg',
      name: 'د. أحمد',
      userRole: 'INSTRUCTOR',
      role: 'INSTRUCTOR',
      tokenVersion: 0,
      isVerified: true,
      mustChangePassword: false,
    });

    (prisma.academicOffering as unknown as { findFirst: unknown }).findFirst = async ({ where }: { where: { id?: string; instructorId?: string } }) => {
      if (where.id === 'off_owned' && where.instructorId === 'doc_lr_1') {
        return {
          id: 'off_owned',
          academicYear: 4,
          course: { code: 'BIS414', nameAr: 'أنظمة معلومات المؤسسات', department: 'BIS' },
        };
      }
      return null;
    };

    let createdPayload: Record<string, unknown> | null = null;
    (prisma.learningResourceItem as unknown as { create: unknown }).create = async ({ data }: { data: Record<string, unknown> }) => {
      createdPayload = data;
      return { id: 'lr_doc_1', ...data };
    };

    try {
      const forbidden = await instructorLearningPost(
        new NextRequest('http://localhost:3000/api/instructor/learning-list', {
          method: 'POST',
          headers: { Authorization: `Bearer ${docToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: 'مورد لمقرر آخر',
            description: 'وصف',
            category: 'SYSTEMS_ANALYSIS',
            resourceType: 'LINK',
            resourceUrl: 'https://example.com',
            academicOfferingId: 'off_other_doc',
          }),
        })
      );
      assert.equal(forbidden.status, 403);

      const allowed = await instructorLearningPost(
        new NextRequest('http://localhost:3000/api/instructor/learning-list', {
          method: 'POST',
          headers: { Authorization: `Bearer ${docToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: 'مرجع هندسة النظم المؤسسية',
            description: 'شرح تطبيقي لحالات ERP',
            category: 'INFORMATION_SYSTEMS',
            resourceType: 'PDF',
            resourceUrl: 'https://example.com/erp-guide.pdf',
            academicOfferingId: 'off_owned',
          }),
        })
      );
      assert.equal(allowed.status, 201);
      assert.equal((createdPayload as unknown as { status: string; courseCode: string })?.status, 'IN_REVIEW');
      assert.equal((createdPayload as unknown as { status: string; courseCode: string })?.courseCode, 'BIS414');
    } finally {
      (prisma.user as unknown as { findUnique: unknown }).findUnique = origUserFind;
      (prisma.academicOffering as unknown as { findFirst: unknown }).findFirst = origOffFindFirst;
      (prisma.learningResourceItem as unknown as { create: unknown }).create = origItemCreate;
    }
  });
});

describe('Community Post Reporting Safeguards', () => {
  it('blocks self-reports (400), handles duplicate reports (409), and records valid reports (201)', async () => {
    const origUserFind = prisma.user.findUnique;
    const origPostFind = prisma.post.findUnique;
    const origReportCreate = prisma.postReport.create;

    const studentToken = signToken({
      userId: 'stu_rep_1',
      email: 'rep@fa-hists.edu.eg',
      userRole: 'STUDENT',
      role: 'Student',
      tv: 0,
    });

    (prisma.user as unknown as { findUnique: unknown }).findUnique = async () => ({
      id: 'stu_rep_1',
      email: 'rep@fa-hists.edu.eg',
      name: 'طالب',
      userRole: 'STUDENT',
      role: 'Student',
      college: 'BIS',
      tokenVersion: 0,
      isVerified: true,
      mustChangePassword: false,
    });

    (prisma.post as unknown as { findUnique: unknown }).findUnique = async ({ where }: { where: { id: string } }) => {
      if (where.id === 'post_own') return { id: 'post_own', authorId: 'stu_rep_1', community: 'BIS' };
      if (where.id === 'post_other') return { id: 'post_other', authorId: 'stu_other', community: 'BIS' };
      return null;
    };

    let duplicate = false;
    (prisma.postReport as unknown as { create: unknown }).create = async ({ data }: { data: Record<string, unknown> }) => {
      if (duplicate) {
        const err = new Error('Unique constraint failed') as Error & { code: string };
        err.code = 'P2002';
        throw err;
      }
      duplicate = true;
      return { id: 'rep_1', ...data };
    };

    try {
      const selfRes = await communityReportPost(
        new NextRequest('http://localhost:3000/api/community/posts/post_own/report', {
          method: 'POST',
          headers: { Authorization: `Bearer ${studentToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: 'SPAM' }),
        }),
        { params: { id: 'post_own' } }
      );
      assert.equal(selfRes.status, 400);

      const okRes = await communityReportPost(
        new NextRequest('http://localhost:3000/api/community/posts/post_other/report', {
          method: 'POST',
          headers: { Authorization: `Bearer ${studentToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: 'SPAM', details: 'محتوى دعائي متكرر' }),
        }),
        { params: { id: 'post_other' } }
      );
      assert.equal(okRes.status, 201);

      const dupRes = await communityReportPost(
        new NextRequest('http://localhost:3000/api/community/posts/post_other/report', {
          method: 'POST',
          headers: { Authorization: `Bearer ${studentToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: 'SPAM' }),
        }),
        { params: { id: 'post_other' } }
      );
      assert.equal(dupRes.status, 409);
    } finally {
      (prisma.user as unknown as { findUnique: unknown }).findUnique = origUserFind;
      (prisma.post as unknown as { findUnique: unknown }).findUnique = origPostFind;
      (prisma.postReport as unknown as { create: unknown }).create = origReportCreate;
    }
  });
});

describe('Reviewer Fixes: CRS Fallback, ERP Project PATCH, Instructor Ownership & Community Serialization', () => {
  it('resolves CRS- fallback courseCode for uncoded ad-hoc DB courses', async () => {
    const origCourseFindMany = prisma.academicCourse.findMany;
    const origCourseUpdate = prisma.academicCourse.update;

    (prisma.academicCourse as unknown as { findMany: unknown }).findMany = async () => [
      {
        id: 'ck_adhoc_ab12cd',
        code: null,
        nameAr: 'مادة تخصصية خاصة',
        nameEn: 'Special Elective Topic',
        department: 'BIS',
        facultyId: null,
        isOfficial: false,
        offerings: [
          {
            id: 'off_adhoc_1',
            academicYear: 4,
            term: 2,
            groupName: 'عام',
            isOfficial: false,
          },
        ],
      },
    ];
    (prisma.academicCourse as unknown as { update: unknown }).update = async () => ({});

    try {
      const resolved = await resolveCourseOfferingFromInput({
        courseCode: 'CRS-AB12CD',
      });
      assert.equal(resolved.ok, true);
      if (resolved.ok) {
        assert.equal(resolved.offering?.id, 'off_adhoc_1');
        assert.equal(resolved.offering?.course.code, 'CRS-AB12CD');
      }
    } finally {
      (prisma.academicCourse as unknown as { findMany: unknown }).findMany = origCourseFindMany;
      (prisma.academicCourse as unknown as { update: unknown }).update = origCourseUpdate;
    }
  });

  it('PATCH /api/erp/v2/projects/[id] enforces ADMIN role and supports publish + courseCode re-link', async () => {
    const origProjFind = prisma.project.findUnique;
    const origProjUpdate = prisma.project.update;
    const origCourseFindMany = prisma.academicCourse.findMany;
    const origAuditCreate = prisma.erpAuditLog.create;

    const staffToken = makeStaffJwt('stf_1', 'STAFF');
    const adminToken = makeStaffJwt('adm_1', 'ADMIN');

    (prisma.project as unknown as { findUnique: unknown }).findUnique = async ({ where }: { where: { id: string } }) => {
      if (where.id === 'proj_draft') {
        return {
          id: 'proj_draft',
          title: 'مسودة مشروع',
          description: 'وصف أولي',
          type: 'TEAM',
          domain: 'BIS',
          isPublished: false,
          visibility: 'COURSE_ENROLLED',
          academicOfferingId: 'off_old',
          academicOffering: {
            id: 'off_old',
            academicYear: 3,
            term: 1,
            groupName: 'عام',
            course: { code: 'BIS312', nameAr: 'قواعد بيانات', department: 'BIS' },
          },
          createdAt: new Date('2026-12-01T00:00:00Z'),
        };
      }
      return null;
    };

    (prisma.academicCourse as unknown as { findMany: unknown }).findMany = async () => [
      {
        id: 'crs_414',
        code: 'BIS414',
        nameAr: 'أنظمة معلومات المؤسسات',
        nameEn: 'Enterprise Information Systems',
        department: 'BIS',
        facultyId: null,
        offerings: [
          {
            id: 'off_414',
            academicYear: 4,
            term: 1,
            groupName: 'عام',
            isOfficial: true,
          },
        ],
      },
    ];

    (prisma.project as unknown as { update: unknown }).update = async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'proj_draft',
      title: (data.title as string) || 'مسودة مشروع',
      description: (data.description as string) || 'وصف أولي',
      type: 'TEAM',
      domain: 'BIS',
      isPublished: Boolean(data.isPublished),
      visibility: (data.visibility as string) || 'COURSE_ENROLLED',
      academicOfferingId: (data.academicOfferingId as string) || 'off_414',
      academicOffering: {
        id: 'off_414',
        academicYear: 4,
        term: 1,
        groupName: 'عام',
        course: { code: 'BIS414', nameAr: 'أنظمة معلومات المؤسسات', department: 'BIS' },
      },
      createdAt: new Date('2026-12-01T00:00:00Z'),
    });
    (prisma.erpAuditLog as unknown as { create: unknown }).create = async () => ({ id: 'aud_1' });

    try {
      const forbidden = await withMockedStaff(
        { id: 'stf_1', email: 'staff@sanad.edu.eg', role: 'STAFF', active: true },
        () =>
          erpProjectPatch(
            new NextRequest('http://localhost:3000/api/erp/v2/projects/proj_draft', {
              method: 'PATCH',
              headers: { Authorization: `Bearer ${staffToken}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({ isPublished: true }),
            }),
            { params: { id: 'proj_draft' } }
          )
      );
      assert.equal(forbidden.status, 403);

      const published = await withMockedStaff(
        { id: 'adm_1', email: 'admin@sanad.edu.eg', role: 'ADMIN', active: true },
        () =>
          erpProjectPatch(
            new NextRequest('http://localhost:3000/api/erp/v2/projects/proj_draft', {
              method: 'PATCH',
              headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({ isPublished: true, courseCode: 'bis414' }),
            }),
            { params: { id: 'proj_draft' } }
          )
      );
      assert.equal(published.status, 200);
      const body = await published.json();
      assert.equal(body.isPublished, true);
      assert.equal(body.courseCode, 'BIS414');
      assert.equal(body.academicOfferingId, 'off_414');
    } finally {
      (prisma.project as unknown as { findUnique: unknown }).findUnique = origProjFind;
      (prisma.project as unknown as { update: unknown }).update = origProjUpdate;
      (prisma.academicCourse as unknown as { findMany: unknown }).findMany = origCourseFindMany;
      (prisma.erpAuditLog as unknown as { create: unknown }).create = origAuditCreate;
    }
  });

  it('POST /api/instructor/learning-list blocks unowned projectId and unowned courseCode (403)', async () => {
    const origUserFind = prisma.user.findUnique;
    const origProjFindFirst = prisma.project.findFirst;
    const origOffFindMany = prisma.academicOffering.findMany;

    const docToken = makeStaffJwt('not_used');
    void docToken;
    const instructorJwt = signToken({
      userId: 'doc_guard_1',
      email: 'doc_guard@fa-hists.edu.eg',
      userRole: 'INSTRUCTOR',
      role: 'INSTRUCTOR',
      tv: 0,
    });

    (prisma.user as unknown as { findUnique: unknown }).findUnique = async () => ({
      id: 'doc_guard_1',
      email: 'doc_guard@fa-hists.edu.eg',
      name: 'د. سارة',
      userRole: 'INSTRUCTOR',
      role: 'INSTRUCTOR',
      tokenVersion: 0,
      isVerified: true,
      mustChangePassword: false,
    });
    (prisma.project as unknown as { findFirst: unknown }).findFirst = async () => null;
    (prisma.academicOffering as unknown as { findMany: unknown }).findMany = async () => [
      {
        id: 'off_doc_414',
        academicYear: 4,
        course: { code: 'BIS414', nameAr: 'أنظمة معلومات المؤسسات', department: 'BIS' },
      },
    ];

    try {
      const badProj = await instructorLearningPost(
        new NextRequest('http://localhost:3000/api/instructor/learning-list', {
          method: 'POST',
          headers: { Authorization: `Bearer ${instructorJwt}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: 'مورد',
            description: 'وصف',
            category: 'PROGRAMMING',
            resourceType: 'LINK',
            resourceUrl: 'https://example.com',
            projectId: 'proj_unowned',
          }),
        })
      );
      assert.equal(badProj.status, 403);

      const badCourseCode = await instructorLearningPost(
        new NextRequest('http://localhost:3000/api/instructor/learning-list', {
          method: 'POST',
          headers: { Authorization: `Bearer ${instructorJwt}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: 'مورد',
            description: 'وصف',
            category: 'PROGRAMMING',
            resourceType: 'LINK',
            resourceUrl: 'https://example.com',
            courseCode: 'BIS111',
          }),
        })
      );
      assert.equal(badCourseCode.status, 403);
    } finally {
      (prisma.user as unknown as { findUnique: unknown }).findUnique = origUserFind;
      (prisma.project as unknown as { findFirst: unknown }).findFirst = origProjFindFirst;
      (prisma.academicOffering as unknown as { findMany: unknown }).findMany = origOffFindMany;
    }
  });

  it('Community comment reply enforces same postId + flattens depth, and post PATCH returns full card payload', async () => {
    const origUserFind = prisma.user.findUnique;
    const origPostFind = prisma.post.findUnique;
    const origPostUpdate = prisma.post.update;
    const origCommentCount = prisma.postComment.count;
    const origCommentFind = prisma.postComment.findUnique;
    const origCommentCreate = prisma.postComment.create;
    const origNotifCreate = prisma.notification.create;

    const stuToken = signToken({
      userId: 'stu_comm_1',
      email: 'comm1@fa-hists.edu.eg',
      userRole: 'STUDENT',
      role: 'Student',
      tv: 0,
    });

    (prisma.user as unknown as { findUnique: unknown }).findUnique = async () => ({
      id: 'stu_comm_1',
      email: 'comm1@fa-hists.edu.eg',
      name: 'يوسف',
      userRole: 'STUDENT',
      role: 'Student',
      college: 'BIS',
      tokenVersion: 0,
      isVerified: true,
      mustChangePassword: false,
    });
    (prisma.postComment as unknown as { count: unknown }).count = async () => 0;
    (prisma.post as unknown as { findUnique: unknown }).findUnique = async ({ where }: { where: { id: string } }) => ({
      id: where.id,
      authorId: 'stu_comm_1',
      content: 'النص القديم',
      contentAr: 'ترجمة قديمة',
      mediaType: null,
      mediaUrl: null,
      fileName: null,
      fileUrl: null,
      sharedPostId: null,
      community: 'BIS',
      author: {
        id: 'stu_comm_1',
        name: 'يوسف',
        fullName: 'يوسف أحمد',
        avatar: '',
        avatarType: 'MALE',
        college: 'BIS',
        specialty: 'BIS',
      },
    });
    (prisma.postComment as unknown as { findUnique: unknown }).findUnique = async ({ where }: { where: { id: string } }) => {
      if (where.id === 'c_other_post') {
        return { id: 'c_other_post', postId: 'post_999', parentId: null, authorId: 'stu_2', author: { name: 'سلمى' } };
      }
      if (where.id === 'reply_lvl1') {
        return { id: 'reply_lvl1', postId: 'post_1', parentId: 'top_c_1', authorId: 'stu_2', author: { name: 'سلمى' } };
      }
      return null;
    };

    let savedParentId: string | null = null;
    let savedActionUrl = '';
    (prisma.postComment as unknown as { create: unknown }).create = async ({ data }: { data: { parentId: string } }) => {
      savedParentId = data.parentId;
      return {
        id: 'reply_lvl2',
        postId: 'post_1',
        parentId: data.parentId,
        authorId: 'stu_comm_1',
        text: 'رد مرتب',
        textAr: null,
        createdAt: new Date(),
        author: { name: 'يوسف', avatar: '', avatarType: 'MALE' },
        reactions: [],
      };
    };
    (prisma.notification as unknown as { create: unknown }).create = async ({ data }: { data: { actionUrl: string } }) => {
      savedActionUrl = data.actionUrl;
      return { id: 'notif_1' };
    };
    (prisma.post as unknown as { update: unknown }).update = async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'post_1',
      authorId: 'stu_comm_1',
      academicYear: 4,
      content: data.content,
      contentAr: data.contentAr,
      mediaType: null,
      mediaUrl: null,
      fileName: null,
      fileUrl: null,
      sharedPostId: null,
      sharedPost: null,
      createdAt: new Date('2026-12-01T10:00:00Z'),
      updatedAt: new Date('2026-12-01T10:05:00Z'),
      author: {
        id: 'stu_comm_1',
        name: 'يوسف',
        fullName: 'يوسف أحمد',
        avatar: '',
        avatarType: 'MALE',
        college: 'BIS',
        specialty: 'BIS',
      },
      likes: [{ userId: 'stu_comm_1', user: { name: 'يوسف' } }],
      comments: [
        {
          id: 'top_c_1',
          authorId: 'stu_2',
          text: 'تعليق أصلي',
          textAr: null,
          createdAt: new Date('2026-12-01T10:01:00Z'),
          author: { name: 'سلمى', avatar: '', avatarType: 'FEMALE' },
          reactions: [],
          nestedReplies: [
            {
              id: 'reply_lvl1',
              authorId: 'stu_comm_1',
              text: 'رد متداخل',
              textAr: null,
              createdAt: new Date('2026-12-01T10:02:00Z'),
              author: { name: 'يوسف', avatar: '', avatarType: 'MALE' },
              reactions: [],
            },
          ],
          replies: [],
        },
      ],
    });

    try {
      const wrongPostReply = await communityCommentPost(
        new NextRequest('http://localhost:3000/api/community/posts/post_1/comments', {
          method: 'POST',
          headers: { Authorization: `Bearer ${stuToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: 'رد خاطئ', parentId: 'c_other_post' }),
        }),
        { params: { id: 'post_1' } }
      );
      assert.equal(wrongPostReply.status, 404);

      const nestedReply = await communityCommentPost(
        new NextRequest('http://localhost:3000/api/community/posts/post_1/comments', {
          method: 'POST',
          headers: { Authorization: `Bearer ${stuToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: 'رد متداخل', parentId: 'reply_lvl1' }),
        }),
        { params: { id: 'post_1' } }
      );
      assert.equal(nestedReply.status, 200);
      assert.equal(savedParentId, 'top_c_1');
      assert.equal(savedActionUrl, '/community?post=post_1');

      const editedPost = await communityPostPatch(
        new NextRequest('http://localhost:3000/api/community/post_1', {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${stuToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: 'النص المحدث بعد التعديل' }),
        }),
        { params: { id: 'post_1' } }
      );
      assert.equal(editedPost.status, 200);
      const editedBody = await editedPost.json();
      assert.equal(editedBody.content, 'النص المحدث بعد التعديل');
      assert.equal(editedBody.contentAr, null);
      assert.equal(editedBody.isEdited, true);
      assert.equal(editedBody.likedByMe, true);
      assert.equal(editedBody.likesCount, 1);
      assert.equal(editedBody.comments[0].replies.length, 1);
      assert.equal(editedBody.comments[0].replies[0].isNestedComment, true);
    } finally {
      (prisma.user as unknown as { findUnique: unknown }).findUnique = origUserFind;
      (prisma.post as unknown as { findUnique: unknown }).findUnique = origPostFind;
      (prisma.post as unknown as { update: unknown }).update = origPostUpdate;
      (prisma.postComment as unknown as { count: unknown }).count = origCommentCount;
      (prisma.postComment as unknown as { findUnique: unknown }).findUnique = origCommentFind;
      (prisma.postComment as unknown as { create: unknown }).create = origCommentCreate;
      (prisma.notification as unknown as { create: unknown }).create = origNotifCreate;
    }
  });
});

describe('Round 2 Verification: BIS112 vs BIS223 Disambiguation & AI Grounding', () => {
  it('resolves BIS112 and BIS223 deterministically across Arabic names and academic years', async () => {
    const bis112 = COURSES.find((c) => c.code === 'BIS112');
    const bis223 = COURSES.find((c) => c.code === 'BIS223');
    assert.ok(bis112 && bis223);
    assert.notEqual(bis112.nameAr, bis223.nameAr, 'Catalog primary Arabic names must be distinct');

    assert.equal(findCatalogCourseCode('لغة أجنبية 1', 'BIS'), 'BIS112');
    assert.equal(findCatalogCourseCode('لغة أجنبية 1', 'BIS', 1), 'BIS112');
    assert.equal(findCatalogCourseCode('لغة أجنبية 2', 'BIS'), 'BIS223');
    assert.equal(findCatalogCourseCode('لغة أجنبية 2', 'BIS', 2), 'BIS223');
    assert.equal(findCatalogCourseCode('لغة أجنبية 2', 'BIS', 1), 'BIS112');

    // Also verify DB lookup honors offering academicYear when matching BIS112 vs BIS223
    const origCourseFindMany = prisma.academicCourse.findMany;
    const origCourseUpdate = prisma.academicCourse.update;
    (prisma.academicCourse as unknown as { findMany: unknown }).findMany = async () => [
      {
        id: 'crs_fl1',
        code: null,
        nameAr: 'لغة أجنبية 2',
        nameEn: 'Foreign Language 1',
        department: 'BIS',
        facultyId: 'fac_bis',
        offerings: [
          { id: 'off_y1', academicYear: 1, term: 1, groupName: 'عام', isOfficial: true },
        ],
      },
      {
        id: 'crs_fl2',
        code: null,
        nameAr: 'لغة أجنبية 2',
        nameEn: 'Foreign Language 2',
        department: 'BIS',
        facultyId: 'fac_bis',
        offerings: [
          { id: 'off_y2', academicYear: 2, term: 2, groupName: 'عام', isOfficial: true },
        ],
      },
    ];
    (prisma.academicCourse as unknown as { update: unknown }).update = async () => ({});

    try {
      const y1 = await resolveCourseOfferingFromInput({ courseCode: 'BIS112' });
      assert.equal(y1.ok, true);
      if (y1.ok) {
        assert.equal(y1.offering?.id, 'off_y1');
        assert.equal(y1.offering?.course.code, 'BIS112');
      }

      const y2 = await resolveCourseOfferingFromInput({ courseCode: 'BIS223' });
      assert.equal(y2.ok, true);
      if (y2.ok) {
        assert.equal(y2.offering?.id, 'off_y2');
        assert.equal(y2.offering?.course.code, 'BIS223');
      }
    } finally {
      (prisma.academicCourse as unknown as { findMany: unknown }).findMany = origCourseFindMany;
      (prisma.academicCourse as unknown as { update: unknown }).update = origCourseUpdate;
    }
  });

  it('keeps AI team & project matching grounded without hardcoded IoT/Cloud Architect boilerplate', async () => {
    const env = process.env as Record<string, string | undefined>;
    const prevNodeEnv = env.NODE_ENV;
    env.NODE_ENV = 'test';
    try {
      const teamResult = await matchStudentToTeams(
        {
          name: 'نورهان خالد',
          college: 'Business Information Systems',
          specialty: 'Business Analysis',
          skills: ['Excel', 'Power BI'],
        },
        [
          {
            id: 'tm_fin',
            name: 'فريق التحليل المالي',
            projectTitle: 'دراسة جدوى خط إنتاج',
            domain: 'Business & Finance',
            goal: 'إعداد نموذج مالي ولوحة متابعة باستخدام Power BI و Excel',
            slots: 2,
            maxSlots: 4,
            existingMembers: [{ name: 'سارة', role: 'محاسب مالي', domain: 'Accounting' }],
          },
        ]
      );

      assert.equal(teamResult.source, 'GROUNDED_MATCH');
      assert.equal(teamResult.topRecommendation?.teamId, 'tm_fin');
      assert.deepEqual(teamResult.topRecommendation?.skillsMatched, ['Excel', 'Power BI']);
      const serializedTeam = JSON.stringify(teamResult);
      assert.ok(!serializedTeam.includes('Industrial IoT'));
      assert.ok(!serializedTeam.includes('Cloud Architect'));

      const projectResult = await matchStudentToProjects(
        {
          name: 'نورهان خالد',
          skills: ['Power BI'],
          enrolledCourses: ['تحليلات الأعمال'],
        },
        [
          {
            id: 'proj_bi',
            title: 'لوحة تحكم تحليلات المبيعات',
            description: 'تحليل بيانات المبيعات عبر Power BI',
            domain: 'Business Analytics',
            type: 'TEAM',
            courseName: 'تحليلات الأعمال',
            isGeneral: false,
            tasks: ['تنظيف البيانات', 'بناء تقارير Power BI'],
          },
        ]
      );
      assert.equal(projectResult.source, 'GROUNDED_MATCH');
      assert.equal(projectResult.recommendations.length, 1);
      assert.equal(projectResult.recommendations[0].projectId, 'proj_bi');

      await assert.rejects(
        () =>
          generateProjectPlan({
            teamName: 'فريق الجودة',
            projectTitle: 'دراسة جدوى',
            domain: 'Business Administration',
            goal: 'تقييم الجدوى الاقتصادية',
            teamMembers: [{ name: 'نورهان', role: 'محللة أعمال', domain: 'BIS' }],
          }),
        AiUnavailableError
      );
    } finally {
      if (prevNodeEnv === undefined) {
        delete env.NODE_ENV;
      } else {
        env.NODE_ENV = prevNodeEnv;
      }
    }
  });
});
