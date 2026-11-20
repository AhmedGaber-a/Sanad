// src/app/api/auth/register/route.ts
import { randomInt } from 'crypto';
import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { sendMail } from '@/lib/services/mailer';
import prisma from '@/lib/prisma';
import { clientIp } from '@/lib/services/ipRisk';
import { AvatarType, Prisma } from '@prisma/client';
import {
  checkRateLimit,
  rateLimitResponse,
  RATE_LIMIT_CONFIG,
} from '@/lib/services/rateLimit';
import { isUniversityEmail, normalizeEmail, roleForUniversityEmail } from '@/lib/services/studentEmail';
import { escapeHtml, sanitizeSafeUrl } from '@/lib/utils/sanitize';

export async function POST(request: Request) {
  try {
    const ip = clientIp(request.headers);

    // Rate Limiting (SEC-02): Prevent automated account creation spam by IP
    const ipCheck = await checkRateLimit({
      scope: 'auth:register:ip',
      key: ip,
      limit: RATE_LIMIT_CONFIG.REGISTER_IP.limit,
      windowSeconds: RATE_LIMIT_CONFIG.REGISTER_IP.windowSeconds,
    });
    if (!ipCheck.allowed) {
      return rateLimitResponse(
        ipCheck.retryAfter,
        'تم تجاوز عدد محاولات التسجيل المسموح بها من هذا الجهاز. برجاء المحاولة لاحقاً.'
      );
    }

    const body = await request.json().catch(() => ({}));
    const {
      name,
      fullName,
      email,
      password,
      college = 'Computer Science',
      academicYear = null,
      specialty = 'Computer Science & Software Systems',
      skills = [],
      languages = [],
      toolSkills = [],
      extraSkills = [],
      bio = '',
      cvUrl = '',
      resumeUrl = '',
      socialLinks = {},
      avatarType = 'male',
      priorProjects = [],
    } = body;

    // Security check: users cannot assign or elevate their userRole through registration requests
    if (body.userRole !== undefined && body.userRole !== 'STUDENT') {
      return NextResponse.json(
        { error: 'لا يمكن تحديد أو تعديل صلاحيات الحساب أثناء التسجيل' },
        { status: 403 }
      );
    }

    const trimmedEmail = normalizeEmail(email);

    // 1. Only student addresses. Same generic error as any other bad input, so the rule is not revealed.
    if (!isUniversityEmail(trimmedEmail)) {
      return NextResponse.json({ error: 'تعذر إتمام التسجيل. راجع البيانات وحاول تاني.' }, { status: 400 });
    }

    if (!password || password.length < 8) {
      return NextResponse.json(
        { error: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل' },
        { status: 400 }
      );
    }

    // Validate optional URL fields (F-22)
    const rawResume = cvUrl || resumeUrl || '';
    let safeResumeUrl: string | null = null;
    if (typeof rawResume === 'string' && rawResume.trim()) {
      safeResumeUrl = sanitizeSafeUrl(rawResume);
      if (!safeResumeUrl) {
        return NextResponse.json({ error: 'رابط السيرة الذاتية غير صالح' }, { status: 400 });
      }
    }

    let safeSocialLinks: Record<string, string> | null = null;
    if (socialLinks && typeof socialLinks === 'object' && !Array.isArray(socialLinks)) {
      const cleaned: Record<string, string> = {};
      for (const [k, v] of Object.entries(socialLinks as Record<string, unknown>)) {
        if (typeof v === 'string' && v.trim()) {
          const safe = sanitizeSafeUrl(v);
          if (!safe) {
            return NextResponse.json({ error: `رابط ${k} غير صالح` }, { status: 400 });
          }
          cleaned[k] = safe;
        }
      }
      safeSocialLinks = Object.keys(cleaned).length > 0 ? cleaned : null;
    }

    const safePriorProjects: Array<{
      title: string;
      desc: string;
      skill: string;
      emoji: string;
      uploadDate: string;
      source: string;
      fileUrl: string | null;
    }> = [];
    if (Array.isArray(priorProjects)) {
      for (const p of priorProjects.slice(0, 20)) {
        if (!p || typeof p !== 'object') continue;
        let safeFileUrl: string | null = null;
        if (typeof p.fileUrl === 'string' && p.fileUrl.trim()) {
          safeFileUrl = sanitizeSafeUrl(p.fileUrl);
          if (!safeFileUrl) {
            return NextResponse.json({ error: 'رابط ملف المشروع السابق غير صالح' }, { status: 400 });
          }
        }
        safePriorProjects.push({
          title: typeof p.title === 'string' && p.title.trim() ? p.title.trim().slice(0, 200) : 'Portfolio Project',
          desc: typeof p.desc === 'string' && p.desc.trim() ? p.desc.trim().slice(0, 2000) : 'Academic project uploaded during onboarding',
          skill: typeof p.skill === 'string' && p.skill.trim() ? p.skill.trim().slice(0, 100) : 'General',
          emoji: typeof p.emoji === 'string' && p.emoji.trim() ? p.emoji.trim().slice(0, 10) : '💼',
          uploadDate: typeof p.uploadDate === 'string' && p.uploadDate.trim() ? p.uploadDate.trim().slice(0, 30) : new Date().toISOString().split('T')[0],
          source: 'registration',
          fileUrl: safeFileUrl,
        });
      }
    }

    const uniformSuccessResponse = () =>
      NextResponse.json(
        {
          success: true,
          message: 'تم إنشاء الحساب بنجاح. برجاء مراجعة بريدك الجامعي لتفعيل الحساب.',
          redirectUrl: `/auth/verify?email=${encodeURIComponent(trimmedEmail)}`,
        },
        { status: 201 }
      );

    // 2. Ensure email is not already registered
    const existingUser = await prisma.user.findUnique({ where: { email: trimmedEmail } });
    if (existingUser) {
      if (existingUser.isVerified) {
        // Uniform answer: identical to a new sign-up, so the response does not reveal that the account already exists.
        return uniformSuccessResponse();
      } else {
        // Cooldown check (at most one code per minute) before burning hourly quota
        const lastToken = await prisma.verificationToken.findFirst({
          where: { identifier: trimmedEmail },
          orderBy: { createdAt: 'desc' },
        });
        if (lastToken && Date.now() - lastToken.createdAt.getTime() < RATE_LIMIT_CONFIG.REGISTER_EMAIL_COOLDOWN_SEC * 1000) {
          return uniformSuccessResponse();
        }

        // Hourly limit: a fresh code at most 5 per hour (prevents mail flooding)
        const emailCheck = await checkRateLimit({
          scope: 'auth:resend-otp:email',
          key: trimmedEmail,
          limit: RATE_LIMIT_CONFIG.RESEND_OTP_EMAIL.limit,
          windowSeconds: RATE_LIMIT_CONFIG.RESEND_OTP_EMAIL.windowSeconds,
        });
        if (!emailCheck.allowed) {
          return uniformSuccessResponse();
        }

        // Not verified yet: the owner of this email still has to confirm with the code below,
        // so the newest submission replaces the stale one (gender, year, college, password...).
        await prisma.user.update({
          where: { id: existingUser.id },
          data: {
            name: name || fullName?.split(' ')[0] || existingUser.name,
            fullName: fullName || existingUser.fullName,
            password: await bcrypt.hash(password, 10),
            college: college || existingUser.college,
            academicYear: Number.isInteger(academicYear) && academicYear >= 1 && academicYear <= 5 ? academicYear : existingUser.academicYear,
            specialty: specialty ?? existingUser.specialty,
            discipline: college || existingUser.discipline,
            skills: Array.isArray(skills) ? skills : existingUser.skills,
            languages: languages ?? existingUser.languages,
            toolSkills: toolSkills ?? existingUser.toolSkills,
            extraSkills: Array.isArray(extraSkills) ? extraSkills : existingUser.extraSkills,
            bio: bio ?? existingUser.bio,
            resumeUrl: safeResumeUrl || existingUser.resumeUrl,
            socialLinks: safeSocialLinks
              ? (safeSocialLinks as Prisma.InputJsonValue)
              : existingUser.socialLinks === null
                ? Prisma.JsonNull
                : (existingUser.socialLinks as Prisma.InputJsonValue),
            avatarType: (avatarType === 'female' || avatarType === 'hijab' || avatarType === 'niqab')
              ? AvatarType.female
              : AvatarType.male,
            userRole: 'STUDENT',
          },
        });

        // Clean old tokens and issue fresh OTP
        await prisma.verificationToken.deleteMany({ where: { identifier: trimmedEmail } });
        const otp = randomInt(100000, 1000000).toString();
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

        await prisma.verificationToken.create({
          data: { identifier: trimmedEmail, token: otp, expires: expiresAt },
        });

        try {
          await sendMail({
            to: trimmedEmail,
            subject: 'كود تفعيل حسابك في Elite Synergy',
            html: `
              <div dir="rtl" style="font-family: Arial, sans-serif; text-align: center; padding: 20px;">
                <h2>مرحباً بك مجدداً!</h2>
                <p>كود تفعيل حسابك في منصة Elite Synergy هو:</p>
                <h1 style="color: #4F46E5; letter-spacing: 6px; font-size: 32px;">${otp}</h1>
                <p>هذا الكود صالح لمدة 15 دقيقة فقط.</p>
              </div>
            `,
          });
        } catch (mailErr) {
          console.error('Failed to send verification email via Nodemailer:', mailErr);
        }

        return uniformSuccessResponse();
      }
    }

    // 3. Hash password and create unverified student
    const hashedPassword = await bcrypt.hash(password, 10);
    const displayName = name || fullName?.split(' ')[0] || 'Student';

    const newUser = await prisma.user.create({
      data: {
        name: displayName,
        fullName: fullName || displayName,
        email: trimmedEmail,
        password: hashedPassword,
        college,
        academicYear: Number.isInteger(academicYear) && academicYear >= 1 && academicYear <= 5 ? academicYear : null,
        specialty,
        discipline: college,
        skills: Array.isArray(skills) ? skills : [],
        languages: languages || null,
        toolSkills: toolSkills || null,
        extraSkills: Array.isArray(extraSkills) ? extraSkills : [],
        bio: bio || null,
        resumeUrl: safeResumeUrl,
        socialLinks: safeSocialLinks ? (safeSocialLinks as Prisma.InputJsonValue) : Prisma.JsonNull,
        avatarType: (avatarType === 'female' || avatarType === 'hijab' || avatarType === 'niqab')
          ? AvatarType.female
          : AvatarType.male,
        // Role assignment: All new registrations default strictly to STUDENT.
        // Instructor privileges cannot be obtained automatically.
        userRole: roleForUniversityEmail(trimmedEmail),
        isVerified: false,
        priorProjects: {
          create: safePriorProjects,
        },
      },
    });

    // 4. Generate 6-digit OTP (15-min expiry)
    const otp = randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.verificationToken.create({
      data: { identifier: trimmedEmail, token: otp, expires: expiresAt },
    });

    // 5. Send OTP via Nodemailer
    try {
      await sendMail({
        to: trimmedEmail,
        subject: 'كود تفعيل حسابك في Elite Synergy',
        html: `
          <div dir="rtl" style="font-family: Arial, sans-serif; text-align: center; padding: 20px;">
            <h2>مرحباً ${escapeHtml(newUser.name)}!</h2>
            <p>شكراً لتسجيلك في منصة Elite Synergy. كود التفعيل الخاص بك هو:</p>
            <h1 style="color: #4F46E5; letter-spacing: 6px; font-size: 32px;">${otp}</h1>
            <p>هذا الكود صالح لمدة 15 دقيقة فقط.</p>
          </div>
        `,
      });
    } catch (mailErr) {
      console.error('Failed to send verification email via Nodemailer:', mailErr);
    }

    return uniformSuccessResponse();
  } catch (error) {
    console.error('Registration Error:', error);
    return NextResponse.json({ error: 'حدث خطأ أثناء إنشاء الحساب' }, { status: 500 });
  }
}
