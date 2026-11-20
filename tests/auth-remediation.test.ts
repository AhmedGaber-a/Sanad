// tests/auth-remediation.test.ts
import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { NextRequest } from 'next/server';

// Ensure JWT_SECRET is set for tests
const TEST_JWT_SECRET = 'test-secret-key-for-auth-remediation-spec-1234567890';
process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.ERP_API_KEY = 'a-very-secure-erp-api-key-that-is-at-least-32-chars-long';
process.env.RESEND_API_KEY = 'mock-resend-key-for-tests';

// Mock fetch for Resend mailer during tests
const originalFetch = global.fetch;
global.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  if (url.includes('api.resend.com')) {
    return new Response(JSON.stringify({ id: 'mock-mail-id' }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  return originalFetch(input, init);
};

import {
  roleForUniversityEmail,
  isUniversityEmail,
  isLoginAllowed,
  UNIVERSITY_EMAIL_DOMAIN,
} from '@/lib/services/studentEmail';
import {
  signToken,
  verifyToken,
  getAuthUser,
  getAuthUserId,
  TokenPayload,
} from '@/lib/services/authService';
import { requireInstructor } from '@/lib/services/instructorAuth';
import prisma from '@/lib/prisma';
import { PATCH as profilePatch } from '@/app/api/profile/route';
import { PATCH as erpStudentPatch } from '@/app/api/erp/students/[id]/route';
import { POST as registerPost } from '@/app/api/auth/register/route';
import { computeErpSignature, resetSeenNoncesForTesting } from '@/lib/services/erpAuth';

describe('PHASE 1 AUTH & ROLE REMEDIATION TEST SUITE', () => {

  describe('Finding 1: Instructor Role Escalation Immunity', () => {
    it('Alphabetic university emails cannot automatically become instructors', () => {
      const alphabeticEmails = [
        'ahmed.gaber@fa-hists.edu.eg',
        'doctor.hassan@fa-hists.edu.eg',
        'prof.john@fa-hists.edu.eg',
        'dean.faculty@fa-hists.edu.eg',
        'attacker.admin@fa-hists.edu.eg',
      ];
      for (const email of alphabeticEmails) {
        const assignedRole = roleForUniversityEmail(email);
        assert.equal(
          assignedRole,
          'STUDENT',
          `Alphabetic email ${email} must receive STUDENT role, but received ${assignedRole}`
        );
      }
    });

    it('Numeric university emails cannot automatically become instructors without authorization either', () => {
      const numericEmails = [
        '20240101@fa-hists.edu.eg',
        '20239999@fa-hists.edu.eg',
        '10002000@fa-hists.edu.eg',
      ];
      for (const email of numericEmails) {
        const assignedRole = roleForUniversityEmail(email);
        assert.equal(
          assignedRole,
          'STUDENT',
          `Numeric email ${email} must receive STUDENT role, but received ${assignedRole}`
        );
      }
    });

    it('Preserves university domain restriction', () => {
      assert.equal(isUniversityEmail('student@fa-hists.edu.eg'), true);
      assert.equal(isUniversityEmail('20240101@fa-hists.edu.eg'), true);
      assert.equal(isUniversityEmail('attacker@gmail.com'), false);
      assert.equal(isUniversityEmail('hacker@other-edu.eg'), false);
      assert.equal(isUniversityEmail('not-an-email'), false);
    });
  });

  describe('Finding 2: JWT Role Claim Typing, Signing & Strict Verification', () => {
    it('signToken sets typed userRole: STUDENT and mirrors into role', () => {
      const token = signToken({
        userId: 'student-123',
        email: 'student@fa-hists.edu.eg',
        userRole: 'STUDENT',
        tv: 0,
      });

      const decoded = jwt.verify(token, TEST_JWT_SECRET) as Record<string, unknown>;
      assert.equal(decoded.userId, 'student-123');
      assert.equal(decoded.email, 'student@fa-hists.edu.eg');
      assert.equal(decoded.userRole, 'STUDENT');
      assert.equal(decoded.role, 'STUDENT');
      assert.equal(decoded.tv, 0);
    });

    it('signToken sets typed userRole: INSTRUCTOR and mirrors into role', () => {
      const token = signToken({
        userId: 'doctor-456',
        email: 'doctor@fa-hists.edu.eg',
        userRole: 'INSTRUCTOR',
        tv: 2,
      });

      const decoded = jwt.verify(token, TEST_JWT_SECRET) as Record<string, unknown>;
      assert.equal(decoded.userId, 'doctor-456');
      assert.equal(decoded.email, 'doctor@fa-hists.edu.eg');
      assert.equal(decoded.userRole, 'INSTRUCTOR');
      assert.equal(decoded.role, 'INSTRUCTOR');
      assert.equal(decoded.tv, 2);
    });

    it('signToken rejects signing with invalid or unsupported role claims', () => {
      assert.throws(
        () => {
          signToken({
            userId: 'user-789',
            email: 'user@fa-hists.edu.eg',
            userRole: 'ADMIN' as any,
          });
        },
        /Cannot sign token with invalid or unsupported role: ADMIN/
      );

      assert.throws(
        () => {
          signToken({
            userId: 'user-789',
            email: 'user@fa-hists.edu.eg',
            userRole: 'Cloud Architect' as any, // Old display role bug
          });
        },
        /Cannot sign token with invalid or unsupported role: Cloud Architect/
      );

      assert.throws(
        () => {
          signToken({
            userId: 'user-789',
            email: 'user@fa-hists.edu.eg',
            userRole: 'STUDENT',
            role: 'INSTRUCTOR', // Conflicting roles
          });
        },
        /Cannot sign token with conflicting roles/
      );

      assert.throws(
        () => {
          signToken({
            userId: '',
            email: 'user@fa-hists.edu.eg',
            userRole: 'STUDENT',
          });
        },
        /Cannot sign token without a valid userId/
      );

      assert.throws(
        () => {
          signToken({
            userId: 'user-789',
            email: '',
            userRole: 'STUDENT',
          });
        },
        /Cannot sign token without a valid email/
      );
    });

    it('verifyToken accepts valid STUDENT token', () => {
      const token = signToken({
        userId: 'student-123',
        email: 'student@fa-hists.edu.eg',
        userRole: 'STUDENT',
        tv: 0,
      });

      const verified = verifyToken(token);
      assert.notEqual(verified, null);
      assert.equal(verified?.userRole, 'STUDENT');
      assert.equal(verified?.role, 'STUDENT');
      assert.equal(verified?.userId, 'student-123');
    });

    it('verifyToken accepts valid INSTRUCTOR token', () => {
      const token = signToken({
        userId: 'doctor-456',
        email: 'doctor@fa-hists.edu.eg',
        userRole: 'INSTRUCTOR',
        tv: 1,
      });

      const verified = verifyToken(token);
      assert.notEqual(verified, null);
      assert.equal(verified?.userRole, 'INSTRUCTOR');
      assert.equal(verified?.role, 'INSTRUCTOR');
      assert.equal(verified?.userId, 'doctor-456');
    });

    it('Invalid JWT role claims are rejected (ADMIN, SUPERUSER, display titles)', () => {
      // Craft a token manually with unsupported roles
      const adminToken = jwt.sign(
        { userId: 'u1', email: 'u1@fa-hists.edu.eg', userRole: 'ADMIN', role: 'ADMIN' },
        TEST_JWT_SECRET
      );
      assert.equal(verifyToken(adminToken), null, 'Tokens with userRole ADMIN must be rejected');

      const titleToken = jwt.sign(
        { userId: 'u2', email: 'u2@fa-hists.edu.eg', role: 'Cloud Architect & Software Engineer' },
        TEST_JWT_SECRET
      );
      assert.equal(verifyToken(titleToken), null, 'Tokens with job display title must be rejected');

      const superToken = jwt.sign(
        { userId: 'u3', email: 'u3@fa-hists.edu.eg', userRole: 'SUPERUSER' },
        TEST_JWT_SECRET
      );
      assert.equal(verifyToken(superToken), null, 'Tokens with SUPERUSER must be rejected');

      const emptyRoleToken = jwt.sign(
        { userId: 'u4', email: 'u4@fa-hists.edu.eg' },
        TEST_JWT_SECRET
      );
      assert.equal(verifyToken(emptyRoleToken), null, 'Tokens with missing role must be rejected');

      // Asymmetric role bypass tests: tampered userRole alongside valid role
      const tamperedUserRoleToken = jwt.sign(
        { userId: 'u-tampered-1', email: 'u@fa-hists.edu.eg', userRole: 'admin', role: 'STUDENT' },
        TEST_JWT_SECRET
      );
      assert.equal(
        verifyToken(tamperedUserRoleToken),
        null,
        'Tokens with invalid userRole (admin) alongside valid role must be rejected'
      );

      // Asymmetric role bypass tests: valid userRole alongside invalid role
      const tamperedRoleToken = jwt.sign(
        { userId: 'u-tampered-2', email: 'u@fa-hists.edu.eg', userRole: 'STUDENT', role: 'admin' },
        TEST_JWT_SECRET
      );
      assert.equal(
        verifyToken(tamperedRoleToken),
        null,
        'Tokens with valid userRole alongside invalid role must be rejected'
      );

      // Non-string or corrupt role claims
      const corruptRoleToken = jwt.sign(
        { userId: 'u-corrupt', email: 'u@fa-hists.edu.eg', userRole: 123, role: 'STUDENT' },
        TEST_JWT_SECRET
      );
      assert.equal(
        verifyToken(corruptRoleToken),
        null,
        'Tokens with non-string userRole must be rejected'
      );
    });

    it('Conflicting JWT role claims are rejected', () => {
      const conflictingToken1 = jwt.sign(
        { userId: 'u5', email: 'u5@fa-hists.edu.eg', userRole: 'STUDENT', role: 'INSTRUCTOR' },
        TEST_JWT_SECRET
      );
      assert.equal(verifyToken(conflictingToken1), null, 'Tokens with conflicting claims (STUDENT vs INSTRUCTOR) must be rejected');

      const conflictingToken2 = jwt.sign(
        { userId: 'u5b', email: 'u5b@fa-hists.edu.eg', userRole: 'INSTRUCTOR', role: 'STUDENT' },
        TEST_JWT_SECRET
      );
      assert.equal(verifyToken(conflictingToken2), null, 'Tokens with conflicting claims (INSTRUCTOR vs STUDENT) must be rejected');
    });

    it('Tokens with invalid signatures or expired tokens are rejected', () => {
      const forgedToken = jwt.sign(
        { userId: 'u6', email: 'u6@fa-hists.edu.eg', userRole: 'INSTRUCTOR' },
        'wrong-secret-key-12345678901234567890'
      );
      assert.equal(verifyToken(forgedToken), null, 'Forged signature must be rejected');

      const expiredToken = jwt.sign(
        { userId: 'u7', email: 'u7@fa-hists.edu.eg', userRole: 'STUDENT' },
        TEST_JWT_SECRET,
        { expiresIn: '-1s' }
      );
      assert.equal(verifyToken(expiredToken), null, 'Expired token must be rejected');
    });

    it('Safely handles legacy valid sessions with role: Student or role: INSTRUCTOR', () => {
      const legacyStudent = jwt.sign(
        { userId: 'u8', email: 'u8@fa-hists.edu.eg', role: 'Student' },
        TEST_JWT_SECRET
      );
      const verified = verifyToken(legacyStudent);
      assert.notEqual(verified, null);
      assert.equal(verified?.userRole, 'STUDENT');
      assert.equal(verified?.role, 'STUDENT');

      const legacyInstructor = jwt.sign(
        { userId: 'u9', email: 'u9@fa-hists.edu.eg', role: 'INSTRUCTOR' },
        TEST_JWT_SECRET
      );
      const verifiedInst = verifyToken(legacyInstructor);
      assert.notEqual(verifiedInst, null);
      assert.equal(verifiedInst?.userRole, 'INSTRUCTOR');
      assert.equal(verifiedInst?.role, 'INSTRUCTOR');
    });
  });

  describe('Server-Side Identity Data & Active Session Security', () => {
    it('getAuthUser rejects tokens when active role changes or is desynchronized', async () => {
      const studentToken = signToken({
        userId: 'user-desync-1',
        email: 'user1@fa-hists.edu.eg',
        userRole: 'INSTRUCTOR', // Token claims INSTRUCTOR
        tv: 0,
      });

      // Stub prisma.user.findUnique to return a database record with userRole: STUDENT
      const originalFindUnique = prisma.user.findUnique;
      (prisma.user as any).findUnique = async ({ where }: any) => {
        if (where.id === 'user-desync-1') {
          return {
            id: 'user-desync-1',
            email: 'user1@fa-hists.edu.eg',
            userRole: 'STUDENT', // DB authority says STUDENT
            tokenVersion: 0,
          };
        }
        return null;
      };

      try {
        const req = new NextRequest('http://localhost:3000/api/profile', {
          headers: { authorization: `Bearer ${studentToken}` },
        });

        const authUser = await getAuthUser(req);
        assert.equal(
          authUser,
          null,
          'getAuthUser must reject session where token role claim contradicts server database role'
        );
      } finally {
        prisma.user.findUnique = originalFindUnique;
      }
    });

    it('Password reset invalidates previous sessions (tokenVersion bump)', async () => {
      const oldSessionToken = signToken({
        userId: 'user-reset-1',
        email: 'user-reset@fa-hists.edu.eg',
        userRole: 'STUDENT',
        tv: 0, // Old token version
      });

      const originalFindUnique = prisma.user.findUnique;
      // Simulate that user reset password, bumping tokenVersion to 1 in DB
      (prisma.user as any).findUnique = async ({ where }: any) => {
        if (where.id === 'user-reset-1') {
          return {
            id: 'user-reset-1',
            email: 'user-reset@fa-hists.edu.eg',
            userRole: 'STUDENT',
            tokenVersion: 1, // Current DB tokenVersion after password reset
          };
        }
        return null;
      };

      try {
        const req = new NextRequest('http://localhost:3000/api/profile', {
          headers: { authorization: `Bearer ${oldSessionToken}` },
        });

        const authUser = await getAuthUser(req);
        assert.equal(
          authUser,
          null,
          'Previous session token issued before password reset must be revoked'
        );

        // New token issued after reset with tv: 1 succeeds
        const newSessionToken = signToken({
          userId: 'user-reset-1',
          email: 'user-reset@fa-hists.edu.eg',
          userRole: 'STUDENT',
          tv: 1,
        });
        const reqNew = new NextRequest('http://localhost:3000/api/profile', {
          headers: { authorization: `Bearer ${newSessionToken}` },
        });
        const authUserNew = await getAuthUser(reqNew);
        assert.notEqual(authUserNew, null);
        assert.equal(authUserNew?.id, 'user-reset-1');
      } finally {
        prisma.user.findUnique = originalFindUnique;
      }
    });
  });

  describe('Self-Promotion Defense (Students & Instructors)', () => {
    it('Students cannot promote themselves via profile update', async () => {
      const studentToken = signToken({
        userId: 'student-victim-1',
        email: 'student@fa-hists.edu.eg',
        userRole: 'STUDENT',
        tv: 0,
      });

      const originalFindUnique = prisma.user.findUnique;
      (prisma.user as any).findUnique = async ({ where }: any) => {
        if (where.id === 'student-victim-1') {
          return {
            id: 'student-victim-1',
            name: 'Student Name',
            fullName: 'Student Full Name',
            email: 'student@fa-hists.edu.eg',
            userRole: 'STUDENT',
            tokenVersion: 0,
          };
        }
        return null;
      };

      try {
        const req = new NextRequest('http://localhost:3000/api/profile', {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${studentToken}`,
          },
          body: JSON.stringify({
            name: 'Student Name',
            userRole: 'INSTRUCTOR', // Attempted privilege escalation
          }),
        });

        const res = await profilePatch(req);
        assert.equal(res.status, 403, 'Attempt to change userRole must return 403 Forbidden');
        const data = await res.json();
        assert.match(data.error, /لا يمكن تعديل صلاحيات الحساب/);
      } finally {
        prisma.user.findUnique = originalFindUnique;
      }
    });

    it('Instructors cannot promote/change themselves to another role', async () => {
      const instructorToken = signToken({
        userId: 'instructor-1',
        email: 'dr.smith@fa-hists.edu.eg',
        userRole: 'INSTRUCTOR',
        tv: 0,
      });

      const originalFindUnique = prisma.user.findUnique;
      (prisma.user as any).findUnique = async ({ where }: any) => {
        if (where.id === 'instructor-1') {
          return {
            id: 'instructor-1',
            name: 'Dr. Smith',
            fullName: 'Dr. John Smith',
            email: 'dr.smith@fa-hists.edu.eg',
            userRole: 'INSTRUCTOR',
            tokenVersion: 0,
          };
        }
        return null;
      };

      try {
        const req = new NextRequest('http://localhost:3000/api/profile', {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${instructorToken}`,
          },
          body: JSON.stringify({
            userRole: 'STUDENT', // Attempted role change
          }),
        });

        const res = await profilePatch(req);
        assert.equal(res.status, 403, 'Instructor cannot change role via profile');
        const data = await res.json();
        assert.match(data.error, /لا يمكن تعديل صلاحيات الحساب/);
      } finally {
        prisma.user.findUnique = originalFindUnique;
      }
    });

    it('Registration requests attempting to specify userRole: INSTRUCTOR are rejected with 403 Forbidden', async () => {
      const req = new Request('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Attacker',
          email: 'attacker@fa-hists.edu.eg',
          password: 'Password123!',
          userRole: 'INSTRUCTOR', // Attempted privilege escalation via registration
        }),
      });

      const res = await registerPost(req);
      assert.equal(res.status, 403, 'Registration attempting to specify userRole: INSTRUCTOR must be rejected with 403');
      const data = await res.json();
      assert.match(data.error, /لا يمكن تحديد أو تعديل صلاحيات الحساب أثناء التسجيل/);
    });

    it('New registrations with alphabetic university emails strictly create accounts with userRole: STUDENT', async () => {
      const originalFindUnique = prisma.user.findUnique;
      const originalCreate = prisma.user.create;
      const originalVerificationToken = prisma.verificationToken.create;

      let createdUserData: any = null;

      (prisma.user as any).findUnique = async () => null; // Email not yet registered
      (prisma.user as any).create = async ({ data }: any) => {
        createdUserData = data;
        return {
          id: 'new-user-1',
          name: data.name,
          email: data.email,
          userRole: data.userRole,
        };
      };
      (prisma.verificationToken as any).create = async () => ({ id: 'token-1' });

      try {
        const req = new Request('http://localhost:3000/api/auth/register', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name: 'Doctor Ahmed',
            fullName: 'Dr. Ahmed Gaber',
            email: 'ahmed.gaber@fa-hists.edu.eg', // Alphabetic username
            password: 'StrongPassword123!',
          }),
        });

        const res = await registerPost(req);
        assert.equal(res.status, 201);
        assert.notEqual(createdUserData, null);
        assert.equal(
          createdUserData.userRole,
          'STUDENT',
          'New account with alphabetic email must receive userRole: STUDENT'
        );
      } finally {
        prisma.user.findUnique = originalFindUnique;
        prisma.user.create = originalCreate;
        prisma.verificationToken.create = originalVerificationToken;
      }
    });

    it('Re-registration of unverified account attempting userRole: INSTRUCTOR is rejected with 403 Forbidden', async () => {
      const originalFindUnique = prisma.user.findUnique;

      (prisma.user as any).findUnique = async () => ({
        id: 'unverified-user-1',
        email: 'unverified@fa-hists.edu.eg',
        isVerified: false,
      });

      try {
        const req = new Request('http://localhost:3000/api/auth/register', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name: 'Attacker Re-register',
            email: 'unverified@fa-hists.edu.eg',
            password: 'Password123!',
            userRole: 'INSTRUCTOR', // Attempted escalation on unverified account
          }),
        });

        const res = await registerPost(req);
        assert.equal(res.status, 403);
        const data = await res.json();
        assert.match(data.error, /لا يمكن تحديد أو تعديل صلاحيات الحساب أثناء التسجيل/);
      } finally {
        prisma.user.findUnique = originalFindUnique;
      }
    });
  });

  describe('Legitimate Instructor Privileges Retained', () => {
    it('Valid instructors retain legitimate privileges via requireInstructor', async () => {
      const instructorToken = signToken({
        userId: 'instructor-valid',
        email: 'dr.valid@fa-hists.edu.eg',
        userRole: 'INSTRUCTOR',
        tv: 0,
      });

      const originalFindUnique = prisma.user.findUnique;
      (prisma.user as any).findUnique = async ({ where }: any) => {
        if (where.id === 'instructor-valid') {
          return {
            id: 'instructor-valid',
            name: 'Dr. Valid',
            fullName: 'Dr. Valid Instructor',
            email: 'dr.valid@fa-hists.edu.eg',
            userRole: 'INSTRUCTOR',
            tokenVersion: 0,
          };
        }
        return null;
      };

      try {
        const req = new NextRequest('http://localhost:3000/api/instructor/projects', {
          headers: { authorization: `Bearer ${instructorToken}` },
        });

        const guard = await requireInstructor(req);
        assert.equal(guard.error, undefined, 'Legitimate instructor must not receive an error');
        assert.notEqual(guard.viewer, undefined);
        assert.equal(guard.viewer?.userRole, 'INSTRUCTOR');
      } finally {
        prisma.user.findUnique = originalFindUnique;
      }
    });

    it('Students attempting to access instructor route receive 403 Forbidden', async () => {
      const studentToken = signToken({
        userId: 'student-valid',
        email: 'student.valid@fa-hists.edu.eg',
        userRole: 'STUDENT',
        tv: 0,
      });

      const originalFindUnique = prisma.user.findUnique;
      (prisma.user as any).findUnique = async ({ where }: any) => {
        if (where.id === 'student-valid') {
          return {
            id: 'student-valid',
            name: 'Valid Student',
            fullName: 'Valid Student',
            email: 'student.valid@fa-hists.edu.eg',
            userRole: 'STUDENT',
            tokenVersion: 0,
          };
        }
        return null;
      };

      try {
        const req = new NextRequest('http://localhost:3000/api/instructor/projects', {
          headers: { authorization: `Bearer ${studentToken}` },
        });

        const guard = await requireInstructor(req);
        assert.notEqual(guard.error, undefined, 'Student must be denied access to instructor route');
        assert.equal(guard.error?.status, 403);
      } finally {
        prisma.user.findUnique = originalFindUnique;
      }
    });
  });

  describe('Administrative Role Promotion Workflow', () => {
    it('Unauthorized calls to ERP role update are rejected with 401', async () => {
      const req = new NextRequest('http://localhost:3000/api/erp/students/target-1', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ userRole: 'INSTRUCTOR' }),
      });

      const res = await erpStudentPatch(req, { params: { id: 'target-1' } });
      assert.equal(res.status, 401);
    });

    it('Static x-erp-key header is permanently rejected with 401 on ERP role update (F-09)', async () => {
      const req = new NextRequest('http://localhost:3000/api/erp/students/target-student-1', {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          'x-erp-key': process.env.ERP_API_KEY!,
        },
        body: JSON.stringify({ userRole: 'INSTRUCTOR' }),
      });

      const res = await erpStudentPatch(req, { params: { id: 'target-student-1' } });
      assert.equal(res.status, 401, 'Static API key mode must be rejected');
    });

    it('Authorized ERP administrator can promote student to instructor via signed HMAC and invalidate previous sessions', async () => {
      resetSeenNoncesForTesting();
      const originalFindUnique = prisma.user.findUnique;
      const originalUpdate = prisma.user.update;
      const originalErpAuditLog = (prisma as any).erpAuditLog;

      let updatedData: any = null;
      let auditLogRecord: any = null;

      (prisma.user as any).findUnique = async ({ where }: any) => {
        if (where.id === 'target-student-1') {
          return {
            id: 'target-student-1',
            email: 'promoted@fa-hists.edu.eg',
            userRole: 'STUDENT',
            tokenVersion: 0,
          };
        }
        return null;
      };

      (prisma.user as any).update = async ({ where, data }: any) => {
        updatedData = data;
        return {
          id: where.id,
          email: 'promoted@fa-hists.edu.eg',
          userRole: data.userRole,
        };
      };

      (prisma as any).erpAuditLog = {
        create: async ({ data }: any) => {
          auditLogRecord = data;
          return { id: 'audit-1', ...data };
        },
      };

      try {
        const pathname = '/api/erp/students/target-student-1';
        const rawBody = JSON.stringify({ userRole: 'INSTRUCTOR' });
        const timestamp = Date.now().toString();
        const nonce = 'nonce-promote-student-001';
        const sig = computeErpSignature(process.env.ERP_API_KEY!, 'PATCH', pathname, timestamp, nonce, '', rawBody);

        const req = new NextRequest(`http://localhost:3000${pathname}`, {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            'x-erp-signature': sig,
            'x-erp-timestamp': timestamp,
            'x-erp-nonce': nonce,
          },
          body: rawBody,
        });

        const res = await erpStudentPatch(req, { params: { id: 'target-student-1' } });
        assert.equal(res.status, 200);
        const data = await res.json();
        assert.equal(data.success, true);
        assert.equal(data.user.userRole, 'INSTRUCTOR');

        // Verify server-side tokenVersion bump to revoke previous sessions
        assert.deepEqual(updatedData.tokenVersion, { increment: 1 });

        // Verify audit log creation for administrative promotion
        assert.notEqual(auditLogRecord, null);
        assert.equal(auditLogRecord.action, 'user.role.update');
        assert.equal(auditLogRecord.target, 'target-student-1');
        assert.deepEqual(auditLogRecord.payload, { from: 'STUDENT', to: 'INSTRUCTOR' });
      } finally {
        prisma.user.findUnique = originalFindUnique;
        prisma.user.update = originalUpdate;
        (prisma as any).erpAuditLog = originalErpAuditLog;
      }
    });

    it('Authorized ERP administrator rejects invalid roles', async () => {
      resetSeenNoncesForTesting();
      const pathname = '/api/erp/students/target-student-1';
      const rawBody = JSON.stringify({ userRole: 'ADMIN' });
      const timestamp = Date.now().toString();
      const nonce = 'nonce-reject-admin-role-002';
      const sig = computeErpSignature(process.env.ERP_API_KEY!, 'PATCH', pathname, timestamp, nonce, '', rawBody);

      const req = new NextRequest(`http://localhost:3000${pathname}`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          'x-erp-signature': sig,
          'x-erp-timestamp': timestamp,
          'x-erp-nonce': nonce,
        },
        body: rawBody, // ADMIN is not allowed on university platform
      });

      const res = await erpStudentPatch(req, { params: { id: 'target-student-1' } });
      assert.equal(res.status, 400);
      const data = await res.json();
      assert.match(data.error, /Invalid userRole/);
    });
  });
});
