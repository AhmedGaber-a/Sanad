// src/lib/services/authService.ts
import jwt from 'jsonwebtoken';
import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';

/**
 * The secret MUST come from the environment. There is intentionally no
 * hardcoded fallback: a public fallback would let anyone forge valid tokens.
 */
function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not set');
  }
  return secret;
}
const JWT_EXPIRES_IN = '30d';

export interface TokenPayload {
  userId: string;
  email: string;
  role: string;
  userRole?: 'STUDENT' | 'INSTRUCTOR';
  /** User.tokenVersion at sign-in. Tokens issued before a password reset carry an older value. */
  tv?: number;
}

/**
 * Sign a JWT token for an authenticated user
 */
export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: JWT_EXPIRES_IN });
}

/**
 * Verify and decode a JWT token
 */
export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, getJwtSecret()) as TokenPayload;
  } catch {
    return null;
  }
}

function readToken(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }
  return req.cookies.get('token')?.value || null;
}

/**
 * Returns the user id from a valid token WITHOUT checking the database.
 * Prefer getAuthUser for anything that reads or writes user data: it also
 * rejects tokens revoked by a password reset.
 */
export function getAuthUserId(req: NextRequest): string | null {
  const token = readToken(req);
  if (!token) {
    return null;
  }
  const payload = verifyToken(token);
  return payload?.userId || null;
}

/**
 * Extracts and verifies the authenticated user from an incoming Next.js API Request
 * Supports 'Authorization: Bearer <token>' header or HTTP-only 'token' cookie.
 * Returns null if not authenticated or if the token was revoked.
 */
export async function getAuthUser(req: NextRequest) {
  const token = readToken(req);
  if (!token) {
    return null;
  }
  const payload = verifyToken(token);
  if (!payload?.userId) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
  });
  if (!user) {
    return null;
  }
  // Tokens issued before tokenVersion existed have no `tv`, which counts as 0.
  if ((payload.tv ?? 0) !== user.tokenVersion) {
    return null;
  }
  return user;
}
