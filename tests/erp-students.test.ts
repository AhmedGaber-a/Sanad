// tests/erp-students.test.ts
process.env.ERP_JWT_SECRET =
  process.env.ERP_JWT_SECRET || 'erp-students-test-jwt-secret-at-least-32-chars';
process.env.ERP_HMAC_SECRET =
  process.env.ERP_HMAC_SECRET || 'erp-students-test-hmac-secret-at-least-32-chars';

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { NextRequest } from 'next/server';

import prisma from '@/lib/prisma';
import { computeErpSignature, resetSeenNoncesForTesting } from '@/lib/services/erpAuth';
import { GET as studentsGet } from '@/app/api/erp/students/route';

function makeStaffJwt(staffId = 'staff-1', role = 'STAFF', typ = 'erp'): string {
  return jwt.sign({ staffId, role, typ }, process.env.ERP_JWT_SECRET!, {
    expiresIn: '1h',
  });
}

describe('GET /api/erp/students', () => {
  it('rejects unauthenticated requests and static x-erp-key with 401', async () => {
    const resNoAuth = await studentsGet(
      new NextRequest('http://localhost:3000/api/erp/students')
    );
    assert.equal(resNoAuth.status, 401);

    const resStaticKey = await studentsGet(
      new NextRequest('http://localhost:3000/api/erp/students', {
        headers: { 'x-erp-key': process.env.ERP_HMAC_SECRET! },
      })
    );
    assert.equal(resStaticKey.status, 401);
  });

  it('returns paginated student items with default page=1, limit=20 and search filter for active staff JWT', async () => {
    const token = makeStaffJwt('staff-active');
    const originalStaffFindUnique = prisma.erpStaff.findUnique;
    const originalUserFindMany = prisma.user.findMany;
    const originalUserCount = prisma.user.count;

    let capturedFindManyArgs: { skip?: number; take?: number; where?: unknown } = {};
    let capturedCountArgs: { where?: unknown } = {};

    (prisma.erpStaff as unknown as { findUnique: unknown }).findUnique = async () => ({
      id: 'staff-active',
      email: 'staff@sanad.edu.eg',
      role: 'STAFF',
      active: true,
    });

    const sampleStudents = [
      {
        id: 'stu-1',
        fullName: 'Ahmed Gaber',
        email: '620230001@fa-hists.edu.eg',
        college: 'BIS',
        academicYear: 4,
      },
    ];

    (prisma.user as unknown as { findMany: unknown }).findMany = async (
      args: Record<string, unknown>
    ) => {
      capturedFindManyArgs = args;
      return sampleStudents;
    };

    (prisma.user as unknown as { count: unknown }).count = async (
      args: Record<string, unknown>
    ) => {
      capturedCountArgs = args;
      return 42;
    };

    try {
      const resDefault = await studentsGet(
        new NextRequest('http://localhost:3000/api/erp/students', {
          headers: { authorization: `Bearer ${token}` },
        })
      );
      assert.equal(resDefault.status, 200);
      assert.equal(resDefault.headers.get('Cache-Control'), 'private, no-store');
      const bodyDefault = await resDefault.json();
      assert.deepEqual(bodyDefault, {
        items: sampleStudents,
        total: 42,
        page: 1,
        limit: 20,
      });
      assert.equal(capturedFindManyArgs.skip, 0);
      assert.equal(capturedFindManyArgs.take, 20);
      assert.deepEqual(capturedCountArgs.where, { userRole: 'STUDENT' });

      // Search, page=2, limit=250 (capped at 100)
      const resSearch = await studentsGet(
        new NextRequest('http://localhost:3000/api/erp/students?search=Ahmed&page=2&limit=250', {
          headers: { authorization: `Bearer ${token}` },
        })
      );
      assert.equal(resSearch.status, 200);
      const bodySearch = await resSearch.json();
      assert.equal(bodySearch.page, 2);
      assert.equal(bodySearch.limit, 100);
      assert.equal(capturedFindManyArgs.skip, 100);
      assert.equal(capturedFindManyArgs.take, 100);
      assert.deepEqual(capturedFindManyArgs.where, {
        userRole: 'STUDENT',
        OR: [
          { fullName: { contains: 'Ahmed', mode: 'insensitive' } },
          { name: { contains: 'Ahmed', mode: 'insensitive' } },
          { email: { contains: 'Ahmed', mode: 'insensitive' } },
          { college: { contains: 'Ahmed', mode: 'insensitive' } },
        ],
      });
    } finally {
      (prisma.erpStaff as unknown as { findUnique: unknown }).findUnique = originalStaffFindUnique;
      (prisma.user as unknown as { findMany: unknown }).findMany = originalUserFindMany;
      (prisma.user as unknown as { count: unknown }).count = originalUserCount;
    }
  });

  it('rejects invalid page and limit query params with 400 and supports HMAC auth', async () => {
    resetSeenNoncesForTesting();
    const originalUserFindMany = prisma.user.findMany;
    const originalUserCount = prisma.user.count;
    (prisma.user as unknown as { findMany: unknown }).findMany = async () => [];
    (prisma.user as unknown as { count: unknown }).count = async () => 0;

    try {
      const pathname = '/api/erp/students';
      const ts1 = Date.now().toString();
      const nonce1 = 'nonce-students-bad-page';
      const sig1 = computeErpSignature(
        process.env.ERP_HMAC_SECRET!,
        'GET',
        pathname,
        ts1,
        nonce1,
        '',
        ''
      );
      const resBadPage = await studentsGet(
        new NextRequest(`http://localhost:3000${pathname}?page=0`, {
          headers: {
            'x-erp-signature': sig1,
            'x-erp-timestamp': ts1,
            'x-erp-nonce': nonce1,
          },
        })
      );
      assert.equal(resBadPage.status, 400);

      const ts2 = Date.now().toString();
      const nonce2 = 'nonce-students-hmac-ok';
      const sig2 = computeErpSignature(
        process.env.ERP_HMAC_SECRET!,
        'GET',
        pathname,
        ts2,
        nonce2,
        '',
        ''
      );
      const resOk = await studentsGet(
        new NextRequest(`http://localhost:3000${pathname}?search=&page=1&limit=20`, {
          headers: {
            'x-erp-signature': sig2,
            'x-erp-timestamp': ts2,
            'x-erp-nonce': nonce2,
          },
        })
      );
      assert.equal(resOk.status, 200);
      assert.deepEqual(await resOk.json(), { items: [], total: 0, page: 1, limit: 20 });
    } finally {
      (prisma.user as unknown as { findMany: unknown }).findMany = originalUserFindMany;
      (prisma.user as unknown as { count: unknown }).count = originalUserCount;
    }
  });
});
