// src/app/api/auth/register/route.ts
import { randomInt } from 'crypto';
import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { sendMail } from '@/lib/services/mailer';
import prisma from '@/lib/prisma';
import { clientIp } from '@/lib/services/ipRisk';
import { AvatarType } from '@prisma/client';
import {
  checkRateLimit,
  rateLimitResponse,
  RATE_LIMIT_CONFIG,
} from '@/lib/services/rateLimit';
import { isUniversityEmail, normalizeEmail, roleForUniversityEmail } from '@/lib/services/studentEmail';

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
            resumeUrl: cvUrl || resumeUrl || existingUser.resumeUrl,
            socialLinks: socialLinks ?? existingUser.socialLinks,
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
    const finalCvUrl = cvUrl || resumeUrl || null;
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
        resumeUrl: finalCvUrl,
        socialLinks: socialLinks || null,
        avatarType: (avatarType === 'female' || avatarType === 'hijab' || avatarType === 'niqab')
          ? AvatarType.female
          : AvatarType.male,
        // Role assignment: All new registrations default strictly to STUDENT.
        // Instructor privileges cannot be obtained automatically.
        userRole: roleForUniversityEmail(trimmedEmail),
        isVerified: false,
        priorProjects: {
          create: (priorProjects || []).map((p: {
            title: string;
            desc?: string;
            skill?: string;
            emoji?: string;
            uploadDate?: string;
            fileUrl?: string;
          }) => ({
            title: p.title || 'Portfolio Project',
            desc: p.desc || 'Academic project uploaded during onboarding',
            skill: p.skill || 'General',
            emoji: p.emoji || '💼',
            uploadDate: p.uploadDate || new Date().toISOString().split('T')[0],
            source: 'registration',
            fileUrl: p.fileUrl || null,
          })),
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
            <h2>مرحباً ${newUser.name}!</h2>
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
