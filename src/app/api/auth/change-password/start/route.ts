// src/app/api/auth/change-password/start/route.ts
// First step of a forced password change (doctor first login). Checks the temporary password,
// then emails a 6-digit code. The code is confirmed through /api/auth/reset, which sets the new password.
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/prisma';
import { sendMail } from '@/lib/services/mailer';
import { clientIp } from '@/lib/services/ipRisk';
import { checkRateLimit, rateLimitResponse, RATE_LIMIT_CONFIG } from '@/lib/services/rateLimit';
import { isLoginAllowed, normalizeEmail, GENERIC_AUTH_ERROR } from '@/lib/services/studentEmail';
import {
  RESET_COOLDOWN_MS, RESET_CODE_TTL_MS, hashCode, newResetCode, resetIdentifier,
} from '@/lib/services/resetCodes';
import { escapeHtml } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const ip = clientIp(req.headers);
    const ipCheck = await checkRateLimit({
      scope: 'auth:changepw:ip',
      key: ip,
      limit: RATE_LIMIT_CONFIG.FORGOT_IP.limit,
      windowSeconds: RATE_LIMIT_CONFIG.FORGOT_IP.windowSeconds,
    });
    if (!ipCheck.allowed) {
      return rateLimitResponse(ipCheck.retryAfter, 'محاولات كثيرة من جهازك، حاول لاحقاً.');
    }

    const body = await req.json().catch(() => ({}));
    const email = normalizeEmail(typeof body.email === 'string' ? body.email : '');
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    if (!email || !isLoginAllowed(email) || !currentPassword) {
      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isVerified || !user.mustChangePassword || !user.password) {
      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
    }

    const ok = await bcrypt.compare(currentPassword, user.password);
    if (!ok) {
      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
    }

    // One code per minute.
    const latest = await prisma.verificationToken.findFirst({
      where: { identifier: resetIdentifier(email) },
      orderBy: { createdAt: 'desc' },
    });
    if (latest && Date.now() - latest.createdAt.getTime() < RESET_COOLDOWN_MS) {
      return NextResponse.json({ success: true, message: 'الكود اتبعت قبل كده، استنى دقيقة وحاول تاني.' });
    }

    const emailCheck = await checkRateLimit({
      scope: 'auth:changepw:email',
      key: email,
      limit: RATE_LIMIT_CONFIG.FORGOT_EMAIL_LIMIT.limit,
      windowSeconds: RATE_LIMIT_CONFIG.FORGOT_EMAIL_LIMIT.windowSeconds,
    });
    if (!emailCheck.allowed) {
      return NextResponse.json({ success: true, message: 'تم إرسال الكود على بريدك الجامعي.' });
    }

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
        subject: 'كود تأكيد تغيير كلمة المرور في Elite Synergy',
        html: `
          <div dir="rtl" style="font-family: Arial, sans-serif; text-align: center; padding: 20px;">
            <h2>مرحباً ${escapeHtml(user.name)}!</h2>
            <p>عشان تكمل تغيير كلمة المرور، اكتب الكود ده في الموقع:</p>
            <h1 style="color: #4F46E5; letter-spacing: 6px; font-size: 32px;">${code}</h1>
            <p>الكود صالح 10 دقايق.</p>
            <p>لو ماطلبتش الكود ده تجاهل الرسالة.</p>
          </div>
        `,
      });
    } catch (mailErr) {
      console.error('Change-password mail failed:', mailErr instanceof Error ? mailErr.message : 'unknown');
    }

    return NextResponse.json({ success: true, message: 'تم إرسال الكود على بريدك الجامعي.' });
  } catch (error) {
    console.error('Change password start error:', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ error: 'حدث خطأ في الخادم' }, { status: 500 });
  }
}
