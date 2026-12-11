// tests/erp-v2.test.ts
// Unit and offline integration tests for /api/erp/v2/*, CORS middleware, and ERP v2 validators.
process.env.ERP_JWT_SECRET =
  process.env.ERP_JWT_SECRET || 'erp-v2-test-jwt-secret-at-least-32-characters';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'main-test-jwt-secret-at-least-32-characters';

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { NextRequest } from 'next/server';

import prisma from '@/lib/prisma';
import erpDb from '@/lib/erp/db';
import { verifyErpStaffRequest } from '@/lib/services/erpAuth';
import { middleware } from '../src/middleware';
import {
  CASE_STATES,
  canTransitionCase,
  getNextCaseState,
  isCaseState,
} from '@/lib/erp/caseStateMachine';
import {
  isValidModerationDecision,
  isValidScorePercent,
} from '@/lib/erp/validation';
import {
  buildErpCorsHeaders,
  matchAllowedOrigin,
  parseAllowedOrigins,
} from '@/lib/erp/cors';

import { GET as permissionsGet } from '@/app/api/erp/v2/permissions/route';
import {
  GET as companiesGet,
  POST as companiesPost,
} from '@/app/api/erp/v2/companies/route';
import {
  GET as casesGet,
  POST as casesPost,
} from '@/app/api/erp/v2/cases/route';
import { POST as transitionPost } from '@/app/api/erp/v2/cases/[id]/transition/route';
import {
  GET as evaluationsGet,
  POST as evaluationsPost,
} from '@/app/api/erp/v2/evaluations/professional/route';
import {
  GET as moderationGet,
  POST as moderationPost,
} from '@/app/api/erp/v2/moderation/route';
import {
  GET as securityReviewsGet,
  POST as securityReviewsPost,
} from '@/app/api/erp/v2/security-reviews/route';
import { GET as ticketsGet } from '@/app/api/erp/v2/tickets/route';
import { PATCH as ticketPatch } from '@/app/api/erp/v2/tickets/[id]/route';
import { GET as auditGet } from '@/app/api/erp/v2/audit/route';

function makeStaffJwt(staffId: string, role = 'STAFF', typ = 'erp'): string {
  return jwt.sign({ staffId, role, typ }, process.env.ERP_JWT_SECRET!, {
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

async function withErpDbEnv<T>(value: string | undefined, fn: () => Promise<T>): Promise<T> {
  const previous = process.env.ERP_DATABASE_URL;
  if (value === undefined) {
    delete process.env.ERP_DATABASE_URL;
  } else {
    process.env.ERP_DATABASE_URL = value;
  }
  try {
    return await fn();
  } finally {
    if (previous === undefined) {
      delete process.env.ERP_DATABASE_URL;
    } else {
      process.env.ERP_DATABASE_URL = previous;
    }
  }
}

async function withAllowedOrigins<T>(
  value: string | undefined,
  fn: () => Promise<T>
): Promise<T> {
  const previous = process.env.ERP_ALLOWED_ORIGINS;
  if (value === undefined) {
    delete process.env.ERP_ALLOWED_ORIGINS;
  } else {
    process.env.ERP_ALLOWED_ORIGINS = value;
  }
  try {
    return await fn();
  } finally {
    if (previous === undefined) {
      delete process.env.ERP_ALLOWED_ORIGINS;
    } else {
      process.env.ERP_ALLOWED_ORIGINS = previous;
    }
  }
}

describe('ERP v2 Unit Tests', () => {
  describe('Case state machine', () => {
    it('allows sequential transitions through every stage in exact order', () => {
      for (let i = 0; i < CASE_STATES.length - 1; i++) {
        const from = CASE_STATES[i];
        const to = CASE_STATES[i + 1];
        assert.equal(getNextCaseState(from), to);
        assert.equal(canTransitionCase(from, to), true);
      }
      assert.equal(getNextCaseState('PUBLISHED'), null);
    });

    it('rejects skipped steps, backward transitions, self-transitions, and unknown states', () => {
      assert.equal(canTransitionCase('RECEIVED', 'DEMO_CHECKED'), false);
      assert.equal(canTransitionCase('RECEIVED', 'PUBLISHED'), false);
      assert.equal(canTransitionCase('FILES_REVIEWED', 'SENT_TO_COMPANY'), false);
      assert.equal(canTransitionCase('FILES_REVIEWED', 'RECEIVED'), false);
      assert.equal(canTransitionCase('PUBLISHED', 'COMPANY_REVIEWED'), false);
      assert.equal(canTransitionCase('RECEIVED', 'RECEIVED'), false);
      assert.equal(canTransitionCase('PUBLISHED', 'PUBLISHED'), false);
      assert.equal(canTransitionCase('UNKNOWN', 'FILES_REVIEWED'), false);
      assert.equal(isCaseState('BOGUS'), false);
    });
  });

  describe('Score validation (0..100 integer)', () => {
    it('accepts integers from 0 to 100 inclusive', () => {
      assert.equal(isValidScorePercent(0), true);
      assert.equal(isValidScorePercent(1), true);
      assert.equal(isValidScorePercent(85), true);
      assert.equal(isValidScorePercent(100), true);
    });

    it('rejects out-of-range, fractional, NaN, and non-number values', () => {
      assert.equal(isValidScorePercent(-1), false);
      assert.equal(isValidScorePercent(101), false);
      assert.equal(isValidScorePercent(85.5), false);
      assert.equal(isValidScorePercent(Number.NaN), false);
      assert.equal(isValidScorePercent(Number.POSITIVE_INFINITY), false);
      assert.equal(isValidScorePercent('85'), false);
      assert.equal(isValidScorePercent(null), false);
      assert.equal(isValidScorePercent(undefined), false);
    });
  });

  describe('Moderation decision validation', () => {
    it('accepts only CORRECT and WRONG', () => {
      assert.equal(isValidModerationDecision('CORRECT'), true);
      assert.equal(isValidModerationDecision('WRONG'), true);
      assert.equal(isValidModerationDecision('correct'), false);
      assert.equal(isValidModerationDecision('APPROVED'), false);
      assert.equal(isValidModerationDecision('REMOVED'), false);
      assert.equal(isValidModerationDecision(''), false);
      assert.equal(isValidModerationDecision(null), false);
    });
  });

  describe('CORS origin matching and middleware', () => {
    it('parses configured origins and ignores wildcard/null entries', () => {
      assert.deepEqual(
        parseAllowedOrigins('http://localhost:8080, https://erp.sanad.edu.eg/ , *, null'),
        ['http://localhost:8080', 'https://erp.sanad.edu.eg']
      );
      assert.equal(matchAllowedOrigin('https://erp.sanad.edu.eg', 'https://erp.sanad.edu.eg'), 'https://erp.sanad.edu.eg');
      assert.equal(matchAllowedOrigin('https://evil.example.com', 'https://erp.sanad.edu.eg'), null);
      assert.equal(matchAllowedOrigin('*', '*'), null);
      assert.equal(matchAllowedOrigin('https://any.example.com', '*'), null);
      assert.equal(matchAllowedOrigin('null', 'null'), null);

      const disallowedHeaders = buildErpCorsHeaders('https://evil.example.com', 'http://localhost:8080');
      assert.equal(disallowedHeaders.get('Access-Control-Allow-Origin'), null);
      assert.equal(disallowedHeaders.get('Vary'), 'Origin');
    });

    it('handles OPTIONS preflight and /api/erp/* CORS headers without affecting non-ERP routes', async () => {
      await withAllowedOrigins('http://localhost:8080,https://staff.sanad.app', async () => {
        const preflightAllowed = new NextRequest('http://localhost:3000/api/erp/v2/cases', {
          method: 'OPTIONS',
          headers: { origin: 'http://localhost:8080' },
        });
        const resAllowed = await middleware(preflightAllowed);
        assert.equal(resAllowed.status, 204);
        assert.equal(resAllowed.headers.get('Access-Control-Allow-Origin'), 'http://localhost:8080');
        assert.equal(resAllowed.headers.get('Access-Control-Allow-Methods'), 'GET, POST, PATCH, OPTIONS');
        assert.equal(resAllowed.headers.get('Access-Control-Allow-Headers'), 'Authorization, Content-Type');
        assert.equal(resAllowed.headers.get('Vary'), 'Origin');

        const preflightDenied = new NextRequest('http://localhost:3000/api/erp/v2/cases', {
          method: 'OPTIONS',
          headers: { origin: 'https://evil.example.com' },
        });
        const resDenied = await middleware(preflightDenied);
        assert.equal(resDenied.status, 204);
        assert.equal(resDenied.headers.get('Access-Control-Allow-Origin'), null);
        assert.equal(resDenied.headers.get('Vary'), 'Origin');

        const getAllowed = new NextRequest('http://localhost:3000/api/erp/auth/login', {
          method: 'POST',
          headers: { origin: 'https://staff.sanad.app' },
        });
        const resGetAllowed = await middleware(getAllowed);
        assert.equal(resGetAllowed.headers.get('Access-Control-Allow-Origin'), 'https://staff.sanad.app');
        assert.equal(resGetAllowed.headers.get('Vary'), 'Origin');

        const nonErpReq = new NextRequest('http://localhost:3000/api/projects', {
          method: 'GET',
          headers: { origin: 'http://localhost:8080' },
        });
        const resNonErp = await middleware(nonErpReq);
        assert.equal(resNonErp.headers.get('Access-Control-Allow-Origin'), null);
      });
    });
  });
});

describe('ERP v2 Integration Tests (Offline Mocked DBs)', () => {
  const allV2Calls: Array<{
    name: string;
    invoke: (headers: Record<string, string>) => Promise<Response>;
  }> = [
    {
      name: 'GET /api/erp/v2/permissions',
      invoke: (headers) =>
        permissionsGet(new NextRequest('http://localhost:3000/api/erp/v2/permissions', { headers })),
    },
    {
      name: 'GET /api/erp/v2/companies',
      invoke: (headers) =>
        companiesGet(new NextRequest('http://localhost:3000/api/erp/v2/companies', { headers })),
    },
    {
      name: 'POST /api/erp/v2/companies',
      invoke: (headers) =>
        companiesPost(
          new NextRequest('http://localhost:3000/api/erp/v2/companies', {
            method: 'POST',
            headers: { 'content-type': 'application/json', ...headers },
            body: JSON.stringify({ name: 'Acme', contactEmail: 'hr@acme.com' }),
          })
        ),
    },
    {
      name: 'GET /api/erp/v2/cases',
      invoke: (headers) =>
        casesGet(new NextRequest('http://localhost:3000/api/erp/v2/cases', { headers })),
    },
    {
      name: 'POST /api/erp/v2/cases',
      invoke: (headers) =>
        casesPost(
          new NextRequest('http://localhost:3000/api/erp/v2/cases', {
            method: 'POST',
            headers: { 'content-type': 'application/json', ...headers },
            body: JSON.stringify({ companyId: 'comp-1', title: 'Case 1', type: 'SOLO' }),
          })
        ),
    },
    {
      name: 'POST /api/erp/v2/cases/[id]/transition',
      invoke: (headers) =>
        transitionPost(
          new NextRequest('http://localhost:3000/api/erp/v2/cases/case-1/transition', {
            method: 'POST',
            headers: { 'content-type': 'application/json', ...headers },
            body: JSON.stringify({ toState: 'FILES_REVIEWED' }),
          }),
          { params: { id: 'case-1' } }
        ),
    },
    {
      name: 'GET /api/erp/v2/evaluations/professional',
      invoke: (headers) =>
        evaluationsGet(
          new NextRequest('http://localhost:3000/api/erp/v2/evaluations/professional', { headers })
        ),
    },
    {
      name: 'POST /api/erp/v2/evaluations/professional',
      invoke: (headers) =>
        evaluationsPost(
          new NextRequest('http://localhost:3000/api/erp/v2/evaluations/professional', {
            method: 'POST',
            headers: { 'content-type': 'application/json', ...headers },
            body: JSON.stringify({ caseId: 'case-1', studentId: 'stu-1', scorePercent: 90 }),
          })
        ),
    },
    {
      name: 'GET /api/erp/v2/moderation',
      invoke: (headers) =>
        moderationGet(new NextRequest('http://localhost:3000/api/erp/v2/moderation', { headers })),
    },
    {
      name: 'POST /api/erp/v2/moderation',
      invoke: (headers) =>
        moderationPost(
          new NextRequest('http://localhost:3000/api/erp/v2/moderation', {
            method: 'POST',
            headers: { 'content-type': 'application/json', ...headers },
            body: JSON.stringify({ communityItemId: 'post-1', decision: 'CORRECT' }),
          })
        ),
    },
    {
      name: 'GET /api/erp/v2/security-reviews',
      invoke: (headers) =>
        securityReviewsGet(
          new NextRequest('http://localhost:3000/api/erp/v2/security-reviews', { headers })
        ),
    },
    {
      name: 'POST /api/erp/v2/security-reviews',
      invoke: (headers) =>
        securityReviewsPost(
          new NextRequest('http://localhost:3000/api/erp/v2/security-reviews', {
            method: 'POST',
            headers: { 'content-type': 'application/json', ...headers },
            body: JSON.stringify({ submissionId: 'sub-1', result: 'PASSED' }),
          })
        ),
    },
    {
      name: 'GET /api/erp/v2/tickets',
      invoke: (headers) =>
        ticketsGet(new NextRequest('http://localhost:3000/api/erp/v2/tickets', { headers })),
    },
    {
      name: 'PATCH /api/erp/v2/tickets/[id]',
      invoke: (headers) =>
        ticketPatch(
          new NextRequest('http://localhost:3000/api/erp/v2/tickets/t-1', {
            method: 'PATCH',
            headers: { 'content-type': 'application/json', ...headers },
            body: JSON.stringify({ status: 'IN_PROGRESS' }),
          }),
          { params: { id: 't-1' } }
        ),
    },
    {
      name: 'GET /api/erp/v2/audit',
      invoke: (headers) =>
        auditGet(new NextRequest('http://localhost:3000/api/erp/v2/audit', { headers })),
    },
  ];

  it('returns 401 on every /api/erp/v2/* endpoint when token is missing or invalid', async () => {
    await withErpDbEnv('postgresql://mock:mock@localhost:5432/sanad_erp', async () => {
      for (const endpoint of allV2Calls) {
        const resNoAuth = await endpoint.invoke({});
        assert.equal(resNoAuth.status, 401, `${endpoint.name} must return 401 without token`);

        const wrongTypeJwt = makeStaffJwt('staff-1', 'ADMIN', 'student');
        const resWrongType = await endpoint.invoke({
          authorization: `Bearer ${wrongTypeJwt}`,
        });
        assert.equal(resWrongType.status, 401, `${endpoint.name} must return 401 for non-erp token`);
      }
    });
  });

  it('returns 403 for inactive staff on /api/erp/v2/* while keeping legacy verifyErpStaffRequest returning null', async () => {
    const token = makeStaffJwt('staff-inactive');
    await withErpDbEnv('postgresql://mock:mock@localhost:5432/sanad_erp', async () => {
      await withMockedStaff(
        { id: 'staff-inactive', email: 'inactive@sanad.edu.eg', role: 'STAFF', active: false },
        async () => {
          const legacyResult = await verifyErpStaffRequest(
            new NextRequest('http://localhost:3000/api/erp/submissions', {
              headers: { authorization: `Bearer ${token}` },
            })
          );
          assert.equal(legacyResult, null);

          for (const endpoint of allV2Calls) {
            const res = await endpoint.invoke({ authorization: `Bearer ${token}` });
            assert.equal(res.status, 403, `${endpoint.name} must return 403 for inactive staff`);
          }
        }
      );
    });
  });

  it('returns 503 with exact error payload when ERP_DATABASE_URL is missing', async () => {
    const token = makeStaffJwt('staff-active');
    await withErpDbEnv(undefined, async () => {
      await withMockedStaff(
        { id: 'staff-active', email: 'staff@sanad.edu.eg', role: 'STAFF', active: true },
        async () => {
          for (const endpoint of allV2Calls) {
            const res = await endpoint.invoke({ authorization: `Bearer ${token}` });
            assert.equal(res.status, 503, `${endpoint.name} must return 503 when ERP_DATABASE_URL is missing`);
            const body = await res.json();
            assert.deepEqual(body, { error: 'ERP database is not configured' });
          }
        }
      );
    });
  });

  it('enforces route validation, conflict codes, token actor provenance, and AuditLog writes', async () => {
    const token = makeStaffJwt('staff-1');
    const auditRows: Array<Record<string, unknown>> = [];
    const caseEvents: Array<Record<string, unknown>> = [];

    const originalTx = erpDb.$transaction;
    const originalPermFindMany = erpDb.staffPermission.findMany;
    const originalCompanyFindUnique = erpDb.partnerCompany.findUnique;
    const originalCompanyCreate = erpDb.partnerCompany.create;
    const originalCaseFindUnique = erpDb.companyCase.findUnique;
    const originalCaseUpdateMany = erpDb.companyCase.updateMany;
    const originalCaseCreate = erpDb.companyCase.create;
    const originalCaseEventCreate = erpDb.caseEvent.create;
    const originalEvalFindMany = erpDb.professionalEvaluation.findMany;
    const originalEvalFindUnique = erpDb.professionalEvaluation.findUnique;
    const originalEvalCreate = erpDb.professionalEvaluation.create;
    const originalModFindUnique = erpDb.moderationDecision.findUnique;
    const originalModCreate = erpDb.moderationDecision.create;
    const originalSecFindMany = erpDb.securityReview.findMany;
    const originalSecCreate = erpDb.securityReview.create;
    const originalTicketFindUnique = erpDb.contactTicket.findUnique;
    const originalTicketUpdate = erpDb.contactTicket.update;
    const originalAuditFindMany = erpDb.auditLog.findMany;
    const originalAuditCreate = erpDb.auditLog.create;

    let currentCaseState = 'RECEIVED';
    let hasEvaluation = false;
    let hasModeration = false;
    let lastAuditQueryArgs: Record<string, unknown> | null = null;
    let lastPermQueryArgs: Record<string, unknown> | null = null;
    let lastEvalQueryArgs: Record<string, unknown> | null = null;
    let lastSecQueryArgs: Record<string, unknown> | null = null;

    (erpDb as unknown as { $transaction: unknown }).$transaction = async (
      fn: (tx: typeof erpDb) => Promise<unknown>
    ) => fn(erpDb);

    (erpDb.staffPermission as unknown as { findMany: unknown }).findMany = async (
      args: Record<string, unknown>
    ) => {
      lastPermQueryArgs = args;
      return [{ id: 'p1', staffEmail: 'staff@sanad.edu.eg', permission: 'CASE_REVIEW' }];
    };

    (erpDb.partnerCompany as unknown as { findUnique: unknown }).findUnique = async ({
      where,
    }: {
      where: { id: string };
    }) => (where.id === 'comp-1' ? { id: 'comp-1' } : null);

    (erpDb.partnerCompany as unknown as { create: unknown }).create = async ({
      data,
    }: {
      data: Record<string, unknown>;
    }) => ({ id: 'comp-1', ...data });

    (erpDb.companyCase as unknown as { create: unknown }).create = async ({
      data,
    }: {
      data: Record<string, unknown>;
    }) => ({ id: 'case-1', ...data });

    (erpDb.companyCase as unknown as { findUnique: unknown }).findUnique = async ({
      where,
    }: {
      where: { id: string };
    }) =>
      where.id === 'case-1'
        ? { id: 'case-1', companyId: 'comp-1', title: 'Case', type: 'TEAM', state: currentCaseState }
        : null;

    (erpDb.companyCase as unknown as { updateMany: unknown }).updateMany = async ({
      where,
      data,
    }: {
      where: { id: string; state: string };
      data: { state: string };
    }) => {
      if (where.id === 'case-1' && where.state === currentCaseState) {
        currentCaseState = data.state;
        return { count: 1 };
      }
      return { count: 0 };
    };

    (erpDb.caseEvent as unknown as { create: unknown }).create = async ({
      data,
    }: {
      data: Record<string, unknown>;
    }) => {
      const row = { id: `evt-${caseEvents.length + 1}`, ...data };
      caseEvents.push(row);
      return row;
    };

    (erpDb.professionalEvaluation as unknown as { findMany: unknown }).findMany = async (
      args: Record<string, unknown>
    ) => {
      lastEvalQueryArgs = args;
      return [{ id: 'eval-1', caseId: 'case-1', studentId: 'stu-1', scorePercent: 88 }];
    };

    (erpDb.professionalEvaluation as unknown as { findUnique: unknown }).findUnique = async () =>
      hasEvaluation ? { id: 'eval-1' } : null;

    (erpDb.professionalEvaluation as unknown as { create: unknown }).create = async ({
      data,
    }: {
      data: Record<string, unknown>;
    }) => {
      hasEvaluation = true;
      return { id: 'eval-1', ...data };
    };

    (erpDb.moderationDecision as unknown as { findUnique: unknown }).findUnique = async () =>
      hasModeration ? { id: 'mod-1' } : null;

    (erpDb.moderationDecision as unknown as { create: unknown }).create = async ({
      data,
    }: {
      data: Record<string, unknown>;
    }) => {
      hasModeration = true;
      return { id: 'mod-1', ...data };
    };

    (erpDb.securityReview as unknown as { findMany: unknown }).findMany = async (
      args: Record<string, unknown>
    ) => {
      lastSecQueryArgs = args;
      return [{ id: 'sec-1', submissionId: 'sub-1', result: 'ISSUE' }];
    };

    (erpDb.securityReview as unknown as { create: unknown }).create = async ({
      data,
    }: {
      data: Record<string, unknown>;
    }) => ({ id: 'sec-1', ...data });

    (erpDb.contactTicket as unknown as { findUnique: unknown }).findUnique = async ({
      where,
    }: {
      where: { id: string };
    }) => (where.id === 't-1' ? { id: 't-1', studentId: 's-1', subject: 'Help', status: 'OPEN' } : null);

    (erpDb.contactTicket as unknown as { update: unknown }).update = async ({
      data,
    }: {
      data: { status: string };
    }) => ({ id: 't-1', studentId: 's-1', subject: 'Help', status: data.status });

    (erpDb.auditLog as unknown as { create: unknown }).create = async ({
      data,
    }: {
      data: Record<string, unknown>;
    }) => {
      const row = { id: `aud-${auditRows.length + 1}`, ...data };
      auditRows.push(row);
      return row;
    };

    (erpDb.auditLog as unknown as { findMany: unknown }).findMany = async (
      args: Record<string, unknown>
    ) => {
      lastAuditQueryArgs = args;
      return auditRows;
    };

    try {
      await withErpDbEnv('postgresql://mock:mock@localhost:5432/sanad_erp', async () => {
        await withMockedStaff(
          { id: 'staff-1', email: 'trusted.staff@sanad.edu.eg', role: 'STAFF', active: true },
          async () => {
            const authHeader = { authorization: `Bearer ${token}` };

            // Permissions optional ?staffEmail= filter
            const permRes = await permissionsGet(
              new NextRequest(
                'http://localhost:3000/api/erp/v2/permissions?staffEmail=staff@sanad.edu.eg',
                { headers: authHeader }
              )
            );
            assert.equal(permRes.status, 200);
            assert.deepEqual((lastPermQueryArgs as { where: unknown }).where, {
              staffEmail: { equals: 'staff@sanad.edu.eg', mode: 'insensitive' },
            });

            // Companies POST
            const compRes = await companiesPost(
              new NextRequest('http://localhost:3000/api/erp/v2/companies', {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({ name: 'Partner Co', contactEmail: 'Lead@Partner.com' }),
              })
            );
            assert.equal(compRes.status, 201);

            // Cases POST validation (404 missing company, 400 bad type, 201 valid)
            const caseMissingComp = await casesPost(
              new NextRequest('http://localhost:3000/api/erp/v2/cases', {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({ companyId: 'missing', title: 'C', type: 'SOLO' }),
              })
            );
            assert.equal(caseMissingComp.status, 404);

            const caseBadType = await casesPost(
              new NextRequest('http://localhost:3000/api/erp/v2/cases', {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({ companyId: 'comp-1', title: 'C', type: 'GROUP' }),
              })
            );
            assert.equal(caseBadType.status, 400);

            const caseOk = await casesPost(
              new NextRequest('http://localhost:3000/api/erp/v2/cases', {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({ companyId: 'comp-1', title: 'Case 1', type: 'TEAM' }),
              })
            );
            assert.equal(caseOk.status, 201);

            // Transition: reject skip with 409, accept sequential with 200
            const skipRes = await transitionPost(
              new NextRequest('http://localhost:3000/api/erp/v2/cases/case-1/transition', {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({ toState: 'DEMO_CHECKED' }),
              }),
              { params: { id: 'case-1' } }
            );
            assert.equal(skipRes.status, 409);

            const stepRes = await transitionPost(
              new NextRequest('http://localhost:3000/api/erp/v2/cases/case-1/transition', {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({ toState: 'FILES_REVIEWED', note: 'Checked' }),
              }),
              { params: { id: 'case-1' } }
            );
            assert.equal(stepRes.status, 200);
            assert.equal(caseEvents[0].byStaff, 'trusted.staff@sanad.edu.eg');

            // Professional evaluation: 400 missing caseId / bad score, 404 unknown caseId, 201 valid, 409 duplicate
            const evalMissingCase = await evaluationsPost(
              new NextRequest('http://localhost:3000/api/erp/v2/evaluations/professional', {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({ studentId: 'stu-1', scorePercent: 90 }),
              })
            );
            assert.equal(evalMissingCase.status, 400);

            const evalBadScore = await evaluationsPost(
              new NextRequest('http://localhost:3000/api/erp/v2/evaluations/professional', {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({ caseId: 'case-1', studentId: 'stu-1', scorePercent: 101 }),
              })
            );
            assert.equal(evalBadScore.status, 400);

            const evalNotFound = await evaluationsPost(
              new NextRequest('http://localhost:3000/api/erp/v2/evaluations/professional', {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({ caseId: 'missing', studentId: 'stu-1', scorePercent: 85 }),
              })
            );
            assert.equal(evalNotFound.status, 404);

            const evalOk = await evaluationsPost(
              new NextRequest('http://localhost:3000/api/erp/v2/evaluations/professional', {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({ caseId: 'case-1', studentId: 'stu-1', scorePercent: 88 }),
              })
            );
            assert.equal(evalOk.status, 201);

            const evalDup = await evaluationsPost(
              new NextRequest('http://localhost:3000/api/erp/v2/evaluations/professional', {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({ caseId: 'case-1', studentId: 'stu-1', scorePercent: 88 }),
              })
            );
            assert.equal(evalDup.status, 409);

            const evalFiltered = await evaluationsGet(
              new NextRequest(
                'http://localhost:3000/api/erp/v2/evaluations/professional?caseId=case-1',
                { headers: authHeader }
              )
            );
            assert.equal(evalFiltered.status, 200);
            assert.deepEqual((lastEvalQueryArgs as { where: unknown }).where, { caseId: 'case-1' });

            // Moderation: ignores spoofed byStaff in body, rejects duplicate with 409
            const modBad = await moderationPost(
              new NextRequest('http://localhost:3000/api/erp/v2/moderation', {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({ communityItemId: 'post-1', decision: 'MAYBE' }),
              })
            );
            assert.equal(modBad.status, 400);

            const modOk = await moderationPost(
              new NextRequest('http://localhost:3000/api/erp/v2/moderation', {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({
                  communityItemId: 'post-1',
                  decision: 'CORRECT',
                  byStaff: 'spoofed@evil.com',
                }),
              })
            );
            assert.equal(modOk.status, 201);
            const modOkJson = await modOk.json();
            assert.equal(modOkJson.item.byStaff, 'trusted.staff@sanad.edu.eg');

            const modDup = await moderationPost(
              new NextRequest('http://localhost:3000/api/erp/v2/moderation', {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({ communityItemId: 'post-1', decision: 'WRONG' }),
              })
            );
            assert.equal(modDup.status, 409);

            // Security review: 201 and 400 on invalid result
            const secBad = await securityReviewsPost(
              new NextRequest('http://localhost:3000/api/erp/v2/security-reviews', {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({ submissionId: 'sub-1', result: 'BLOCKED' }),
              })
            );
            assert.equal(secBad.status, 400);

            const secOk = await securityReviewsPost(
              new NextRequest('http://localhost:3000/api/erp/v2/security-reviews', {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({ submissionId: 'sub-1', result: 'ISSUE', notes: 'Flagged' }),
              })
            );
            assert.equal(secOk.status, 201);

            const secFiltered = await securityReviewsGet(
              new NextRequest(
                'http://localhost:3000/api/erp/v2/security-reviews?submissionId=sub-1',
                { headers: authHeader }
              )
            );
            assert.equal(secFiltered.status, 200);
            assert.deepEqual((lastSecQueryArgs as { where: unknown }).where, {
              submissionId: 'sub-1',
            });

            // Ticket PATCH
            const ticketBad = await ticketPatch(
              new NextRequest('http://localhost:3000/api/erp/v2/tickets/t-1', {
                method: 'PATCH',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({ status: 'RESOLVED' }),
              }),
              { params: { id: 't-1' } }
            );
            assert.equal(ticketBad.status, 400);

            const ticketMissing = await ticketPatch(
              new NextRequest('http://localhost:3000/api/erp/v2/tickets/missing', {
                method: 'PATCH',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({ status: 'CLOSED' }),
              }),
              { params: { id: 'missing' } }
            );
            assert.equal(ticketMissing.status, 404);

            const ticketOk = await ticketPatch(
              new NextRequest('http://localhost:3000/api/erp/v2/tickets/t-1', {
                method: 'PATCH',
                headers: { 'content-type': 'application/json', ...authHeader },
                body: JSON.stringify({ status: 'CLOSED' }),
              }),
              { params: { id: 't-1' } }
            );
            assert.equal(ticketOk.status, 200);

            // AuditLog: all 7 mutating operations recorded with actor = verified staff email
            assert.equal(auditRows.length, 7);
            for (const row of auditRows) {
              assert.equal(row.actor, 'trusted.staff@sanad.edu.eg');
            }

            // Audit GET caps limit at 200 and rejects invalid limit
            const auditBad = await auditGet(
              new NextRequest('http://localhost:3000/api/erp/v2/audit?limit=0', {
                headers: authHeader,
              })
            );
            assert.equal(auditBad.status, 400);

            const auditCap = await auditGet(
              new NextRequest('http://localhost:3000/api/erp/v2/audit?limit=999', {
                headers: authHeader,
              })
            );
            assert.equal(auditCap.status, 200);
            assert.equal((lastAuditQueryArgs as { take: number }).take, 200);
          }
        );
      });
    } finally {
      (erpDb as unknown as { $transaction: unknown }).$transaction = originalTx;
      (erpDb.staffPermission as unknown as { findMany: unknown }).findMany = originalPermFindMany;
      (erpDb.partnerCompany as unknown as { findUnique: unknown }).findUnique = originalCompanyFindUnique;
      (erpDb.partnerCompany as unknown as { create: unknown }).create = originalCompanyCreate;
      (erpDb.companyCase as unknown as { findUnique: unknown }).findUnique = originalCaseFindUnique;
      (erpDb.companyCase as unknown as { updateMany: unknown }).updateMany = originalCaseUpdateMany;
      (erpDb.companyCase as unknown as { create: unknown }).create = originalCaseCreate;
      (erpDb.caseEvent as unknown as { create: unknown }).create = originalCaseEventCreate;
      (erpDb.professionalEvaluation as unknown as { findMany: unknown }).findMany =
        originalEvalFindMany;
      (erpDb.professionalEvaluation as unknown as { findUnique: unknown }).findUnique =
        originalEvalFindUnique;
      (erpDb.professionalEvaluation as unknown as { create: unknown }).create = originalEvalCreate;
      (erpDb.moderationDecision as unknown as { findUnique: unknown }).findUnique =
        originalModFindUnique;
      (erpDb.moderationDecision as unknown as { create: unknown }).create = originalModCreate;
      (erpDb.securityReview as unknown as { findMany: unknown }).findMany = originalSecFindMany;
      (erpDb.securityReview as unknown as { create: unknown }).create = originalSecCreate;
      (erpDb.contactTicket as unknown as { findUnique: unknown }).findUnique = originalTicketFindUnique;
      (erpDb.contactTicket as unknown as { update: unknown }).update = originalTicketUpdate;
      (erpDb.auditLog as unknown as { findMany: unknown }).findMany = originalAuditFindMany;
      (erpDb.auditLog as unknown as { create: unknown }).create = originalAuditCreate;
    }
  });
});
