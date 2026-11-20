// src/app/api/auth/resend-otp/route.ts
import { randomInt } from 'crypto';
import { NextResponse } from 'next/server';
import { sendMail } from '@/lib/services/mailer';
import prisma from '@/lib/prisma';
import { clientIp } from '@/lib/services/ipRisk';
import {
  checkRateLimit,
  rateLimitResponse,
  RATE_LIMIT_CONFIG,
} from '@/lib/services/rateLimit';
import {
  isUniversityEmail,
  normalizeEmail,
  GENERIC_CODE_MESSAGE,
} from '@/lib/services/studentEmail';
import { escapeHtml } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const ip = clientIp(request.headers);

    // 1. IP-based rate limiting: Prevents email bombing / DoS by automated scripts iterating emails
    const ipCheck = await checkRateLimit({
      scope: 'auth:resend-otp:ip',
      key: ip,
      limit: RATE_LIMIT_CONFIG.RESEND_OTP_IP.limit,
      windowSeconds: RATE_LIMIT_CONFIG.RESEND_OTP_IP.windowSeconds,
    });
    if (!ipCheck.allowed) {
      return rateLimitResponse(
        ipCheck.retryAfter,
        'تم تجاوز الحد الأقصى لطلبات إعادة الإرسال من هذا الجهاز. يرجى المحاولة لاحقاً.'
      );
    }

    const body = await request.json().catch(() => ({}));
    const { email } = body;

    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'البريد الإلكتروني مطلوب' }, { status: 400 });
    }

    const trimmedEmail = normalizeEmail(email);
    const genericOk = () => NextResponse.json({ success: true, message: GENERIC_CODE_MESSAGE });

    // Non-student addresses and unknown/verified accounts get the same answer and no email.
    if (!isUniversityEmail(trimmedEmail)) return genericOk();

    const user = await prisma.user.findUnique({
      where: { email: trimmedEmail },
    });

    if (!user || user.isVerified) return genericOk();

    // 2. Cooldown check: a new code can only be requested once every 60 seconds per email.
    // Checked BEFORE consuming hourly quota so rapid double-clicks do NOT burn the student's 5/hr allowance.
    let latest = null;
    try {
      latest = await prisma.verificationToken.findFirst({
        where: { identifier: trimmedEmail },
        orderBy: { createdAt: 'desc' },
      });
    } catch {}

    if (latest && Date.now() - latest.createdAt.getTime() < RATE_LIMIT_CONFIG.RESEND_OTP_COOLDOWN_SEC * 1000) {
      return genericOk();
    }

    // 3. Per-email hourly rate limiting: Prevents distributed multi-IP attacks targeting one student's inbox
    const emailCheck = await checkRateLimit({
      scope: 'auth:resend-otp:email',
      key: trimmedEmail,
      limit: RATE_LIMIT_CONFIG.RESEND_OTP_EMAIL.limit,
      windowSeconds: RATE_LIMIT_CONFIG.RESEND_OTP_EMAIL.windowSeconds,
    });
    if (!emailCheck.allowed) {
      // Return non-revealing generic message without sending email, protecting inbox and SMTP quotas
      return genericOk();
    }

    // Delete existing tokens for this email
    await prisma.verificationToken.deleteMany({
      where: { identifier: trimmedEmail },
    });

    // Generate new OTP (15-min expiry)
    const otp = randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.verificationToken.create({
      data: {
        identifier: trimmedEmail,
        token: otp,
        expires: expiresAt,
      },
    });

    // Send via Nodemailer using EMAIL_USER and EMAIL_PASS
    try {
      await sendMail({
        to: trimmedEmail,
        subject: 'كود تفعيل حسابك الجديد في Elite Synergy',
        html: `
          <div dir="rtl" style="font-family: Arial, sans-serif; text-align: center; padding: 20px;">
            <h2>مرحباً ${escapeHtml(user.name)}!</h2>
            <p>طلبك لكود تفعيل جديد في منصة Elite Synergy. الكود الخاص بك هو:</p>
            <h1 style="color: #4F46E5; letter-spacing: 6px; font-size: 32px;">${otp}</h1>
            <p>هذا الكود صالح لمدة 15 دقيقة فقط.</p>
          </div>
        `,
      });
    } catch (mailErr) {
      console.error('Failed to resend verification email via Nodemailer:', mailErr);
    }

    return genericOk();
  } catch (error) {
    console.error('Resend OTP Error:', error);
    return NextResponse.json({ error: 'حدث خطأ أثناء إعادة إرسال الكود' }, { status: 500 });
  }
}
