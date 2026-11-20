// tests/rate-limiting.test.ts
// Exhaustive test suite for Phase 2 Rate Limiting, OTP Protection, and Abuse Prevention.
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import {
  checkRateLimit,
  clearRateLimits,
  extractClientIp,
  isRateLimited,
  normalizeIdentifier,
  rateLimitResponse,
  RATE_LIMIT_CONFIG,
} from '@/lib/services/rateLimit';
import { signToken } from '@/lib/services/authService';
import { POST as resendOtpPost } from '@/app/api/auth/resend-otp/route';
import { POST as registerPost } from '@/app/api/auth/register/route';
import { POST as loginPost } from '@/app/api/auth/login/route';
import { POST as forgotPost } from '@/app/api/auth/forgot/route';
import { POST as resetPost } from '@/app/api/auth/reset/route';
import { POST as verifyPost } from '@/app/api/auth/verify/route';
import { POST as aiMatchTeamPost } from '@/app/api/ai/match-team/route';
import { POST as aiProjectAssistantPost } from '@/app/api/ai/project-assistant/route';

// Configure test environment
process.env.JWT_SECRET = 'test-secret-key-for-rate-limiting-spec-1234567890';
process.env.RESEND_API_KEY = 'mock-key';

// Mock fetch for Resend mailer during tests
const originalFetch = global.fetch;
global.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  if (url.includes('api.resend.com')) {
    return new Response(JSON.stringify({ id: 'mock-mail-id' }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  return originalFetch(input, init);
};

function createRequest(
  url: string,
  body: Record<string, unknown>,
  headers: Record<string, string> = {}
): NextRequest {
  const defaultHeaders: Record<string, string> = {
    'content-type': 'application/json',
    'x-forwarded-for': '198.51.100.1',
    ...headers,
  };
  return new NextRequest(new URL(url, 'http://localhost:3000'), {
    method: 'POST',
    headers: defaultHeaders,
    body: JSON.stringify(body),
  });
}

describe('PHASE 2 RATE LIMITING & ABUSE PREVENTION TEST SUITE', () => {
  beforeEach(async () => {
    clearRateLimits();
    if (process.env.DATABASE_URL) {
      await prisma.verificationToken.deleteMany({
        where: { identifier: { startsWith: 'rl:' } },
      }).catch(() => {});
    }
  });

  describe('1. Core Rate Limiting Engine & Sliding Window', () => {
    it('Allows requests up to configured limit and blocks excess with Retry-After', async () => {
      const scope = 'test:core';
      const key = 'user-1';
      const limit = 3;
      const windowSeconds = 60;

      for (let i = 0; i < limit; i++) {
        const res = await checkRateLimit({ scope, key, limit, windowSeconds });
        assert.equal(res.allowed, true);
        assert.equal(res.remaining, limit - 1 - i);
      }

      // Excess request must be blocked
      const blocked = await checkRateLimit({ scope, key, limit, windowSeconds });
      assert.equal(blocked.allowed, false);
      assert.equal(blocked.remaining, 0);
      assert.ok(blocked.retryAfter > 0);
      assert.ok(blocked.retryAfter <= windowSeconds);
    });

    it('Generates HTTP 429 response with exact Retry-After header', () => {
      const res = rateLimitResponse(45, 'Too many requests');
      assert.equal(res.status, 429);
      assert.equal(res.headers.get('Retry-After'), '45');
    });

    it('IP extraction normalizes IPv4-mapped IPv6, ports, brackets, and enforces trusted proxy boundaries', () => {
      const h1 = new Headers({ 'x-forwarded-for': '::ffff:203.0.113.10:8080, 10.0.0.1' });
      assert.equal(extractClientIp(h1), '203.0.113.10');

      // Spoofed cf-connecting-ip must be ignored unless TRUST_CLOUDFLARE=true
      const h2 = new Headers({ 'cf-connecting-ip': '198.51.100.25' });
      assert.equal(extractClientIp(h2), '127.0.0.1');

      // Platform-verified x-vercel-forwarded-for always wins over spoofed headers
      const hVercel = new Headers({
        'x-vercel-forwarded-for': '198.51.100.25',
        'cf-connecting-ip': '203.0.113.99',
        'x-forwarded-for': '203.0.113.88',
      });
      assert.equal(extractClientIp(hVercel), '198.51.100.25');

      const h3 = new Headers();
      assert.equal(extractClientIp(h3), '127.0.0.1');

      const h4 = new Headers({ 'x-forwarded-for': '[2001:db8::1]:8080' });
      assert.equal(extractClientIp(h4), '2001:db8::1');
    });

    it('Identifier normalizer eliminates bypasses from casing, whitespace, and null-bytes', () => {
      const email1 = '  Student.Ahmed@FA-HISTS.EDU.EG \0 ';
      const email2 = 'student.ahmed@fa-hists.edu.eg';
      assert.equal(normalizeIdentifier(email1, true), normalizeIdentifier(email2, true));

      const ip1 = '  203.0.113.5  ';
      assert.equal(normalizeIdentifier(ip1), '203.0.113.5');
    });

    it('checkRateLimit automatically normalizes keys so identifier casing/whitespace cannot bypass limits', async () => {
      const scope = 'test:normalize-key';
      const limit = 1;
      const windowSeconds = 60;

      // First call with lowercase key
      const res1 = await checkRateLimit({ scope, key: 'student.ahmed@fa-hists.edu.eg', limit, windowSeconds });
      assert.equal(res1.allowed, true);

      // Second call with mixed case, whitespace, and null byte MUST be recognized as the same identifier and blocked
      const res2 = await checkRateLimit({ scope, key: '  Student.Ahmed@FA-HISTS.EDU.EG \0 ', limit, windowSeconds });
      assert.equal(res2.allowed, false, 'Identifier variation must NOT bypass rate limit');
    });

    it('isRateLimited checks without consuming tokens, and correctly detects limit saturation', async () => {
      const scope = 'test:cost-zero';
      const key = 'user-check';
      const limit = 2;
      const windowSeconds = 60;

      // Before any hits
      const check0 = await isRateLimited({ scope, key, limit, windowSeconds });
      assert.equal(check0.allowed, true);

      // Hit 1
      await checkRateLimit({ scope, key, limit, windowSeconds, cost: 1 });
      const check1 = await isRateLimited({ scope, key, limit, windowSeconds });
      assert.equal(check1.allowed, true);

      // Hit 2 (limit reached)
      await checkRateLimit({ scope, key, limit, windowSeconds, cost: 1 });
      const check2 = await isRateLimited({ scope, key, limit, windowSeconds });
      assert.equal(check2.allowed, false, 'isRateLimited must report false when limit is reached');
      assert.ok(check2.retryAfter > 0);
    });
  });

  describe('2. OTP Resend & Email Bombing Defense', () => {
    it('Blocks single IP from flooding OTP requests across multiple emails (IP rate limit)', async () => {
      const originalFindUnique = prisma.user.findUnique;
      const originalFindFirst = prisma.verificationToken.findFirst;
      const originalCreate = prisma.verificationToken.create;
      const originalDeleteMany = prisma.verificationToken.deleteMany;

      (prisma.user as any).findUnique = async ({ where }: any) => ({
        id: 'u-1',
        email: where.email,
        name: 'Student',
        isVerified: false,
      });
      (prisma.verificationToken as any).findFirst = async () => null; // no recent cooldown
      (prisma.verificationToken as any).create = async () => ({ id: 'token-1' });
      (prisma.verificationToken as any).deleteMany = async () => ({ count: 1 });

      try {
        const clientIpAddr = '198.51.100.99';
        const limit = RATE_LIMIT_CONFIG.RESEND_OTP_IP.limit; // 10

        // Perform requests up to limit with different emails
        for (let i = 0; i < limit; i++) {
          const req = createRequest(
            '/api/auth/resend-otp',
            { email: `student${i}@fa-hists.edu.eg` },
            { 'x-forwarded-for': clientIpAddr }
          );
          const res = await resendOtpPost(req);
          assert.equal(res.status, 200, `Request ${i} should succeed`);
        }

        // 11th request from same IP must be blocked with 429
        const blockedReq = createRequest(
          '/api/auth/resend-otp',
          { email: 'student11@fa-hists.edu.eg' },
          { 'x-forwarded-for': clientIpAddr }
        );
        const blockedRes = await resendOtpPost(blockedReq);
        assert.equal(blockedRes.status, 429);
        assert.ok(blockedRes.headers.get('Retry-After'));
        const data = await blockedRes.json();
        assert.match(data.error, /تم تجاوز الحد الأقصى/);
      } finally {
        prisma.user.findUnique = originalFindUnique;
        prisma.verificationToken.findFirst = originalFindFirst;
        prisma.verificationToken.create = originalCreate;
        prisma.verificationToken.deleteMany = originalDeleteMany;
      }
    });

    it('Protects single email target against email bombing across multiple IPs (Per-Email limit)', async () => {
      const originalFindUnique = prisma.user.findUnique;
      const originalFindFirst = prisma.verificationToken.findFirst;
      let emailSendCount = 0;
      const originalCreate = prisma.verificationToken.create;
      const originalDeleteMany = prisma.verificationToken.deleteMany;

      (prisma.user as any).findUnique = async () => ({
        id: 'victim-student',
        email: 'victim@fa-hists.edu.eg',
        name: 'Victim Student',
        isVerified: false,
      });
      (prisma.verificationToken as any).findFirst = async () => null;
      (prisma.verificationToken as any).create = async ({ data }: any) => {
        if (data?.identifier && !data.identifier.startsWith('rl:')) {
          emailSendCount++;
        }
        return { id: 'token-id' };
      };
      (prisma.verificationToken as any).deleteMany = async () => ({ count: 1 });

      try {
        const targetEmail = 'victim@fa-hists.edu.eg';
        const emailLimit = RATE_LIMIT_CONFIG.RESEND_OTP_EMAIL.limit; // 5

        // 5 requests from 5 completely different IPs
        for (let i = 0; i < emailLimit; i++) {
          const req = createRequest(
            '/api/auth/resend-otp',
            { email: targetEmail },
            { 'x-forwarded-for': `198.51.100.${i + 10}` }
          );
          const res = await resendOtpPost(req);
          assert.equal(res.status, 200);
        }
        assert.equal(emailSendCount, 5);

        // 6th request targeting the same email from a new IP (IP6)
        const req6 = createRequest(
          '/api/auth/resend-otp',
          { email: targetEmail },
          { 'x-forwarded-for': '198.51.100.99' }
        );
        const res6 = await resendOtpPost(req6);

        // Must return generic 200 so attacker cannot determine account state, BUT NOT send email!
        assert.equal(res6.status, 200);
        const data6 = await res6.json();
        assert.equal(data6.success, true);
        assert.equal(emailSendCount, 5, 'Email send count must NOT increase past hourly limit');
      } finally {
        prisma.user.findUnique = originalFindUnique;
        prisma.verificationToken.findFirst = originalFindFirst;
        prisma.verificationToken.create = originalCreate;
        prisma.verificationToken.deleteMany = originalDeleteMany;
      }
    });

    it('Enforces 60-second cooldown per target email without consuming hourly quota on rapid clicks', async () => {
      const originalFindUnique = prisma.user.findUnique;
      const originalFindFirst = prisma.verificationToken.findFirst;
      let tokenCreatedCount = 0;
      const originalCreate = prisma.verificationToken.create;
      const originalDeleteMany = prisma.verificationToken.deleteMany;

      (prisma.user as any).findUnique = async () => ({
        id: 'u-cooldown',
        email: 'cooldown@fa-hists.edu.eg',
        name: 'Student',
        isVerified: false,
      });

      let tokenCreatedAt: Date | null = null;
      (prisma.verificationToken as any).findFirst = async () => {
        if (!tokenCreatedAt) return null;
        return {
          id: 'recent-tok',
          identifier: 'cooldown@fa-hists.edu.eg',
          createdAt: tokenCreatedAt,
        };
      };
      (prisma.verificationToken as any).create = async ({ data }: any) => {
        if (data?.identifier && !data.identifier.startsWith('rl:')) {
          tokenCreatedCount++;
          tokenCreatedAt = new Date();
        }
        return { id: 'new-tok' };
      };
      (prisma.verificationToken as any).deleteMany = async () => ({ count: 1 });

      try {
        // Request 1: Succeeds and sends code
        const req1 = createRequest('/api/auth/resend-otp', { email: 'cooldown@fa-hists.edu.eg' });
        const res1 = await resendOtpPost(req1);
        assert.equal(res1.status, 200);
        assert.equal(tokenCreatedCount, 1);

        // Rapid requests 2..5 within cooldown (e.g. impatient student clicking rapidly)
        for (let i = 0; i < 4; i++) {
          const reqRapid = createRequest('/api/auth/resend-otp', { email: 'cooldown@fa-hists.edu.eg' });
          const resRapid = await resendOtpPost(reqRapid);
          assert.equal(resRapid.status, 200);
          assert.equal(tokenCreatedCount, 1, 'Should not create new token during cooldown');
        }

        // Simulate 61 seconds passing (cooldown elapsed)
        tokenCreatedAt = new Date(Date.now() - 61 * 1000);

        // Request after cooldown MUST succeed because rapid clicks did not exhaust hourly quota
        const reqAfterCooldown = createRequest('/api/auth/resend-otp', { email: 'cooldown@fa-hists.edu.eg' });
        const resAfterCooldown = await resendOtpPost(reqAfterCooldown);
        assert.equal(resAfterCooldown.status, 200);
        assert.equal(tokenCreatedCount, 2, 'Legitimate request after cooldown must succeed and create token');
      } finally {
        prisma.user.findUnique = originalFindUnique;
        prisma.verificationToken.findFirst = originalFindFirst;
        prisma.verificationToken.create = originalCreate;
        prisma.verificationToken.deleteMany = originalDeleteMany;
      }
    });
  });

  describe('3. Automated Registration Spam Defense', () => {
    it('Blocks automated account creation spam from a single IP', async () => {
      const originalFindUnique = prisma.user.findUnique;
      const originalCreate = prisma.user.create;
      const originalTokenCreate = prisma.verificationToken.create;

      (prisma.user as any).findUnique = async () => null; // New user
      (prisma.user as any).create = async ({ data }: any) => ({ id: 'new-u', ...data });
      (prisma.verificationToken as any).create = async () => ({ id: 'tok-1' });

      try {
        const botIp = '198.51.100.77';
        const limit = RATE_LIMIT_CONFIG.REGISTER_IP.limit; // 10

        for (let i = 0; i < limit; i++) {
          const req = createRequest(
            '/api/auth/register',
            {
              email: `student${i}@fa-hists.edu.eg`,
              password: 'Password123!',
              name: `Student ${i}`,
            },
            { 'x-forwarded-for': botIp }
          );
          const res = await registerPost(req);
          assert.equal(res.status, 201, `Registration ${i} should succeed`);
        }

        // 11th registration from the same bot IP must be blocked
        const blockedReq = createRequest(
          '/api/auth/register',
          {
            email: 'student11@fa-hists.edu.eg',
            password: 'Password123!',
            name: 'Student 11',
          },
          { 'x-forwarded-for': botIp }
        );
        const blockedRes = await registerPost(blockedReq);
        assert.equal(blockedRes.status, 429);
        assert.ok(blockedRes.headers.get('Retry-After'));
        const body = await blockedRes.json();
        assert.match(body.error, /تم تجاوز عدد محاولات التسجيل/);
      } finally {
        prisma.user.findUnique = originalFindUnique;
        prisma.user.create = originalCreate;
        prisma.verificationToken.create = originalTokenCreate;
      }
    });

    it('Registration returns uniform 201 response across new, unverified, and verified accounts (zero enumeration)', async () => {
      const originalFindUnique = prisma.user.findUnique;
      const originalUserCreate = prisma.user.create;
      const originalUserUpdate = prisma.user.update;
      const originalTokenCreate = prisma.verificationToken.create;
      const originalTokenFind = prisma.verificationToken.findFirst;
      const originalTokenDelete = prisma.verificationToken.deleteMany;

      (prisma.user as any).create = async ({ data }: any) => ({ id: 'u-new', ...data });
      (prisma.user as any).update = async () => ({});
      (prisma.verificationToken as any).create = async () => ({ id: 'tok-1' });
      (prisma.verificationToken as any).findFirst = async () => null;
      (prisma.verificationToken as any).deleteMany = async () => ({ count: 1 });

      try {
        // Case 1: Brand-new user
        (prisma.user as any).findUnique = async () => null;
        const req1 = createRequest('/api/auth/register', {
          email: 'newbie@fa-hists.edu.eg',
          password: 'Password123!',
        });
        const res1 = await registerPost(req1);
        assert.equal(res1.status, 201);
        const data1 = await res1.json();
        assert.equal(data1.success, true);
        assert.match(data1.message, /تم إنشاء الحساب بنجاح/);

        // Case 2: Unverified user re-submitting registration
        (prisma.user as any).findUnique = async () => ({
          id: 'u-unverified',
          email: 'unverified@fa-hists.edu.eg',
          isVerified: false,
        });
        const req2 = createRequest('/api/auth/register', {
          email: 'unverified@fa-hists.edu.eg',
          password: 'Password123!',
        });
        const res2 = await registerPost(req2);
        assert.equal(res2.status, 201, 'Unverified re-registration must return 201 to prevent enumeration');
        const data2 = await res2.json();
        assert.equal(data2.success, true);
        assert.equal(data2.message, data1.message, 'Message must be identical to new registration');

        // Case 3: Already verified user
        (prisma.user as any).findUnique = async () => ({
          id: 'u-verified',
          email: 'verified@fa-hists.edu.eg',
          isVerified: true,
        });
        const req3 = createRequest('/api/auth/register', {
          email: 'verified@fa-hists.edu.eg',
          password: 'Password123!',
        });
        const res3 = await registerPost(req3);
        assert.equal(res3.status, 201, 'Verified registration must return 201 to prevent enumeration');
        const data3 = await res3.json();
        assert.equal(data3.success, true);
        assert.equal(data3.message, data1.message);
      } finally {
        prisma.user.findUnique = originalFindUnique;
        prisma.user.create = originalUserCreate;
        prisma.user.update = originalUserUpdate;
        prisma.verificationToken.create = originalTokenCreate;
        prisma.verificationToken.findFirst = originalTokenFind;
        prisma.verificationToken.deleteMany = originalTokenDelete;
      }
    });
  });

  describe('4. Login & Distributed Brute-Force Protection', () => {
    it('Allows multiple legitimate successful logins from the same IP without triggering failure limit', async () => {
      const originalFindUnique = prisma.user.findUnique;
      const originalLoginAttemptCount = prisma.loginAttempt.count;
      const originalLoginAttemptDelete = prisma.loginAttempt.deleteMany;

      (prisma.loginAttempt as any).count = async () => 0;
      (prisma.loginAttempt as any).deleteMany = async () => ({ count: 0 });

      const sharedCampusIp = '198.51.100.150';
      const passwordHash = await bcrypt.hash('CorrectPassword123!', 10);

      (prisma.user as any).findUnique = async ({ where }: any) => ({
        id: `user-${where.email}`,
        email: where.email,
        password: passwordHash,
        isVerified: true,
        userRole: 'STUDENT',
        tokenVersion: 0,
        failedLoginAttempts: 0,
        lockedUntil: null,
      });

      try {
        // 20 students from the same campus IP log in successfully
        for (let i = 1; i <= 20; i++) {
          const req = createRequest(
            '/api/auth/login',
            { email: `student${i}@fa-hists.edu.eg`, password: 'CorrectPassword123!' },
            { 'x-forwarded-for': sharedCampusIp }
          );
          const res = await loginPost(req);
          assert.equal(res.status, 200, `Legitimate student ${i} from shared IP must succeed`);
        }
      } finally {
        prisma.user.findUnique = originalFindUnique;
        prisma.loginAttempt.count = originalLoginAttemptCount;
        prisma.loginAttempt.deleteMany = originalLoginAttemptDelete;
      }
    });

    it('Locks account after 5 failed login attempts across multiple IPs (Multi-IP defense)', async () => {
      const originalFindUnique = prisma.user.findUnique;
      const originalUpdate = prisma.user.update;
      const originalLoginAttemptCount = prisma.loginAttempt.count;
      const originalLoginAttemptCreate = prisma.loginAttempt.create;

      let storedFailedAttempts = 0;
      let storedLockedUntil: Date | null = null;

      (prisma.loginAttempt as any).count = async () => 0; // Each IP has 0 prior fails
      (prisma.loginAttempt as any).create = async () => ({ id: 'att-1' });

      (prisma.user as any).findUnique = async () => ({
        id: 'target-account',
        email: 'target@fa-hists.edu.eg',
        password: await bcrypt.hash('CorrectPassword123!', 10),
        isVerified: true,
        userRole: 'STUDENT',
        tokenVersion: 0,
        failedLoginAttempts: storedFailedAttempts,
        lockedUntil: storedLockedUntil,
      });

      (prisma.user as any).update = async ({ data }: any) => {
        if (data.failedLoginAttempts !== undefined) storedFailedAttempts = data.failedLoginAttempts;
        if (data.lockedUntil !== undefined) storedLockedUntil = data.lockedUntil;
        return {};
      };

      try {
        // 4 failed attempts from 4 different IPs
        for (let i = 1; i <= 4; i++) {
          const req = createRequest(
            '/api/auth/login',
            { email: 'target@fa-hists.edu.eg', password: 'WrongPassword!' },
            { 'x-forwarded-for': `198.51.100.${i}` }
          );
          const res = await loginPost(req);
          assert.equal(res.status, 401);
        }
        assert.equal(storedFailedAttempts, 4);
        assert.equal(storedLockedUntil, null);

        // 5th failed attempt from 5th IP triggers account lock
        const req5 = createRequest(
          '/api/auth/login',
          { email: 'target@fa-hists.edu.eg', password: 'WrongPassword!' },
          { 'x-forwarded-for': '198.51.100.5' }
        );
        const res5 = await loginPost(req5);
        assert.equal(res5.status, 429);
        assert.ok(res5.headers.get('Retry-After'));
        assert.equal(storedFailedAttempts, 5);
        assert.ok(storedLockedUntil !== null);

        // 6th attempt even with correct password from 6th IP is rejected while locked
        const req6 = createRequest(
          '/api/auth/login',
          { email: 'target@fa-hists.edu.eg', password: 'CorrectPassword123!' },
          { 'x-forwarded-for': '198.51.100.6' }
        );
        const res6 = await loginPost(req6);
        assert.equal(res6.status, 429);
        assert.ok(res6.headers.get('Retry-After'));
        const body6 = await res6.json();
        assert.match(body6.error, /تم قفل الحساب مؤقتاً/);
      } finally {
        prisma.user.findUnique = originalFindUnique;
        prisma.user.update = originalUpdate;
        prisma.loginAttempt.count = originalLoginAttemptCount;
        prisma.loginAttempt.create = originalLoginAttemptCreate;
      }
    });

    it('Blocks credential stuffing across multiple accounts from single IP', async () => {
      const originalFindUnique = prisma.user.findUnique;
      const originalLoginAttemptCreate = prisma.loginAttempt.create;
      const originalLoginAttemptCount = prisma.loginAttempt.count;

      (prisma.user as any).findUnique = async () => null; // Unknown account
      (prisma.loginAttempt as any).create = async () => ({ id: 'att-1' });
      (prisma.loginAttempt as any).count = async () => 0;

      try {
        const attackerIp = '198.51.100.88';
        const limit = RATE_LIMIT_CONFIG.LOGIN_IP_FAIL.limit; // 15

        // Fail 15 logins for 15 different accounts through the actual login endpoint
        for (let i = 0; i < limit; i++) {
          const req = createRequest(
            '/api/auth/login',
            { email: `victim${i}@fa-hists.edu.eg`, password: 'Password123!' },
            { 'x-forwarded-for': attackerIp }
          );
          const res = await loginPost(req);
          assert.equal(res.status, 401, `Attempt ${i} should fail authentication with 401`);
        }

        // 16th login attempt from that IP must be blocked with 429 Too Many Requests
        const req16 = createRequest(
          '/api/auth/login',
          { email: 'victim16@fa-hists.edu.eg', password: 'Password123!' },
          { 'x-forwarded-for': attackerIp }
        );
        const res16 = await loginPost(req16);
        assert.equal(res16.status, 429);
        assert.ok(res16.headers.get('Retry-After'));
        const data = await res16.json();
        assert.match(data.error, /محاولات دخول كثيرة خاطئة/);
      } finally {
        prisma.user.findUnique = originalFindUnique;
        prisma.loginAttempt.create = originalLoginAttemptCreate;
        prisma.loginAttempt.count = originalLoginAttemptCount;
      }
    });
  });

  describe('5. Password Reset & Forgot Endpoints Protection', () => {
    it('Blocks IP from flooding forgot-password requests (429 + Retry-After)', async () => {
      const clientIpAddr = '198.51.100.123';
      const limit = RATE_LIMIT_CONFIG.FORGOT_IP.limit; // 10

      for (let i = 0; i < limit; i++) {
        await checkRateLimit({
          scope: 'auth:forgot:ip',
          key: clientIpAddr,
          limit,
          windowSeconds: RATE_LIMIT_CONFIG.FORGOT_IP.windowSeconds,
        });
      }

      const req = createRequest(
        '/api/auth/forgot',
        { email: 'student@fa-hists.edu.eg' },
        { 'x-forwarded-for': clientIpAddr }
      );
      const res = await forgotPost(req);
      assert.equal(res.status, 429);
      assert.ok(res.headers.get('Retry-After'));
    });

    it('Forgot password avoids revealing whether email exists to non-rate-limited callers', async () => {
      const originalFindUnique = prisma.user.findUnique;
      (prisma.user as any).findUnique = async () => null; // non-existent

      try {
        const req = createRequest('/api/auth/forgot', { email: 'nonexistent@fa-hists.edu.eg' });
        const res = await forgotPost(req);
        assert.equal(res.status, 200);
        const data = await res.json();
        assert.equal(data.success, true);
        assert.match(data.message, /لو البريد مسجل عندنا/);
      } finally {
        prisma.user.findUnique = originalFindUnique;
      }
    });

    it('Reset password returns 429 with Retry-After when IP limit is hit', async () => {
      const clientIpAddr = '198.51.100.124';
      const limit = RATE_LIMIT_CONFIG.RESET_IP.limit; // 30

      for (let i = 0; i < limit; i++) {
        await checkRateLimit({
          scope: 'auth:reset:ip',
          key: clientIpAddr,
          limit,
          windowSeconds: RATE_LIMIT_CONFIG.RESET_IP.windowSeconds,
        });
      }

      const req = createRequest(
        '/api/auth/reset',
        { email: 'student@fa-hists.edu.eg', code: '123456', password: 'NewPassword123!' },
        { 'x-forwarded-for': clientIpAddr }
      );
      const res = await resetPost(req);
      assert.equal(res.status, 429);
      assert.ok(res.headers.get('Retry-After'));
    });
  });

  describe('6. AI Endpoints Rate Limiting (SEC-04)', () => {
    it('Enforces per-user hourly limit (15 requests/hr) on match-team endpoint', async () => {
      const originalFindUnique = prisma.user.findUnique;
      const originalTeamFindMany = prisma.team.findMany;
      const originalEnrollmentFindMany = prisma.academicEnrollment.findMany;

      const testUser = {
        id: 'ai-user-1',
        email: 'ai.student@fa-hists.edu.eg',
        name: 'AI Student',
        userRole: 'STUDENT',
        isVerified: true,
        mustChangePassword: false,
        tokenVersion: 0,
        college: 'Computer Science',
        specialty: 'Software',
        skills: ['Python'],
        points: 50,
      };

      (prisma.user as any).findUnique = async () => testUser;
      (prisma.academicEnrollment as any).findMany = async () => [];
      (prisma.team as any).findMany = async () => [];

      const token = signToken({
        userId: testUser.id,
        email: testUser.email,
        userRole: 'STUDENT',
        role: 'STUDENT',
        tv: 0,
      });

      try {
        const userLimit = RATE_LIMIT_CONFIG.AI_USER.limit; // 15

        // Dispatch 15 requests
        for (let i = 0; i < userLimit; i++) {
          const req = createRequest(
            '/api/ai/match-team',
            {},
            {
              authorization: `Bearer ${token}`,
              'x-forwarded-for': `198.51.100.${i + 1}`, // different IPs so IP limit doesn't trigger
            }
          );
          const res = await aiMatchTeamPost(req);
          assert.equal(res.status, 200, `AI Request ${i} should succeed`);
        }

        // 16th request from the same user must be blocked with 429
        const req16 = createRequest(
          '/api/ai/match-team',
          {},
          {
            authorization: `Bearer ${token}`,
            'x-forwarded-for': '198.51.100.99',
          }
        );
        const res16 = await aiMatchTeamPost(req16);
        assert.equal(res16.status, 429);
        assert.ok(res16.headers.get('Retry-After'));
        const body16 = await res16.json();
        assert.match(body16.error, /لقد استنفدت الحد المسموح به/);
      } finally {
        prisma.user.findUnique = originalFindUnique;
        prisma.team.findMany = originalTeamFindMany;
        prisma.academicEnrollment.findMany = originalEnrollmentFindMany;
      }
    });

    it('Enforces per-user hourly limit (15 requests/hr) on project-assistant endpoint', async () => {
      const originalFindUnique = prisma.user.findUnique;

      const testUser = {
        id: 'ai-user-2',
        email: 'ai.student2@fa-hists.edu.eg',
        name: 'AI Student 2',
        userRole: 'STUDENT',
        tokenVersion: 0,
      };

      (prisma.user as any).findUnique = async () => testUser;

      const token = signToken({
        userId: testUser.id,
        email: testUser.email,
        userRole: 'STUDENT',
        role: 'STUDENT',
        tv: 0,
      });

      try {
        const userLimit = RATE_LIMIT_CONFIG.AI_USER.limit; // 15

        for (let i = 0; i < userLimit; i++) {
          const req = createRequest(
            '/api/ai/project-assistant',
            { projectTitle: 'Project Plan' },
            {
              authorization: `Bearer ${token}`,
              'x-forwarded-for': `198.51.100.${i + 1}`,
            }
          );
          const res = await aiProjectAssistantPost(req);
          assert.equal(res.status, 200);
        }

        const req16 = createRequest(
          '/api/ai/project-assistant',
          { projectTitle: 'Project Plan' },
          {
            authorization: `Bearer ${token}`,
            'x-forwarded-for': '198.51.100.99',
          }
        );
        const res16 = await aiProjectAssistantPost(req16);
        assert.equal(res16.status, 429);
        assert.ok(res16.headers.get('Retry-After'));
      } finally {
        prisma.user.findUnique = originalFindUnique;
      }
    });

    it('Enforces per-IP limit on AI operations to prevent unauthenticated/shared proxy exhaustion', async () => {
      const originalFindUnique = prisma.user.findUnique;
      const testUser = {
        id: 'ai-user-3',
        email: 'ai.student3@fa-hists.edu.eg',
        userRole: 'STUDENT',
        tokenVersion: 0,
      };
      (prisma.user as any).findUnique = async () => testUser;

      const token = signToken({
        userId: testUser.id,
        email: testUser.email,
        userRole: 'STUDENT',
        role: 'STUDENT',
        tv: 0,
      });

      try {
        const ip = '198.51.100.200';
        const limit = RATE_LIMIT_CONFIG.AI_IP.limit; // 30

        for (let i = 0; i < limit; i++) {
          await checkRateLimit({
            scope: 'ai:ip',
            key: ip,
            limit,
            windowSeconds: RATE_LIMIT_CONFIG.AI_IP.windowSeconds,
          });
        }

        const req = createRequest(
          '/api/ai/match-team',
          {},
          {
            authorization: `Bearer ${token}`,
            'x-forwarded-for': ip,
          }
        );
        const res = await aiMatchTeamPost(req);
        assert.equal(res.status, 429);
        assert.ok(res.headers.get('Retry-After'));
        const body = await res.json();
        assert.match(body.error, /تم تجاوز الحد الأقصى لعمليات الذكاء الاصطناعي/);
      } finally {
        prisma.user.findUnique = originalFindUnique;
      }
    });
  });

  describe('7. Concurrency & Race Condition Defense', () => {
    it('Blocks concurrent requests attempting to bypass limits simultaneously', async () => {
      const scope = 'test:concurrency';
      const key = 'concurrent-ip';
      const limit = 5;
      const windowSeconds = 60;
      const totalConcurrent = 20;

      // Launch 20 simultaneous requests
      const promises = Array.from({ length: totalConcurrent }).map(() =>
        checkRateLimit({ scope, key, limit, windowSeconds })
      );

      const results = await Promise.all(promises);
      const allowedCount = results.filter((r) => r.allowed).length;
      const blockedCount = results.filter((r) => !r.allowed).length;

      assert.equal(allowedCount, limit, `Exactly ${limit} requests must be allowed`);
      assert.equal(blockedCount, totalConcurrent - limit, `Remaining requests must be blocked`);

      for (const blocked of results.filter((r) => !r.allowed)) {
        assert.ok(blocked.retryAfter > 0);
      }
    });
  });

  describe('8. Legitimate User Access Guarantee', () => {
    it('Allows legitimate user to complete registration, login, and legitimate OTP verification', async () => {
      const originalFindUnique = prisma.user.findUnique;
      const originalCreateUser = prisma.user.create;
      const originalCreateToken = prisma.verificationToken.create;
      const originalFindFirstToken = prisma.verificationToken.findFirst;
      const originalDeleteToken = prisma.verificationToken.delete;
      const originalLoginAttemptDelete = prisma.loginAttempt.deleteMany;
      const originalLoginAttemptCount = prisma.loginAttempt.count;
      const originalTransaction = prisma.$transaction;

      let verified = false;

      (prisma.loginAttempt as any).deleteMany = async () => ({ count: 0 });
      (prisma.loginAttempt as any).count = async () => 0;

      (prisma.user as any).findUnique = async ({ where }: any) => {
        if (where.email === 'legit@fa-hists.edu.eg') {
          return {
            id: 'legit-user-id',
            email: 'legit@fa-hists.edu.eg',
            name: 'Legit Student',
            isVerified: verified,
            userRole: 'STUDENT',
            tokenVersion: 0,
            password: await bcrypt.hash('LegitPass123!', 10),
          };
        }
        return null;
      };

      (prisma.verificationToken as any).findFirst = async () => ({
        id: 'tok-legit',
        identifier: 'legit@fa-hists.edu.eg',
        token: '482910',
        expires: new Date(Date.now() + 15 * 60 * 1000),
        attempts: 0,
      });

      (prisma.verificationToken as any).create = async () => ({ id: 'new-tok' });
      (prisma.verificationToken as any).delete = async () => ({ id: 'tok-legit' });
      (prisma.$transaction as any) = async (ops: any) => {
        verified = true;
        return ops;
      };

      try {
        const legitIp = '198.51.100.55';

        // 1. Verify OTP with correct code
        const verifyReq = createRequest(
          '/api/auth/verify',
          { email: 'legit@fa-hists.edu.eg', otp: '482910' },
          { 'x-forwarded-for': legitIp }
        );
        const verifyRes = await verifyPost(verifyReq);
        assert.equal(verifyRes.status, 200);

        // 2. Login with correct password
        const loginReq = createRequest(
          '/api/auth/login',
          { email: 'legit@fa-hists.edu.eg', password: 'LegitPass123!' },
          { 'x-forwarded-for': legitIp }
        );
        const loginRes = await loginPost(loginReq);
        assert.equal(loginRes.status, 200);
        const loginData = await loginRes.json();
        assert.equal(loginData.success, true);
        assert.equal(loginData.token, undefined, 'JWT must not be exposed in JSON body (HttpOnly cookie only)');
        const setCookie = loginRes.headers.get('set-cookie') || '';
        assert.ok(setCookie.includes('token=') && /httponly/i.test(setCookie), 'Login must set HttpOnly token cookie');
      } finally {
        prisma.user.findUnique = originalFindUnique;
        prisma.user.create = originalCreateUser;
        prisma.verificationToken.create = originalCreateToken;
        prisma.verificationToken.findFirst = originalFindFirstToken;
        prisma.verificationToken.delete = originalDeleteToken;
        prisma.loginAttempt.deleteMany = originalLoginAttemptDelete;
        prisma.loginAttempt.count = originalLoginAttemptCount;
        prisma.$transaction = originalTransaction;
      }
    });
  });
});
