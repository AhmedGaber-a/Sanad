// src/app/api/auth/reset/route.ts
// Checks the reset code and sets a new password. Wrong codes void the code after 3 tries.
import { timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/prisma';
import { clientIp } from '@/lib/services/ipRisk';
import {
  checkRateLimit,
  rateLimitResponse,
  RATE_LIMIT_CONFIG,
} from '@/lib/services/rateLimit';
import { isLoginAllowed, normalizeEmail } from '@/lib/services/studentEmail';
import { RESET_MAX_WRONG, hashCode, resetIdentifier } from '@/lib/services/resetCodes';

export const dynamic = 'force-dynamic';

const BAD_CODE = 'الكود غير صحيح أو منتهي';

export async function POST(req: NextRequest) {
  try {
    const ip = clientIp(req.headers);

    // 1. Per-IP rate limiting: 30 attempts per hour
    const ipCheck = await checkRateLimit({
      scope: 'auth:reset:ip',
      key: ip,
      limit: RATE_LIMIT_CONFIG.RESET_IP.limit,
      windowSeconds: RATE_LIMIT_CONFIG.RESET_IP.windowSeconds,
    });
    if (!ipCheck.allowed) {
      return rateLimitResponse(ipCheck.retryAfter, 'محاولات كتير من جهازك، حاول بعد ساعة');
    }

    const body = await req.json().catch(() => ({}));
    const email = normalizeEmail(body.email);
    const code = typeof body.code === 'string' ? body.code.trim() : String(body.code ?? '').trim();
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !isLoginAllowed(email) || !/^\d{6}$/.test(code)) {
      return NextResponse.json({ error: BAD_CODE }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ error: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل' }, { status: 400 });
    }

    const identifier = resetIdentifier(email);
    const latest = await prisma.verificationToken.findFirst({
      where: { identifier },
      orderBy: { createdAt: 'desc' },
    });

    if (!latest || latest.expires < new Date() || latest.attempts >= RESET_MAX_WRONG) {
      if (latest) await prisma.verificationToken.deleteMany({ where: { identifier } });
      return NextResponse.json({ error: BAD_CODE }, { status: 400 });
    }

    const expectedHash = hashCode(email, code);
    const aBuf = Buffer.from(latest.token, 'utf8');
    const bBuf = Buffer.from(expectedHash, 'utf8');
    const hashMatches = aBuf.length === bBuf.length && timingSafeEqual(aBuf, bBuf);

    if (!hashMatches) {
      const attempts = latest.attempts + 1;
      if (attempts >= RESET_MAX_WRONG) {
        await prisma.verificationToken.deleteMany({ where: { identifier } });
      } else {
        await prisma.verificationToken.update({ where: { id: latest.id }, data: { attempts } });
      }
      return NextResponse.json({ error: BAD_CODE }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isVerified) {
      return NextResponse.json({ error: BAD_CODE }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // Reset is one step: new password, codes gone, the login lock & lockedUntil cleared,
    // and every session issued before this moment revoked (tokenVersion bump).
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          password: passwordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
          tokenVersion: { increment: 1 },
          mustChangePassword: false,
        },
      }),
      prisma.verificationToken.deleteMany({ where: { identifier } }),
      prisma.loginAttempt.deleteMany({ where: { email } }),
    ]);

    return NextResponse.json({
      success: true,
      message: 'تم تغيير كلمة المرور. سجّل دخولك بالكلمة الجديدة.',
      redirectUrl: '/auth/login',
    });
  } catch (error) {
    console.error('Reset password error:', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ error: 'حدث خطأ أثناء تغيير كلمة المرور' }, { status: 500 });
  }
}
