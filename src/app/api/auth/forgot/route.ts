// src/app/api/auth/forgot/route.ts
// Sends a 6-digit reset code ONLY to existing, verified, student-domain accounts.
// Every path returns the same answer, so nobody can tell whether an account exists.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { sendMail } from '@/lib/services/mailer';
import { clientIp } from '@/lib/services/ipRisk';
import {
  checkRateLimit,
  rateLimitResponse,
  RATE_LIMIT_CONFIG,
} from '@/lib/services/rateLimit';
import { isLoginAllowed, normalizeEmail } from '@/lib/services/studentEmail';
import {
  RESET_COOLDOWN_MS, RESET_CODE_TTL_MS, hashCode, newResetCode, resetIdentifier,
} from '@/lib/services/resetCodes';
import { escapeHtml } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

const GENERIC_MESSAGE = 'لو البريد مسجل عندنا، هيوصلك كود على الإيميل خلال دقايق.';
const generic = () => NextResponse.json({ success: true, message: GENERIC_MESSAGE });

export async function POST(req: NextRequest) {
  try {
    const ip = clientIp(req.headers);

    // 1. Per-IP rate limit: 10 requests an hour. Over the limit, return HTTP 429 with Retry-After
    const ipCheck = await checkRateLimit({
      scope: 'auth:forgot:ip',
      key: ip,
      limit: RATE_LIMIT_CONFIG.FORGOT_IP.limit,
      windowSeconds: RATE_LIMIT_CONFIG.FORGOT_IP.windowSeconds,
    });
    if (!ipCheck.allowed) {
      return rateLimitResponse(
        ipCheck.retryAfter,
        'محاولات استعادة كلمة المرور كثيرة جداً من هذا الجهاز. برجاء المحاولة لاحقاً.'
      );
    }

    const body = await req.json().catch(() => ({}));
    const email = normalizeEmail(body.email);

    if (!email || !isLoginAllowed(email)) return generic();

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isVerified) return generic();

    // 2. Cooldown check: at most one code per minute per email.
    // Checked BEFORE consuming hourly quota so rapid clicks do NOT exhaust the student's 5/hr quota.
    let latest = null;
    try {
      latest = await prisma.verificationToken.findFirst({
        where: { identifier: resetIdentifier(email) },
        orderBy: { createdAt: 'desc' },
      });
    } catch {}

    if (latest && Date.now() - latest.createdAt.getTime() < RESET_COOLDOWN_MS) return generic();

    // 3. Per-email rate limit: Max 5 reset requests per hour per email (prevents email bombing across multiple IPs)
    const emailCheck = await checkRateLimit({
      scope: 'auth:forgot:email',
      key: email,
      limit: RATE_LIMIT_CONFIG.FORGOT_EMAIL_LIMIT.limit,
      windowSeconds: RATE_LIMIT_CONFIG.FORGOT_EMAIL_LIMIT.windowSeconds,
    });
    if (!emailCheck.allowed) {
      // Return non-revealing generic answer without sending mail
      return generic();
    }

    // Replace older codes so only the newest one can be used.
    await prisma.verificationToken.deleteMany({ where: { identifier: resetIdentifier(email) } });

    const code = newResetCode();
    await prisma.verificationToken.create({
      data: {
        identifier: resetIdentifier(email),
        token: hashCode(email, code),
        expires: new Date(Date.now() + RESET_CODE_TTL_MS),
      },
    });

    try {
      await sendMail({
        to: email,
        subject: 'كود استعادة كلمة المرور في Elite Synergy',
        html: `
          <div dir="rtl" style="font-family: Arial, sans-serif; text-align: center; padding: 20px;">
            <h2>مرحباً ${escapeHtml(user.name)}!</h2>
            <p>طلبت تعيين كلمة مرور جديدة. الكود هو:</p>
            <h1 style="color: #4F46E5; letter-spacing: 6px; font-size: 32px;">${code}</h1>
            <p>الكود صالح 10 دقايق.</p>
            <p>لو ماطلبتش الكود ده تجاهل الرسالة.</p>
          </div>
        `,
      });
    } catch (mailErr) {
      // The code is never logged; only the failure is.
      console.error('Forgot-password mail failed:', mailErr instanceof Error ? mailErr.message : 'unknown');
    }

    return generic();
  } catch (error) {
    console.error('Forgot password error:', error instanceof Error ? error.message : 'unknown');
    return generic();
  }
}
