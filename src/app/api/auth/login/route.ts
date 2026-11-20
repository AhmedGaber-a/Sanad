// src/app/api/auth/login/route.ts
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/prisma';
import { signToken } from '@/lib/services/authService';
import { clientIp } from '@/lib/services/ipRisk';
import {
  checkRateLimit,
  isRateLimited,
  recordRateLimitHit,
  rateLimitResponse,
  RATE_LIMIT_CONFIG,
} from '@/lib/services/rateLimit';
import { isLoginAllowed, normalizeEmail, GENERIC_AUTH_ERROR } from '@/lib/services/studentEmail';

const MAX_LOGIN_ATTEMPTS = 3;
const LOCK_MINUTES = 15;

export async function POST(req: NextRequest) {
  try {
    const ip = clientIp(req.headers);

    // 1. IP-wide request flood protection (anti-DDoS / CPU exhaustion on bcrypt)
    const ipFloodCheck = await checkRateLimit({
      scope: 'auth:login:ip-flood',
      key: ip,
      limit: RATE_LIMIT_CONFIG.LOGIN_IP_FLOOD.limit,
      windowSeconds: RATE_LIMIT_CONFIG.LOGIN_IP_FLOOD.windowSeconds,
    });
    if (!ipFloodCheck.allowed) {
      return rateLimitResponse(
        ipFloodCheck.retryAfter,
        `طلبات دخول كثيرة جداً من هذا الجهاز. حاول بعد ${Math.ceil(ipFloodCheck.retryAfter / 60)} دقيقة.`
      );
    }

    // 2. IP-wide failed login rate limiting (credential stuffing defense across accounts)
    // Checked WITHOUT consuming quota so legitimate successful logins from shared IPs
    // (e.g. university labs, dorms, NAT gateways) are never penalized.
    const ipFailCheck = await isRateLimited({
      scope: 'auth:login:ip-fail',
      key: ip,
      limit: RATE_LIMIT_CONFIG.LOGIN_IP_FAIL.limit,
      windowSeconds: RATE_LIMIT_CONFIG.LOGIN_IP_FAIL.windowSeconds,
    });
    if (!ipFailCheck.allowed) {
      return rateLimitResponse(
        ipFailCheck.retryAfter,
        `محاولات دخول كثيرة خاطئة من هذا الجهاز. حاول بعد ${Math.ceil(ipFailCheck.retryAfter / 60)} دقيقة.`
      );
    }

    const body = await req.json().catch(() => ({}));
    const { email, password } = body;

    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    const trimmedEmail = normalizeEmail(email);

    // 3. Failures counted per email AND per IP to prevent rapid single-target brute forcing
    let recentFails = 0;
    if (process.env.DATABASE_URL) {
      try {
        recentFails = await prisma.loginAttempt.count({
          where: { email: trimmedEmail, ip, createdAt: { gte: new Date(Date.now() - LOCK_MINUTES * 60 * 1000) } },
        });
      } catch {
        // In offline / test environments without DB connection, gracefully proceed
      }
    }

    if (recentFails >= MAX_LOGIN_ATTEMPTS) {
      const retryAfter = LOCK_MINUTES * 60;
      return rateLimitResponse(
        retryAfter,
        `محاولات كتير غلط. حاول بعد ${LOCK_MINUTES} دقيقة.`
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: trimmedEmail },
    });

    // 4. Multi-IP protection: Check if user account is locked due to distributed attacks
    if (user && user.lockedUntil && user.lockedUntil > new Date()) {
      const retryAfterSeconds = Math.max(1, Math.ceil((user.lockedUntil.getTime() - Date.now()) / 1000));
      const minutes = Math.ceil(retryAfterSeconds / 60);
      return rateLimitResponse(
        retryAfterSeconds,
        `تم قفل الحساب مؤقتاً بسبب محاولات كتير. حاول بعد ${minutes} دقيقة.`
      );
    }

    // Helper to record failed login attempts on IP and database
    const handleLoginFailure = async () => {
      // Record failure for IP-wide credential stuffing protection
      await recordRateLimitHit({
        scope: 'auth:login:ip-fail',
        key: ip,
        limit: RATE_LIMIT_CONFIG.LOGIN_IP_FAIL.limit,
        windowSeconds: RATE_LIMIT_CONFIG.LOGIN_IP_FAIL.windowSeconds,
      });

      // Record for (email, ip) failure counter if database is configured
      if (process.env.DATABASE_URL) {
        try {
          await prisma.loginAttempt.create({ data: { email: trimmedEmail, ip } });
        } catch {}
      }
    };

    // Unknown account or non-allowed domain: record failure for IP tracking and return generic 401
    if (!user || !isLoginAllowed(trimmedEmail)) {
      await handleLoginFailure();
      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
    }

    if (!password || !user.password) {
      await handleLoginFailure();
      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      await handleLoginFailure();

      // Update per-user failed attempts to defend against distributed attacks across multiple IPs.
      // If a previous lock already expired, restart the attempt counter from 1.
      const priorAttempts =
        user.lockedUntil && user.lockedUntil <= new Date() ? 0 : (user.failedLoginAttempts || 0);
      const updatedAttempts = priorAttempts + 1;
      const shouldLock = updatedAttempts >= RATE_LIMIT_CONFIG.LOGIN_ACCOUNT_LOCK_ATTEMPTS;
      try {
        await prisma.user.update({
          where: { id: user.id },
          data: {
            failedLoginAttempts: updatedAttempts,
            lockedUntil: shouldLock ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000) : null,
          },
        });
      } catch {}

      if (shouldLock) {
        return rateLimitResponse(
          LOCK_MINUTES * 60,
          `تم قفل الحساب مؤقتاً بسبب محاولات كتير. حاول بعد ${LOCK_MINUTES} دقيقة.`
        );
      }

      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
    }

    // Correct password: reset failures and locks
    if (process.env.DATABASE_URL) {
      try {
        await prisma.loginAttempt.deleteMany({ where: { email: trimmedEmail, ip } });
      } catch {}
    }

    if (user.failedLoginAttempts > 0 || user.lockedUntil) {
      try {
        await prisma.user.update({
          where: { id: user.id },
          data: { failedLoginAttempts: 0, lockedUntil: null },
        });
      } catch {}
    }

    // --- شرط الحماية لمنع الدخول قبل تفعيل الإيميل ---
    if (!user.isVerified) {
      return NextResponse.json(
        {
          error: 'برجاء تفعيل حسابك أولاً باستخدام الكود المرسل إلى بريدك الجامعي',
          unverified: true,
          email: user.email,
        },
        { status: 403 }
      );
    }

    // First login with a temporary password: no session yet, the client moves to the change-password page.
    if (user.mustChangePassword) {
      return NextResponse.json({ success: false, mustChangePassword: true, email: user.email });
    }

    // Defer eager relation loading until authentication succeeds
    const userWithRelations = (await prisma.user.findUnique({
      where: { id: user.id },
      include: {
        priorProjects: true,
        platformProjects: true,
        teamMemberships: {
          include: {
            team: {
              include: {
                project: true,
              },
            },
          },
        },
      },
    })) || user;

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.userRole,
      userRole: user.userRole,
      tv: user.tokenVersion,
    });

    const userSafe = { ...userWithRelations };
    delete (userSafe as { password?: string | null }).password;

    const fullUserSafe = {
      ...userSafe,
      avatarUrl: userSafe.avatar || null,
      image: userSafe.avatar || null,
      avatarType: userSafe.avatarType,
    };

    const response = NextResponse.json(
      {
        success: true,
        message: 'Login successful',
        user: fullUserSafe,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );

    // Set HTTP-only cookie for secure browser sessions (30-day persistent session).
    // JWT is intentionally omitted from the JSON body so client scripts / localStorage cannot exfiltrate it.
    response.cookies.set('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 24 * 60 * 60, // 30 days
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'حدث خطأ في الخادم' }, { status: 500 });
  }
}
