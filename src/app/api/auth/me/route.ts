// src/app/api/auth/me/route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';

export const dynamic = 'force-dynamic';

const YEAR_REMINDER_TITLE = 'سجّل سنتك الدراسية';

export async function GET(req: NextRequest) {
  try {
    // Verifies the token AND that it was not revoked by a password reset or logout.
    const viewer = await getAuthUser(req, { allowMustChangePassword: true });

    if (!viewer) {
      return NextResponse.json({ user: null }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } });
    }

    const fullUser = await prisma.user.findUnique({
      where: { id: viewer.id },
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

    if (!fullUser) {
      return NextResponse.json({ user: null }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } });
    }

    // Students without a year get ONE reminder notification (guarded by title, so it never repeats).
    if (fullUser.userRole === 'STUDENT' && fullUser.academicYear === null) {
      const alreadyNotified = await prisma.notification.findFirst({
        where: { userId: fullUser.id, title: YEAR_REMINDER_TITLE },
        select: { id: true },
      });
      if (!alreadyNotified) {
        await prisma.notification.create({
          data: {
            userId: fullUser.id,
            category: 'community',
            title: YEAR_REMINDER_TITLE,
            message: 'سجّل سنتك الدراسية في البروفايل عشان تشوف محتوى سنتك.',
            messageAr: 'سجّل سنتك الدراسية في البروفايل عشان تشوف محتوى سنتك.',
            actionUrl: '/profile#year',
          },
        });
      }
    }

    const userSafe = { ...fullUser };
    delete (userSafe as { password?: string | null }).password;

    return NextResponse.json(
      {
        user: {
          ...userSafe,
          avatarUrl: userSafe.avatar || null,
          image: userSafe.avatar || null,
          avatarType: userSafe.avatarType,
        },
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    console.error('Error in /api/auth/me:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
