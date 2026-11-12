// src/middleware.ts
import { NextResponse, type NextRequest } from 'next/server';

interface DecodedTokenPayload {
  userId?: string;
  email?: string;
  role?: string;
  userRole?: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN';
  exp?: number;
}

function parseJwtPayload(token: string): DecodedTokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Protect Doctor Portal routes (/doctor and /doctor/*)
  if (pathname.startsWith('/doctor')) {
    const authHeader = req.headers.get('authorization');
    let token = req.cookies.get('token')?.value || null;

    if (!token && authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    }

    // 1. Unauthenticated -> redirect to login with callback
    if (!token) {
      const loginUrl = new URL('/auth/login', req.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }

    // 2. Decode token payload
    const payload = parseJwtPayload(token);
    if (!payload || !payload.userId) {
      const loginUrl = new URL('/auth/login', req.url);
      loginUrl.searchParams.set('redirect', pathname);
      loginUrl.searchParams.set('error', 'session_expired');
      return NextResponse.redirect(loginUrl);
    }

    // Check expiration
    if (payload.exp && Date.now() >= payload.exp * 1000) {
      const loginUrl = new URL('/auth/login', req.url);
      loginUrl.searchParams.set('redirect', pathname);
      loginUrl.searchParams.set('error', 'token_expired');
      return NextResponse.redirect(loginUrl);
    }

    // 3. Role Authorization: Doctor Portal is strictly reserved for INSTRUCTOR or ADMIN
    if (payload.userRole !== 'INSTRUCTOR' && payload.userRole !== 'ADMIN') {
      // Forbidden for Student users -> redirect to home page with access-denied indicator
      const homeUrl = new URL('/', req.url);
      homeUrl.searchParams.set('denied', 'doctor_area_restricted');
      return NextResponse.redirect(homeUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/doctor/:path*'],
};
