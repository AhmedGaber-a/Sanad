// src/app/api/auth/verify/route.ts
import { timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { clientIp } from '@/lib/services/ipRisk';
import {
  checkRateLimit,
  rateLimitResponse,
  RATE_LIMIT_CONFIG,
} from '@/lib/services/rateLimit';
import { normalizeEmail } from '@/lib/services/studentEmail';
import { ensureYearGroup } from '@/lib/services/yearGroups';

export const dynamic = 'force-dynamic';

const MAX_ATTEMPTS = 3;

export async function POST(request: Request) {
  try {
    const ip = clientIp(request.headers);

    // 1. IP rate limiting: Prevent distributed or script-based 6-digit code enumeration
    const ipCheck = await checkRateLimit({
      scope: 'auth:verify:ip',
      key: ip,
      limit: RATE_LIMIT_CONFIG.VERIFY_IP.limit,
      windowSeconds: RATE_LIMIT_CONFIG.VERIFY_IP.windowSeconds,
    });
    if (!ipCheck.allowed) {
      return rateLimitResponse(
        ipCheck.retryAfter,
        'محاولات تفعيل كثيرة جداً من هذا الجهاز. يرجى المحاولة لاحقاً.'
      );
    }

    const body = await request.json().catch(() => ({}));
    const { email, otp } = body;

    if (!email || !otp) {
      return NextResponse.json({ error: 'الإيميل وكود التفعيل مطلوبان' }, { status: 400 });
    }

    const trimmedEmail = normalizeEmail(email);
    const trimmedOtp = otp.toString().trim();

    // Only the newest code for this email is valid. Older codes are never accepted.
    const latest = await prisma.verificationToken.findFirst({
      where: { identifier: trimmedEmail },
      orderBy: { createdAt: 'desc' },
    });

    if (!latest) {
      return NextResponse.json({ error: 'كود التفعيل غير صحيح، برجاء التأكد من الكود المدخل' }, { status: 400 });
    }

    if (latest.expires < new Date()) {
      await prisma.verificationToken.delete({ where: { id: latest.id } });
      return NextResponse.json({ error: 'انتهت صلاحية الكود، برجاء طلب كود جديد' }, { status: 400 });
    }

    // Brute-force protection: a 6-digit code has only a million values.
    if (latest.attempts >= MAX_ATTEMPTS) {
      return rateLimitResponse(
        900,
        'محاولات كتير، برجاء طلب كود جديد'
      );
    }

    const tokenBuf = Buffer.from(latest.token, 'utf8');
    const otpBuf = Buffer.from(trimmedOtp, 'utf8');
    const otpMatches = tokenBuf.length === otpBuf.length && timingSafeEqual(tokenBuf, otpBuf);

    if (!otpMatches) {
      await prisma.verificationToken.updateMany({
        where: { id: latest.id, attempts: { lt: MAX_ATTEMPTS } },
        data: { attempts: { increment: 1 } },
      });
      return NextResponse.json({ error: 'كود التفعيل غير صحيح، برجاء التأكد من الكود المدخل' }, { status: 400 });
    }

    await prisma.$transaction([
      prisma.user.updateMany({ where: { email: trimmedEmail }, data: { isVerified: true } }),
      prisma.verificationToken.deleteMany({ where: { identifier: trimmedEmail } }),
    ]);

    // Put the student in the group chat for their year as soon as the account is active.
    const verifiedUser = await prisma.user.findUnique({ where: { email: trimmedEmail } });
    if (verifiedUser) {
      await ensureYearGroup(verifiedUser).catch((err) => console.error('Year group error:', err));
    }

    return NextResponse.json(
      {
        success: true,
        message: 'تم تفعيل الحساب بنجاح، يمكنك الآن تسجيل الدخول.',
        redirectUrl: '/auth/login?verified=true',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Verify OTP Error:', error);
    return NextResponse.json({ error: 'حدث خطأ أثناء تفعيل الحساب' }, { status: 500 });
  }
}
