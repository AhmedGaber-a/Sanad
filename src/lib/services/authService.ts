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

export type UserRole = 'STUDENT' | 'INSTRUCTOR';

export interface TokenPayload {
  userId: string;
  email: string;
  userRole: UserRole;
  /** Legacy mirror claim for consumers inspecting payload.role */
  role: UserRole;
  /** User.tokenVersion at sign-in. Tokens issued before a password reset carry an older value. */
  tv?: number;
}

/**
 * Sign a JWT token for an authenticated user with a verified system userRole.
 */
export function signToken(payload: {
  userId: string;
  email: string;
  userRole?: string;
  role?: string;
  tv?: number;
}): string {
  if (!payload.userId || typeof payload.userId !== 'string' || !payload.userId.trim()) {
    throw new Error('Cannot sign token without a valid userId');
  }
  if (!payload.email || typeof payload.email !== 'string' || !payload.email.trim()) {
    throw new Error('Cannot sign token without a valid email');
  }

  const normalizeRole = (role?: string): UserRole | null => {
    if (!role || typeof role !== 'string') return null;
    const upper = role.trim().toUpperCase();
    if (upper === 'STUDENT' || upper === 'INSTRUCTOR') return upper;
    return null;
  };

  const userRoleNorm = normalizeRole(payload.userRole);
  const roleNorm = normalizeRole(payload.role);

  if (payload.userRole && !userRoleNorm) {
    throw new Error(`Cannot sign token with invalid or unsupported role: ${payload.userRole}`);
  }
  if (payload.role && !roleNorm) {
    throw new Error(`Cannot sign token with invalid or unsupported role: ${payload.role}`);
  }
  if (userRoleNorm && roleNorm && userRoleNorm !== roleNorm) {
    throw new Error(`Cannot sign token with conflicting roles: userRole=${payload.userRole}, role=${payload.role}`);
  }

  const role: UserRole | null = userRoleNorm || roleNorm;
  if (!role) {
    throw new Error('Cannot sign token without a valid role (STUDENT or INSTRUCTOR)');
  }

  const tokenPayload: TokenPayload = {
    userId: payload.userId,
    email: payload.email,
    userRole: role,
    role: role,
    tv: payload.tv,
  };
  return jwt.sign(tokenPayload, getJwtSecret(), { expiresIn: JWT_EXPIRES_IN });
}

/**
 * Verify and decode a JWT token.
 * Rejects missing, invalid, unsupported, or conflicting role claims.
 * Normalizes valid roles to 'STUDENT' | 'INSTRUCTOR'.
 */
export function verifyToken(token: string): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as Record<string, unknown>;
    if (!decoded || typeof decoded !== 'object') {
      return null;
    }
    const userId = decoded.userId;
    const email = decoded.email;
    if (typeof userId !== 'string' || !userId.trim()) {
      return null;
    }
    if (typeof email !== 'string' || !email.trim()) {
      return null;
    }

    const normalizeRole = (role: unknown): UserRole | null => {
      if (typeof role !== 'string') return null;
      const upper = role.trim().toUpperCase();
      if (upper === 'STUDENT' || upper === 'INSTRUCTOR') return upper;
      return null;
    };

    const hasUserRole = 'userRole' in decoded && decoded.userRole !== undefined && decoded.userRole !== null;
    const hasRole = 'role' in decoded && decoded.role !== undefined && decoded.role !== null;

    // Reject token if neither role claim is present
    if (!hasUserRole && !hasRole) {
      return null;
    }

    let resolvedUserRole: UserRole | null = null;
    let resolvedRole: UserRole | null = null;

    if (hasUserRole) {
      resolvedUserRole = normalizeRole(decoded.userRole);
      // userRole claim is present but invalid, unparsable, or unsupported (e.g. 'ADMIN', 123, 'SUPERUSER')
      if (!resolvedUserRole) {
        return null;
      }
    }

    if (hasRole) {
      resolvedRole = normalizeRole(decoded.role);
      // role claim is present but invalid or unsupported (e.g. 'Cloud Architect', 'ADMIN')
      if (!resolvedRole) {
        return null;
      }
    }

    // If both claims are present, they MUST agree
    if (resolvedUserRole && resolvedRole && resolvedUserRole !== resolvedRole) {
      return null;
    }

    const finalRole: UserRole = resolvedUserRole || resolvedRole!;

    return {
      userId,
      email,
      userRole: finalRole,
      role: finalRole,
      tv: typeof decoded.tv === 'number' ? decoded.tv : undefined,
    };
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

export interface GetAuthUserOptions {
  /** Allow users with mustChangePassword=true (strictly for logout, /me, change-password, or requireInstructor 403 handling). */
  allowMustChangePassword?: boolean;
  /** Allow unverified users (default false). */
  allowUnverified?: boolean;
}

/**
 * Extracts and verifies the authenticated user from an incoming Next.js API Request
 * Supports 'Authorization: Bearer <token>' header or HTTP-only 'token' cookie.
 * Returns null if not authenticated, revoked, unverified, or blocked by mustChangePassword.
 */
export async function getAuthUser(req: NextRequest, options?: GetAuthUserOptions) {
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
  // Server-side identity validation: token claim MUST match the actual database userRole.
  // Protects against role changes during active sessions or mismatched claims.
  if (payload.userRole !== user.userRole) {
    return null;
  }
  // Reject explicitly unverified accounts on protected endpoints
  if (user.isVerified === false && !options?.allowUnverified) {
    return null;
  }
  // Reject accounts required to rotate their temporary password unless the route handles it explicitly
  if (user.mustChangePassword === true && !options?.allowMustChangePassword) {
    return null;
  }
  return user;
}
