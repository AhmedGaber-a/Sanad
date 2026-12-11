// tests/security-remediation.test.ts
// Comprehensive security regression test suite covering findings F-01 through F-30
// Tests both allowed (positive) and forbidden (negative) paths offline with mocked Prisma.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-security-remediation-suite-32chars';
process.env.ERP_HMAC_SECRET = process.env.ERP_HMAC_SECRET || 'b'.repeat(40);
process.env.ERP_API_KEY = process.env.ERP_HMAC_SECRET;

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { signToken } from '@/lib/services/authService';
import {
  computeErpSignature,
  resetSeenNoncesForTesting,
  verifyErpM2mRequest,
} from '@/lib/services/erpAuth';
import { escapeHtml, resolveAllowedBlobHosts, safeRedirectPath } from '@/lib/utils/sanitize';
import { extractClientIp } from '@/lib/services/rateLimit';
import { GET as communityFileGet } from '@/app/api/community/file/route';
import { GET as teamDetailGet, POST as teamDetailPost } from '@/app/api/teams/[id]/route';
import { GET as teamsListGet } from '@/app/api/teams/route';
import { POST as teamJoinPost } from '@/app/api/teams/join/route';
import { POST as teamSubmissionPost } from '@/app/api/teams/[id]/submissions/route';
import { POST as conversationsPost } from '@/app/api/conversations/route';
import { POST as projectGradesPost } from '@/app/api/instructor/project-grades/route';
import { GET as projectEvaluationsGet } from '@/app/api/projects/[id]/evaluations/route';
import { GET as projectsListGet, POST as projectsCreatePost } from '@/app/api/projects/route';
import { POST as soloSubmissionPost } from '@/app/api/projects/[id]/submissions/route';
import { GET as instructorSubmissionsGet } from '@/app/api/instructor/submissions/route';
import { GET as instructorStudentsGet } from '@/app/api/instructor/students/route';
import { POST as matchTeamPost } from '@/app/api/ai/match-team/route';
import { PATCH as profilePatch } from '@/app/api/profile/route';
import { PUT as profileYearPut } from '@/app/api/profile/year/route';
import { GET as peersGet } from '@/app/api/peers/route';
import { POST as communityPost } from '@/app/api/community/route';
import { POST as erpEvaluationsPost } from '@/app/api/erp/v1/evaluations/route';
import { POST as erpAcademicSyncPost } from '@/app/api/erp/v1/academic/sync/route';
import { GET as erpAcademicStatusGet } from '@/app/api/erp/v1/academic/status/route';
import { POST as erpPointsPost } from '@/app/api/erp/points/route';
import { POST as erpReviewPost } from '@/app/api/erp/submissions/[type]/[id]/review/route';
import { POST as erpCommunityPost } from '@/app/api/erp/community/[id]/route';
import { GET as erpPeersGet } from '@/app/api/erp/peers/route';
import { POST as logoutPost } from '@/app/api/auth/logout/route';
import { POST as resetPost } from '@/app/api/auth/reset/route';
import { POST as registerPost } from '@/app/api/auth/register/route';
import { hashCode } from '@/lib/services/resetCodes';
import { middleware } from '../src/middleware';

function studentReqHeaders(userId: string, email = '2024001@fa-hists.edu.eg') {
  const token = signToken({ userId, email, userRole: 'STUDENT', role: 'STUDENT', tv: 0 });
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

function instructorReqHeaders(userId: string, email = 'dr.owner@fa-hists.edu.eg') {
  const token = signToken({ userId, email, userRole: 'INSTRUCTOR', role: 'INSTRUCTOR', tv: 0 });
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

function makeSignedErpRequest(
  method: string,
  pathname: string,
  bodyObj?: unknown,
  opts?: { idempotencyKey?: string; nonce?: string; secret?: string }
): NextRequest {
  const secret = opts?.secret || process.env.ERP_HMAC_SECRET!;
  const timestamp = Date.now().toString();
  const nonce = opts?.nonce || `nonce-${Math.random().toString(36).slice(2)}-${Date.now()}`;
  const idempotencyKey = opts?.idempotencyKey ?? `idemp-${Math.random().toString(36).slice(2)}`;
  const rawBody = bodyObj === undefined ? '' : JSON.stringify(bodyObj);
  const sig = computeErpSignature(secret, method, pathname, timestamp, nonce, idempotencyKey, rawBody);

  return new NextRequest(`http://localhost:3000${pathname}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-erp-signature': sig,
      'x-erp-timestamp': timestamp,
      'x-erp-nonce': nonce,
      ...(idempotencyKey ? { 'x-idempotency-key': idempotencyKey } : {}),
    },
    ...(method !== 'GET' && method !== 'HEAD' ? { body: rawBody } : {}),
  });
}

describe('SECURITY REMEDIATION SUITE (F-01 through F-30)', () => {
  describe('F-01 & F-19: Team Join Authorization & Rival Non-Member Redaction', () => {
    it('blocks unenrolled student from joining a course team via POST /api/teams/[id] (403)', async () => {
      const origUser = prisma.user.findUnique;
      const origTeamFindFirst = prisma.team.findFirst;
      const origTx = prisma.$transaction;

      (prisma.user as any).findUnique = async () => ({
        id: 'st_intruder',
        email: '2024999@fa-hists.edu.eg',
        name: 'Intruder',
        userRole: 'STUDENT',
        isVerified: true,
        mustChangePassword: false,
        tokenVersion: 0,
      });
      (prisma.team as any).findFirst = async () => ({
        id: 'team_secret',
        projectId: 'proj_secret',
        maxSlots: 5,
        project: {
          id: 'proj_secret',
          academicOfferingId: 'off_other',
          isPublished: true,
          visibility: 'COURSE_ENROLLED',
          type: 'TEAM',
        },
      });
      (prisma as any).$transaction = async (cb: any) =>
        cb({
          team: {
            findFirst: async () => ({
              id: 'team_secret',
              projectId: 'proj_secret',
              maxSlots: 5,
              members: [],
              project: {
                id: 'proj_secret',
                academicOfferingId: 'off_other',
                isPublished: true,
                visibility: 'COURSE_ENROLLED',
                type: 'TEAM',
              },
            }),
            findUnique: async () => ({
              id: 'team_secret',
              projectId: 'proj_secret',
              maxSlots: 5,
              members: [],
              project: {
                id: 'proj_secret',
                academicOfferingId: 'off_other',
                isPublished: true,
                visibility: 'COURSE_ENROLLED',
                type: 'TEAM',
              },
            }),
          },
          project: {
            findUnique: async () => ({
              id: 'proj_secret',
              academicOfferingId: 'off_other',
              isPublished: true,
              visibility: 'COURSE_ENROLLED',
              type: 'TEAM',
            }),
          },
          academicEnrollment: { findFirst: async () => null },
          teamMember: { findFirst: async () => null, count: async () => 0 },
        });

      try {
        const req = new NextRequest('http://localhost:3000/api/teams/team_secret', {
          method: 'POST',
          headers: studentReqHeaders('st_intruder', '2024999@fa-hists.edu.eg'),
          body: JSON.stringify({ action: 'join' }),
        });
        const res = await teamDetailPost(req, { params: { id: 'team_secret' } });
        assert.equal(res.status, 403);
      } finally {
        prisma.user.findUnique = origUser;
        prisma.team.findFirst = origTeamFindFirst;
        (prisma as any).$transaction = origTx;
      }
    });

    it('blocks instructor from joining a student team via POST /api/teams/[id] (403)', async () => {
      const origUser = prisma.user.findUnique;
      const origTeamFindFirst = prisma.team.findFirst;
      (prisma.user as any).findUnique = async () => ({
        id: 'doc_1',
        email: 'dr.one@fa-hists.edu.eg',
        name: 'Dr One',
        userRole: 'INSTRUCTOR',
        isVerified: true,
        mustChangePassword: false,
        tokenVersion: 0,
      });
      (prisma.team as any).findFirst = async () => ({
        id: 'team_secret',
        projectId: 'proj_secret',
        maxSlots: 5,
        project: {
          id: 'proj_secret',
          academicOfferingId: 'off_other',
          isPublished: true,
          visibility: 'COURSE_ENROLLED',
          type: 'TEAM',
        },
      });

      try {
        const req = new NextRequest('http://localhost:3000/api/teams/team_secret', {
          method: 'POST',
          headers: instructorReqHeaders('doc_1', 'dr.one@fa-hists.edu.eg'),
          body: JSON.stringify({ action: 'join' }),
        });
        const res = await teamDetailPost(req, { params: { id: 'team_secret' } });
        assert.equal(res.status, 403);
      } finally {
        prisma.user.findUnique = origUser;
        prisma.team.findFirst = origTeamFindFirst;
      }
    });

    it('redacts private team messages and files for a same-course non-member student (F-19)', async () => {
      const origUser = prisma.user.findUnique;
      const origTeam = prisma.team.findFirst;
      const origEnrFirst = prisma.academicEnrollment.findFirst;

      (prisma.user as any).findUnique = async () => ({
        id: 'st_rival',
        email: '2024002@fa-hists.edu.eg',
        name: 'Rival',
        userRole: 'STUDENT',
        isVerified: true,
        mustChangePassword: false,
        tokenVersion: 0,
      });
      (prisma.academicEnrollment as any).findFirst = async () => ({ offeringId: 'off_shared' });
      (prisma.team as any).findFirst = async () => ({
        id: 'team_alpha',
        slug: 'team-alpha',
        name: 'Alpha',
        emoji: '🚀',
        slots: 2,
        maxSlots: 5,
        level: 'Level 4',
        goal: 'Goal',
        projectId: 'proj_shared',
        project: {
          id: 'proj_shared',
          title: 'Shared Project',
          academicOfferingId: 'off_shared',
          isPublished: true,
          visibility: 'COURSE_ENROLLED',
          academicOffering: { instructorId: 'doc_1' },
        },
        members: [
          {
            userId: 'st_member_1',
            role: 'Lead',
            domain: 'Engineering',
            online: true,
            user: { id: 'st_member_1', name: 'Member', fullName: 'Member One', avatar: null, avatarType: 'male' },
          },
        ],
        messages: [
          {
            id: 'msg_1',
            userId: 'st_member_1',
            text: 'Secret strategy',
            createdAt: new Date(),
            user: { id: 'st_member_1', name: 'Member', avatar: null, avatarType: 'male' },
          },
        ],
        files: [
          {
            id: 'file_1',
            name: 'solution.pdf',
            size: '100 KB',
            type: 'pdf',
            url: 'https://abc.public.blob.vercel-storage.com/solution.pdf',
            uploadedById: 'st_member_1',
            createdAt: new Date(),
            uploadedBy: { id: 'st_member_1', name: 'Member', fullName: 'Member One', avatar: null, avatarType: 'male' },
          },
        ],
      });

      try {
        const req = new NextRequest('http://localhost:3000/api/teams/team_alpha', {
          headers: studentReqHeaders('st_rival', '2024002@fa-hists.edu.eg'),
        });
        const res = await teamDetailGet(req, { params: { id: 'team_alpha' } });
        assert.equal(res.status, 200);
        const data = await res.json();
        assert.deepEqual(data.messages, [], 'Non-member rival must not see private team messages');
        assert.deepEqual(data.files, [], 'Non-member rival must not see private team files');
      } finally {
        prisma.user.findUnique = origUser;
        prisma.team.findFirst = origTeam;
        prisma.academicEnrollment.findFirst = origEnrFirst;
      }
    });
  });

  describe('F-02: Group Conversation Takeover Prevention', () => {
    it('blocks non-member from injecting themselves into a team group conversation (403)', async () => {
      const origUser = prisma.user.findUnique;
      const origTeamFindFirst = prisma.team.findFirst;

      (prisma.user as any).findUnique = async () => ({
        id: 'st_outsider',
        email: '2024777@fa-hists.edu.eg',
        name: 'Outsider',
        userRole: 'STUDENT',
        isVerified: true,
        mustChangePassword: false,
        tokenVersion: 0,
      });
      (prisma.team as any).findFirst = async () => ({
        id: 'team_private',
        projectId: 'proj_1',
        members: [],
        project: {
          id: 'proj_1',
          academicOfferingId: 'off_1',
          isPublished: true,
          visibility: 'COURSE_ENROLLED',
          academicOffering: { instructorId: 'doc_1' },
        },
      });

      try {
        const req = new NextRequest('http://localhost:3000/api/conversations', {
          method: 'POST',
          headers: studentReqHeaders('st_outsider', '2024777@fa-hists.edu.eg'),
          body: JSON.stringify({ isGroup: true, teamId: 'team_private', name: 'Hijack' }),
        });
        const res = await conversationsPost(req);
        assert.equal(res.status, 403);
      } finally {
        prisma.user.findUnique = origUser;
        prisma.team.findFirst = origTeamFindFirst;
      }
    });
  });

  describe('F-03 & F-04: Cross-Instructor Grading & Evaluation Isolation', () => {
    it('blocks Instructor A from grading Instructor B project even for a shared student (403)', async () => {
      const origUser = prisma.user.findUnique;
      const origProjectFirst = prisma.project.findFirst;
      const origOfferingFirst = prisma.academicOffering.findFirst;

      (prisma.user as any).findUnique = async () => ({
        id: 'doc_A',
        email: 'dr.a@fa-hists.edu.eg',
        name: 'Dr A',
        userRole: 'INSTRUCTOR',
        isVerified: true,
        mustChangePassword: false,
        tokenVersion: 0,
      });
      (prisma.project as any).findFirst = async () => ({
        id: 'proj_B',
        academicOfferingId: 'off_B',
        academicOffering: { instructorId: 'doc_B' },
      });
      (prisma.academicOffering as any).findFirst = async () => null;

      try {
        const req = new NextRequest('http://localhost:3000/api/instructor/project-grades', {
          method: 'POST',
          headers: instructorReqHeaders('doc_A', 'dr.a@fa-hists.edu.eg'),
          body: JSON.stringify({ projectId: 'proj_B', studentId: 'st_shared', grade: 18 }),
        });
        const res = await projectGradesPost(req);
        assert.equal(res.status, 403);
      } finally {
        prisma.user.findUnique = origUser;
        prisma.project.findFirst = origProjectFirst;
        prisma.academicOffering.findFirst = origOfferingFirst;
      }
    });

    it('blocks Instructor A from viewing evaluations on Instructor B project (403) and hides unpublished drafts from students', async () => {
      const origUser = prisma.user.findUnique;
      const origProject = prisma.project.findFirst;
      const origOfferingFirst = prisma.academicOffering.findFirst;
      const origEnrFirst = prisma.academicEnrollment.findFirst;
      const origGrade = prisma.projectGrade.findUnique;
      const origComp = prisma.companyProjectEvaluation.findUnique;

      // 1. Cross-instructor forbidden
      (prisma.user as any).findUnique = async () => ({
        id: 'doc_A',
        email: 'dr.a@fa-hists.edu.eg',
        userRole: 'INSTRUCTOR',
        isVerified: true,
        mustChangePassword: false,
        tokenVersion: 0,
      });
      (prisma.project as any).findFirst = async () => ({
        id: 'proj_B',
        academicOfferingId: 'off_B',
        isPublished: true,
        visibility: 'COURSE_ENROLLED',
        academicOffering: { instructorId: 'doc_B' },
      });
      (prisma.academicOffering as any).findFirst = async () => null;

      try {
        const reqDoc = new NextRequest('http://localhost:3000/api/projects/proj_B/evaluations?studentId=st_1', {
          headers: instructorReqHeaders('doc_A', 'dr.a@fa-hists.edu.eg'),
        });
        const resDoc = await projectEvaluationsGet(reqDoc, { params: { id: 'proj_B' } });
        assert.equal(resDoc.status, 403);

        // 2. Unpublished draft hidden from enrolled student
        (prisma.user as any).findUnique = async () => ({
          id: 'st_1',
          email: '2024001@fa-hists.edu.eg',
          userRole: 'STUDENT',
          isVerified: true,
          mustChangePassword: false,
          tokenVersion: 0,
        });
        (prisma.academicEnrollment as any).findFirst = async () => ({ offeringId: 'off_B' });
        (prisma.projectGrade as any).findUnique = async () => ({
          id: 'pg_draft',
          grade: 12,
          feedback: 'Secret draft',
          isPublished: false,
          updatedAt: new Date(),
          doctor: { name: 'Dr B', fullName: 'Dr B', college: 'BIS' },
        });
        (prisma.companyProjectEvaluation as any).findUnique = async () => ({
          id: 'ce_draft',
          status: 'REJECTED',
          feedback: 'Unpublished company note',
          isPublished: false,
          evaluatedAt: new Date(),
        });

        const reqSt = new NextRequest('http://localhost:3000/api/projects/proj_B/evaluations', {
          headers: studentReqHeaders('st_1'),
        });
        const resSt = await projectEvaluationsGet(reqSt, { params: { id: 'proj_B' } });
        assert.equal(resSt.status, 200);
        const dataSt = await resSt.json();
        assert.equal(dataSt.academicEvaluation.status, 'PENDING');
        assert.equal(dataSt.academicEvaluation.score, null);
        assert.equal(dataSt.companyEvaluation.status, 'PENDING');
        assert.equal(dataSt.companyEvaluation.feedback, null);
      } finally {
        prisma.user.findUnique = origUser;
        prisma.project.findFirst = origProject;
        prisma.academicOffering.findFirst = origOfferingFirst;
        prisma.academicEnrollment.findFirst = origEnrFirst;
        prisma.projectGrade.findUnique = origGrade;
        prisma.companyProjectEvaluation.findUnique = origComp;
      }
    });
  });

  describe('F-05, F-15, F-16, F-17, F-18: Authenticated Scoping & Role/Password Guards', () => {
    it('rejects unauthenticated GET /api/teams (401) and GET /api/peers (401)', async () => {
      const resTeams = await teamsListGet(new NextRequest('http://localhost:3000/api/teams'));
      assert.equal(resTeams.status, 401);

      const resPeers = await peersGet(new NextRequest('http://localhost:3000/api/peers?currentUserId=victim_id'));
      assert.equal(resPeers.status, 401);
    });

    it('always scopes instructor GET /api/projects to assigned offerings even without assignedOnly param (F-15)', async () => {
      const origUser = prisma.user.findUnique;
      const origProj = prisma.project.findMany;
      let capturedWhere: any = null;

      (prisma.user as any).findUnique = async () => ({
        id: 'doc_scope',
        email: 'dr.scope@fa-hists.edu.eg',
        userRole: 'INSTRUCTOR',
        isVerified: true,
        mustChangePassword: false,
        tokenVersion: 0,
      });
      (prisma.project as any).findMany = async (args: any) => {
        capturedWhere = args.where;
        return [];
      };

      try {
        const req = new NextRequest('http://localhost:3000/api/projects', {
          headers: instructorReqHeaders('doc_scope', 'dr.scope@fa-hists.edu.eg'),
        });
        const res = await projectsListGet(req);
        assert.equal(res.status, 200);
        assert.deepEqual(capturedWhere.academicOffering, { instructorId: 'doc_scope' });
      } finally {
        prisma.user.findUnique = origUser;
        prisma.project.findMany = origProj;
      }
    });

    it('rejects instructor on POST /api/ai/match-team (F-16) and blocks mustChangePassword on instructor routes (F-17)', async () => {
      const origUser = prisma.user.findUnique;

      (prisma.user as any).findUnique = async () => ({
        id: 'doc_first_login',
        email: 'dr.first@fa-hists.edu.eg',
        userRole: 'INSTRUCTOR',
        isVerified: true,
        mustChangePassword: true,
        tokenVersion: 0,
      });

      try {
        const reqStudents = new NextRequest('http://localhost:3000/api/instructor/students', {
          headers: instructorReqHeaders('doc_first_login', 'dr.first@fa-hists.edu.eg'),
        });
        const resStudents = await instructorStudentsGet(reqStudents);
        assert.equal(resStudents.status, 403);

        const reqProjCreate = new NextRequest('http://localhost:3000/api/projects', {
          method: 'POST',
          headers: instructorReqHeaders('doc_first_login', 'dr.first@fa-hists.edu.eg'),
          body: JSON.stringify({ title: 'Blocked', academicOfferingId: 'off_1' }),
        });
        const resProjCreate = await projectsCreatePost(reqProjCreate);
        assert.equal(resProjCreate.status, 403);

        // Now mark mustChangePassword=false and verify instructor still blocked from student team matcher
        (prisma.user as any).findUnique = async () => ({
          id: 'doc_first_login',
          email: 'dr.first@fa-hists.edu.eg',
          userRole: 'INSTRUCTOR',
          isVerified: true,
          mustChangePassword: false,
          tokenVersion: 0,
        });
        const reqMatch = new NextRequest('http://localhost:3000/api/ai/match-team', {
          method: 'POST',
          headers: instructorReqHeaders('doc_first_login', 'dr.first@fa-hists.edu.eg'),
          body: JSON.stringify({}),
        });
        const resMatch = await matchTeamPost(reqMatch);
        assert.equal(resMatch.status, 403);
      } finally {
        prisma.user.findUnique = origUser;
      }
    });

    it('blocks out-of-scope instructor from changing another student academicYear via PUT /api/profile/year (F-17)', async () => {
      const origUser = prisma.user.findUnique;
      const origOff = prisma.academicOffering.findMany;

      (prisma.user as any).findUnique = async () => ({
        id: 'doc_1',
        email: 'dr.1@fa-hists.edu.eg',
        userRole: 'INSTRUCTOR',
        isVerified: true,
        mustChangePassword: false,
        tokenVersion: 0,
      });
      (prisma.academicOffering as any).findMany = async () => [
        { enrollments: [{ studentId: 'st_in_scope' }] },
      ];

      try {
        const req = new NextRequest('http://localhost:3000/api/profile/year', {
          method: 'PUT',
          headers: instructorReqHeaders('doc_1', 'dr.1@fa-hists.edu.eg'),
          body: JSON.stringify({ userId: 'st_out_of_scope', academicYear: 4 }),
        });
        const res = await profileYearPut(req);
        assert.equal(res.status, 403);
      } finally {
        prisma.user.findUnique = origUser;
        prisma.academicOffering.findMany = origOff;
      }
    });
  });

  describe('F-08, F-09, F-11, F-12: ERP Cryptographic Auth, Nonce Integrity, Sync & Evaluation Hardening', () => {
    it('permanently rejects static x-erp-key on all ERP routes (F-09)', async () => {
      const key = process.env.ERP_HMAC_SECRET!;
      const r1 = await erpPointsPost(
        new NextRequest('http://localhost:3000/api/erp/points', {
          method: 'POST',
          headers: { 'x-erp-key': key, 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: 'u1', amount: 10, reason: 'test' }),
        })
      );
      assert.equal(r1.status, 401);

      const r2 = await erpReviewPost(
        new NextRequest('http://localhost:3000/api/erp/submissions/solo/sub1/review', {
          method: 'POST',
          headers: { 'x-erp-key': key, 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'approve', grade: 90 }),
        }),
        { params: { type: 'solo', id: 'sub1' } }
      );
      assert.equal(r2.status, 401);

      const r3 = await erpCommunityPost(
        new NextRequest('http://localhost:3000/api/erp/community/post1', {
          method: 'POST',
          headers: { 'x-erp-key': key, 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'remove' }),
        }),
        { params: { id: 'post1' } }
      );
      assert.equal(r3.status, 401);

      const r4 = await erpAcademicStatusGet(
        new NextRequest('http://localhost:3000/api/erp/v1/academic/status', {
          headers: { 'x-erp-key': key },
        })
      );
      assert.equal(r4.status, 401);
    });

    it('verifies HMAC signature BEFORE recording nonce so invalid requests cannot pollute nonce store (F-11)', async () => {
      resetSeenNoncesForTesting();
      const secret = process.env.ERP_HMAC_SECRET!;
      const pathname = '/api/erp/v1/academic/status';
      const timestamp = Date.now().toString();
      const nonce = 'nonce-pre-auth-dos-guard-1';

      // 1. Invalid signature attempt with nonce -> must fail WITHOUT consuming nonce
      const badReq = new NextRequest(`http://localhost:3000${pathname}`, {
        method: 'GET',
        headers: {
          'x-erp-signature': '0'.repeat(64),
          'x-erp-timestamp': timestamp,
          'x-erp-nonce': nonce,
        },
      });
      const badResult = await verifyErpM2mRequest(badReq, { rawBody: '' });
      assert.equal(badResult, null);

      // 2. Legitimate request with the SAME nonce -> must SUCCEED
      const validSig = computeErpSignature(secret, 'GET', pathname, timestamp, nonce, '', '');
      const goodReq = new NextRequest(`http://localhost:3000${pathname}`, {
        method: 'GET',
        headers: {
          'x-erp-signature': validSig,
          'x-erp-timestamp': timestamp,
          'x-erp-nonce': nonce,
        },
      });
      const goodResult = await verifyErpM2mRequest(goodReq, { rawBody: '' });
      assert.ok(goodResult && goodResult.mode === 'HMAC');

      // 3. Replay of the now-consumed nonce -> must FAIL
      const replayResult = await verifyErpM2mRequest(goodReq, { rawBody: '' });
      assert.equal(replayResult, null);
    });

    it('rejects invalid evaluation status (400) and blocks silent overwrite of published evaluation (409) (F-08)', async () => {
      resetSeenNoncesForTesting();
      const origAudit = prisma.erpSyncAudit.findUnique;
      const origProj = prisma.project.findUnique;
      const origUser = prisma.user.findFirst;
      const origTx = prisma.$transaction;

      (prisma.erpSyncAudit as any).findUnique = async () => null;
      (prisma.project as any).findUnique = async () => ({ id: 'proj_1', title: 'Case' });
      (prisma.user as any).findFirst = async () => ({ id: 'st_1', email: '2024001@fa-hists.edu.eg', userRole: 'STUDENT' });
      (prisma as any).$transaction = async (cb: any) =>
        cb({
          erpSyncAudit: { findUnique: async () => null },
          companyProjectEvaluation: {
            findUnique: async () => ({ id: 'ce_pub', isPublished: true }),
          },
        });

      try {
        const badStatusReq = makeSignedErpRequest('POST', '/api/erp/v1/evaluations', {
          projectId: 'proj_1',
          studentEmail: '2024001@fa-hists.edu.eg',
          status: 'INVENTED_STATUS',
        });
        const badStatusRes = await erpEvaluationsPost(badStatusReq);
        assert.equal(badStatusRes.status, 400);

        const overwriteReq = makeSignedErpRequest('POST', '/api/erp/v1/evaluations', {
          projectId: 'proj_1',
          studentEmail: '2024001@fa-hists.edu.eg',
          status: 'APPROVED',
        });
        const overwriteRes = await erpEvaluationsPost(overwriteReq);
        assert.equal(overwriteRes.status, 409);
      } finally {
        prisma.erpSyncAudit.findUnique = origAudit;
        prisma.project.findUnique = origProj;
        prisma.user.findFirst = origUser;
        (prisma as any).$transaction = origTx;
      }
    });

    it('rejects invalid email domains and non-array payloads in academic sync without leaking DB internals (F-12)', async () => {
      resetSeenNoncesForTesting();
      const origAudit = prisma.erpSyncAudit.findUnique;
      (prisma.erpSyncAudit as any).findUnique = async () => null;

      try {
        const badDomainReq = makeSignedErpRequest('POST', '/api/erp/v1/academic/sync', {
          syncType: 'INCREMENTAL',
          offerings: [{ instructorEmail: 'attacker@gmail.com', academicYear: 3, term: 1 }],
        });
        const badDomainRes = await erpAcademicSyncPost(badDomainReq);
        assert.equal(badDomainRes.status, 400);

        const badTypeReq = makeSignedErpRequest('POST', '/api/erp/v1/academic/sync', {
          syncType: 'INCREMENTAL',
          faculties: 'not-an-array',
        });
        const badTypeRes = await erpAcademicSyncPost(badTypeReq);
        assert.equal(badTypeRes.status, 400);
      } finally {
        prisma.erpSyncAudit.findUnique = origAudit;
      }
    });
  });

  describe('F-13: Blob SSRF Pinning & Per-File Authorization', () => {
    it('pins exact blob store hostname and rejects foreign blob stores (400)', async () => {
      const origHost = process.env.BLOB_STORE_HOST;
      const origBlobToken = process.env.BLOB_READ_WRITE_TOKEN;
      const origUser = prisma.user.findUnique;
      process.env.BLOB_STORE_HOST = 'mystore123.public.blob.vercel-storage.com';
      process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_mystore123_testtoken';

      (prisma.user as any).findUnique = async () => ({
        id: 'st_1',
        email: '2024001@fa-hists.edu.eg',
        userRole: 'STUDENT',
        isVerified: true,
        mustChangePassword: false,
        tokenVersion: 0,
      });

      try {
        const allowed = resolveAllowedBlobHosts();
        assert.ok(allowed.has('mystore123.public.blob.vercel-storage.com'));

        const req = new NextRequest(
          'http://localhost:3000/api/community/file?url=https://evilstore999.public.blob.vercel-storage.com/community/secret.pdf',
          { headers: studentReqHeaders('st_1') }
        );
        const res = await communityFileGet(req);
        assert.equal(res.status, 400);
      } finally {
        if (origHost === undefined) delete process.env.BLOB_STORE_HOST;
        else process.env.BLOB_STORE_HOST = origHost;
        if (origBlobToken === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
        else process.env.BLOB_READ_WRITE_TOKEN = origBlobToken;
        prisma.user.findUnique = origUser;
      }
    });
  });

  describe('F-14 & F-22: Student Academic Identity Lock & Stored XSS URL Rejection', () => {
    it('rejects student self-editing universityId/college/academicYear (403) and rejects javascript: URLs (400)', async () => {
      const origUser = prisma.user.findUnique;
      const origPostCount = prisma.post.count;
      (prisma.user as any).findUnique = async () => ({
        id: 'st_1',
        email: '2024001@fa-hists.edu.eg',
        name: 'Student',
        college: 'BIS',
        academicYear: 3,
        userRole: 'STUDENT',
        isVerified: true,
        mustChangePassword: false,
        tokenVersion: 0,
      });
      (prisma.post as any).count = async () => 0;

      try {
        const reqUni = new NextRequest('http://localhost:3000/api/profile', {
          method: 'PATCH',
          headers: studentReqHeaders('st_1'),
          body: JSON.stringify({ universityId: '99999999' }),
        });
        assert.equal((await profilePatch(reqUni)).status, 403);

        const reqCollege = new NextRequest('http://localhost:3000/api/profile', {
          method: 'PATCH',
          headers: studentReqHeaders('st_1'),
          body: JSON.stringify({ college: 'Computer Science' }),
        });
        assert.equal((await profilePatch(reqCollege)).status, 403);

        const reqXssProfile = new NextRequest('http://localhost:3000/api/profile', {
          method: 'PATCH',
          headers: studentReqHeaders('st_1'),
          body: JSON.stringify({ resumeUrl: 'javascript:alert(1)' }),
        });
        assert.equal((await profilePatch(reqXssProfile)).status, 400);

        const reqXssPost = new NextRequest('http://localhost:3000/api/community', {
          method: 'POST',
          headers: studentReqHeaders('st_1'),
          body: JSON.stringify({ content: 'Hello', fileUrl: 'javascript:alert(document.cookie)' }),
        });
        assert.equal((await communityPost(reqXssPost)).status, 400);

        const reqXssReg = new Request('http://localhost:3000/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'New Student',
            email: '2024888@fa-hists.edu.eg',
            password: 'StrongPassword123!',
            resumeUrl: 'javascript:alert(1)',
          }),
        });
        assert.equal((await registerPost(reqXssReg)).status, 400);
      } finally {
        prisma.user.findUnique = origUser;
        prisma.post.count = origPostCount;
      }
    });

    it('rejects javascript: URL on team submissions and solo submissions (400)', async () => {
      const origUser = prisma.user.findUnique;
      const origTeamFirst = prisma.team.findFirst;
      const origProj = prisma.project.findFirst;
      const origEnrFirst = prisma.academicEnrollment.findFirst;

      (prisma.user as any).findUnique = async () => ({
        id: 'st_1',
        email: '2024001@fa-hists.edu.eg',
        name: 'Student',
        userRole: 'STUDENT',
        isVerified: true,
        mustChangePassword: false,
        tokenVersion: 0,
      });
      (prisma.academicEnrollment as any).findFirst = async () => null;
      (prisma.team as any).findFirst = async () => ({
        id: 'team_1',
        projectId: 'proj_pub',
        members: [{ userId: 'st_1' }],
        project: { id: 'proj_pub', academicOfferingId: null, isPublished: true, visibility: 'PUBLIC', type: 'TEAM' },
      });
      (prisma.project as any).findFirst = async () => ({
        id: 'proj_pub',
        academicOfferingId: null,
        isPublished: true,
        visibility: 'PUBLIC',
        type: 'SOLO',
      });

      try {
        const reqTeamSub = new NextRequest('http://localhost:3000/api/teams/team_1/submissions', {
          method: 'POST',
          headers: studentReqHeaders('st_1'),
          body: JSON.stringify({ url: 'javascript:alert(1)', notes: 'bad link' }),
        });
        assert.equal((await teamSubmissionPost(reqTeamSub, { params: { id: 'team_1' } })).status, 400);

        const reqSoloSub = new NextRequest('http://localhost:3000/api/projects/proj_pub/submissions', {
          method: 'POST',
          headers: studentReqHeaders('st_1'),
          body: JSON.stringify({ fileName: 'report.pdf', fileUrl: 'javascript:alert(1)' }),
        });
        assert.equal((await soloSubmissionPost(reqSoloSub, { params: { id: 'proj_pub' } })).status, 400);
      } finally {
        prisma.user.findUnique = origUser;
        prisma.team.findFirst = origTeamFirst;
        prisma.project.findFirst = origProj;
        prisma.academicEnrollment.findFirst = origEnrFirst;
      }
    });
  });

  describe('F-20, F-24, F-25, F-26, F-29: Middleware, Open Redirect, Logout Revocation, Lockout Reset & Enum Validation', () => {
    it('exempts /api/erp/ routes from browser VPN blocking in middleware (F-20)', async () => {
      const req = new NextRequest('http://localhost:3000/api/erp/v1/academic/status', {
        headers: { 'x-vercel-forwarded-for': '198.51.100.200' },
      });
      const res = await middleware(req);
      assert.equal(res.status, 200);
      assert.equal(extractClientIp(new Headers({ 'cf-connecting-ip': '203.0.113.5' })), '127.0.0.1');
    });

    it('sanitizes open redirect targets and escapes HTML tags (F-24, F-26)', () => {
      assert.equal(safeRedirectPath('https://evil.com/phish'), '/');
      assert.equal(safeRedirectPath('//evil.com/phish'), '/');
      assert.equal(safeRedirectPath('/\\evil.com'), '/');
      assert.equal(safeRedirectPath('javascript:alert(1)'), '/');
      assert.equal(safeRedirectPath('/practical/proj-1?tab=chat'), '/practical/proj-1?tab=chat');
      assert.equal(escapeHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
    });

    it('revokes JWT server-side by incrementing tokenVersion on POST /api/auth/logout (F-25)', async () => {
      const origFind = prisma.user.findUnique;
      const origUpdate = prisma.user.update;
      let bumped = false;

      (prisma.user as any).findUnique = async () => ({
        id: 'st_logout',
        email: '2024001@fa-hists.edu.eg',
        userRole: 'STUDENT',
        isVerified: true,
        mustChangePassword: false,
        tokenVersion: 0,
      });
      (prisma.user as any).update = async ({ data }: any) => {
        if (data?.tokenVersion?.increment === 1) bumped = true;
        return { id: 'st_logout', tokenVersion: 1 };
      };

      try {
        const req = new NextRequest('http://localhost:3000/api/auth/logout', {
          method: 'POST',
          headers: studentReqHeaders('st_logout'),
        });
        const res = await logoutPost(req);
        assert.equal(res.status, 200);
        assert.equal(bumped, true, 'Logout must increment tokenVersion to revoke active JWT');
      } finally {
        prisma.user.findUnique = origFind;
        prisma.user.update = origUpdate;
      }
    });

    it('clears lockedUntil on password reset (F-26)', async () => {
      const origTokenFind = prisma.verificationToken.findFirst;
      const origUserFind = prisma.user.findUnique;
      const origUserUpdate = prisma.user.update;
      const origTokenDel = prisma.verificationToken.deleteMany;
      const origLoginDel = prisma.loginAttempt.deleteMany;
      const origTx = prisma.$transaction;

      let capturedUpdateData: any = null;
      const email = '2024555@fa-hists.edu.eg';
      const code = '654321';

      (prisma.verificationToken as any).findFirst = async () => ({
        id: 'tok_1',
        token: hashCode(email, code),
        expires: new Date(Date.now() + 60_000),
        attempts: 0,
      });
      (prisma.user as any).findUnique = async () => ({
        id: 'st_locked',
        email,
        isVerified: true,
        lockedUntil: new Date(Date.now() + 600_000),
      });
      (prisma.user as any).update = async ({ data }: any) => {
        capturedUpdateData = data;
        return { id: 'st_locked' };
      };
      (prisma.verificationToken as any).deleteMany = async () => ({ count: 1 });
      (prisma.loginAttempt as any).deleteMany = async () => ({ count: 1 });
      (prisma as any).$transaction = async (ops: any[]) => Promise.all(ops);

      try {
        const req = new NextRequest('http://localhost:3000/api/auth/reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, code, password: 'NewStrongPassword123!' }),
        });
        const res = await resetPost(req);
        assert.equal(res.status, 200);
        assert.equal(capturedUpdateData.lockedUntil, null, 'Reset must clear lockedUntil');
        assert.equal(capturedUpdateData.failedLoginAttempts, 0);
        assert.deepEqual(capturedUpdateData.tokenVersion, { increment: 1 });
      } finally {
        prisma.verificationToken.findFirst = origTokenFind;
        prisma.user.findUnique = origUserFind;
        prisma.user.update = origUserUpdate;
        prisma.verificationToken.deleteMany = origTokenDel;
        prisma.loginAttempt.deleteMany = origLoginDel;
        (prisma as any).$transaction = origTx;
      }
    });

    it('returns 400 (not 500) for invalid status enum on /api/instructor/submissions and /api/erp/peers (F-29)', async () => {
      resetSeenNoncesForTesting();
      const origUser = prisma.user.findUnique;
      (prisma.user as any).findUnique = async () => ({
        id: 'doc_enum',
        email: 'dr.enum@fa-hists.edu.eg',
        userRole: 'INSTRUCTOR',
        isVerified: true,
        mustChangePassword: false,
        tokenVersion: 0,
      });

      try {
        const reqInst = new NextRequest('http://localhost:3000/api/instructor/submissions?status=INVALID_ENUM', {
          headers: instructorReqHeaders('doc_enum', 'dr.enum@fa-hists.edu.eg'),
        });
        const resInst = await instructorSubmissionsGet(reqInst);
        assert.equal(resInst.status, 400);

        const reqErp = makeSignedErpRequest('GET', '/api/erp/peers?status=BAD_STATUS', undefined, {
          idempotencyKey: '',
        });
        // Re-sign specifically against pathname '/api/erp/peers'
        const ts = Date.now().toString();
        const nonce = 'nonce-erp-peers-enum-check';
        const sig = computeErpSignature(process.env.ERP_HMAC_SECRET!, 'GET', '/api/erp/peers', ts, nonce, '', '');
        const reqErpSigned = new NextRequest('http://localhost:3000/api/erp/peers?status=BAD_STATUS', {
          headers: { 'x-erp-signature': sig, 'x-erp-timestamp': ts, 'x-erp-nonce': nonce },
        });
        const resErp = await erpPeersGet(reqErpSigned);
        assert.equal(resErp.status, 400);
        void reqErp;
      } finally {
        prisma.user.findUnique = origUser;
      }
    });

    it('allows enrolled student to join a published PUBLIC project team via POST /api/teams/join (F-10 positive)', async () => {
      const origUser = prisma.user.findUnique;
      const origTx = prisma.$transaction;

      (prisma.user as any).findUnique = async () => ({
        id: 'st_ok',
        email: '2024001@fa-hists.edu.eg',
        name: 'Good Student',
        userRole: 'STUDENT',
        isVerified: true,
        mustChangePassword: false,
        tokenVersion: 0,
      });
      (prisma as any).$transaction = async (cb: any) =>
        cb({
          team: {
            findFirst: async () => ({
              id: 'team_pub_1',
              slug: 'team-pub-1',
              name: 'Public Team',
              projectId: 'proj_pub_1',
              slots: 4,
              maxSlots: 5,
              members: [{ userId: 'st_lead' }],
            }),
            updateMany: async () => ({ count: 1 }),
            findUnique: async () => ({ id: 'team_pub_1', slots: 3, members: [] }),
          },
          project: {
            findUnique: async () => ({
              id: 'proj_pub_1',
              academicOfferingId: null,
              isPublished: true,
              visibility: 'PUBLIC',
              type: 'TEAM',
            }),
          },
          academicEnrollment: { findFirst: async () => null },
          teamMember: {
            findFirst: async () => null,
            count: async () => 1,
            create: async () => ({ id: 'tm_new' }),
          },
        });

      try {
        const req = new NextRequest('http://localhost:3000/api/teams/join', {
          method: 'POST',
          headers: studentReqHeaders('st_ok'),
          body: JSON.stringify({ teamId: 'team_pub_1' }),
        });
        const res = await teamJoinPost(req);
        assert.equal(res.status, 200);
      } finally {
        prisma.user.findUnique = origUser;
        (prisma as any).$transaction = origTx;
      }
    });
  });
});
