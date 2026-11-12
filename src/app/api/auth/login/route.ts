// src/app/api/auth/login/route.ts
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/prisma';
import { signToken } from '@/lib/services/authService';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' },
        { status: 401 }
      );
    }

    const trimmedEmail = email.toLowerCase().trim();

    const user = await prisma.user.findUnique({
      where: { email: trimmedEmail },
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
    });

    // Timing attack prevention with dummy comparison
    const DUMMY_HASH = '$2a$10$wT9tUjM/YnUomk0oXUeL7.J5y3g6wF5U5U5U5U5U5U5U5U5U5U5U5';
    let isValid = false;

    if (user && user.password && password) {
      isValid = await bcrypt.compare(password, user.password);
    } else {
      await bcrypt.compare(password || 'dummyPassword', DUMMY_HASH);
    }

    if (!user || !isValid) {
      return NextResponse.json(
        {
          error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
        },
        { status: 401 }
      );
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

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      userRole: user.userRole,
    });

    const userSafe = { ...user };
    delete (userSafe as { password?: string | null }).password;

    const fullUserSafe = {
      ...userSafe,
      avatarUrl: userSafe.avatar || null,
      image: userSafe.avatar || null,
      avatarType: userSafe.avatarType,
    };

    const response = NextResponse.json({
      success: true,
      message: 'Login successful',
      token,
      user: fullUserSafe,
    });

    // Set HTTP-only cookie for secure browser sessions (30-day persistent session)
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