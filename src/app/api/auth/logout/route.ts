// src/app/api/auth/logout/route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  // Server-side session revocation: bump tokenVersion so any stolen/copied JWT immediately stops working.
  try {
    const authUser = await getAuthUser(req, { allowMustChangePassword: true });
    if (authUser) {
      await prisma.user.update({
        where: { id: authUser.id },
        data: { tokenVersion: { increment: 1 } },
      });
    }
  } catch (err) {
    console.error('Logout tokenVersion revocation failed:', err);
  }

  const response = NextResponse.json(
    {
      success: true,
      message: 'Logged out successfully',
    },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );

  // Clear HTTP-only session cookie
  response.cookies.set('token', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
    expires: new Date(0),
  });

  return response;
}
