// src/lib/services/rateLimit.ts
// Unified rate-limiting engine providing distributed multi-instance protection
// via PostgreSQL (Prisma VerificationToken store) with an in-memory sliding window cache.
import { randomUUID } from 'crypto';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { normalizeEmail } from '@/lib/services/studentEmail';
import { extractClientIp } from './clientIp';

export { extractClientIp };

export interface RateLimitOptions {
  scope: string;            // Rate limit bucket/scope (e.g. 'auth:resend-otp:ip', 'ai:user')
  key: string;              // Target identifier (IP, email, or user ID)
  limit: number;            // Maximum requests allowed within window
  windowSeconds: number;    // Time window in seconds
  cost?: number;            // Number of tokens consumed (default 1; 0 means check only without consuming)
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfter: number;       // Seconds until the client may retry (minimum 1s when not allowed)
  resetAt: Date;
}

// In-memory sliding log cache: scope:key -> array of millisecond timestamps (bounded to prevent OOM DoS)
const MAX_MEMORY_ENTRIES = 10_000;
const memoryStore = new Map<string, number[]>();

function setMemoryEntry(key: string, value: number[]): void {
  if (!memoryStore.has(key) && memoryStore.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryStore.keys().next().value;
    if (oldestKey !== undefined) memoryStore.delete(oldestKey);
  }
  memoryStore.set(key, value);
}

/**
 * Resets the in-memory rate limit store. Useful for testing.
 */
export function clearRateLimits(): void {
  memoryStore.clear();
}

// IP extraction helper is shared via ./clientIp so Edge middleware never bundles crypto/Prisma.

/**
 * Normalizes any rate limit identifier (email, IP, userId) to avoid bypasses
 * via casing, leading/trailing whitespace, or null-byte injections.
 */
export function normalizeIdentifier(identifier: string, isEmail = false): string {
  if (!identifier) return 'unknown';
  const cleaned = identifier.replace(/\0/g, '').trim();
  if (isEmail) {
    return normalizeEmail(cleaned);
  }
  return cleaned.toLowerCase();
}

/**
 * Core sliding-window rate limit checker.
 * Checks and records consumption atomically.
 * Works across server instances via PostgreSQL when database is configured,
 * and maintains an in-memory sliding window for sub-millisecond filtering and zero-DB environments.
 * Prevents TOCTOU race conditions by optimistically reserving memory slots before any async yields.
 */
export async function checkRateLimit(options: RateLimitOptions): Promise<RateLimitResult> {
  const { scope, key, limit, windowSeconds, cost = 1 } = options;
  const isEmailScope = scope.includes('email') || scope.includes('user');
  const normalizedKey = normalizeIdentifier(key, isEmailScope);
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const windowStart = new Date(now - windowMs);
  const resetAt = new Date(now + windowMs);
  const storeKey = `${scope}:${normalizedKey}`;

  // 1. Process in-memory sliding log
  let timestamps = memoryStore.get(storeKey) || [];
  // Prune timestamps outside current window
  timestamps = timestamps.filter((t) => t > now - windowMs);

  const memCount = timestamps.length;
  // If cost === 0 (check only), we require memCount < limit to be allowed.
  // If cost > 0, we require memCount + cost <= limit.
  const isOverMemLimit = cost > 0 ? (memCount + cost > limit) : (memCount >= limit);

  if (isOverMemLimit) {
    const oldest = timestamps[0] || (now - windowMs);
    const retryAfter = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    setMemoryEntry(storeKey, timestamps);
    return {
      allowed: false,
      limit,
      remaining: 0,
      retryAfter,
      resetAt: new Date(oldest + windowMs),
    };
  }

  // Optimistically reserve slots in memory BEFORE any async yield.
  // This guarantees that concurrent requests in the same Node process cannot bypass limits
  // during async database latency (eliminates TOCTOU race window).
  if (cost > 0) {
    for (let i = 0; i < cost; i++) {
      timestamps.push(now);
    }
    setMemoryEntry(storeKey, timestamps);
  }

  // 2. Distributed shared storage via PostgreSQL (Prisma VerificationToken)
  // If database is configured and accessible, record and count centrally across instances.
  if (process.env.DATABASE_URL) {
    try {
      const dbIdentifier = `rl:${scope}:${normalizedKey}`;

      // Opportunistic cleanup: remove expired tokens for this rate limit key
      await prisma.verificationToken.deleteMany({
        where: {
          identifier: dbIdentifier,
          expires: { lt: new Date() },
        },
      }).catch(() => {});

      // Query active usage within window
      const dbCount = await prisma.verificationToken.count({
        where: {
          identifier: dbIdentifier,
          createdAt: { gte: windowStart },
        },
      });

      const isOverDbLimit = cost > 0 ? (dbCount + cost > limit) : (dbCount >= limit);

      if (isOverDbLimit) {
        // Rollback optimistic in-memory reservation if another instance exhausted quota
        if (cost > 0) {
          const current = memoryStore.get(storeKey) || [];
          memoryStore.set(storeKey, current.slice(0, Math.max(0, current.length - cost)));
        }

        // Find oldest active entry to calculate exact safe Retry-After
        const oldestEntry = await prisma.verificationToken.findFirst({
          where: {
            identifier: dbIdentifier,
            createdAt: { gte: windowStart },
          },
          orderBy: { createdAt: 'asc' },
          select: { createdAt: true },
        });

        const oldestTime = oldestEntry ? oldestEntry.createdAt.getTime() : (now - windowMs);
        const retryAfter = Math.max(1, Math.ceil((oldestTime + windowMs - now) / 1000));

        return {
          allowed: false,
          limit,
          remaining: 0,
          retryAfter,
          resetAt: new Date(oldestTime + windowMs),
        };
      }

      // Record token slot reservation in database across instances
      if (cost > 0) {
        for (let i = 0; i < cost; i++) {
          await prisma.verificationToken.create({
            data: {
              identifier: dbIdentifier,
              token: `rl-${randomUUID()}`,
              expires: resetAt,
            },
          });
        }
      }
    } catch {
      // In offline / test environments without active DB, fallback silently to in-memory sliding window
    }
  }

  const currentCount = memoryStore.get(storeKey)?.length || 0;
  const remaining = Math.max(0, limit - currentCount);
  return {
    allowed: true,
    limit,
    remaining,
    retryAfter: 0,
    resetAt,
  };
}

/**
 * Checks whether an identifier is currently rate limited without consuming any quota tokens.
 */
export async function isRateLimited(options: Omit<RateLimitOptions, 'cost'>): Promise<RateLimitResult> {
  return checkRateLimit({ ...options, cost: 0 });
}

/**
 * Records a single consumption hit for an identifier (e.g. after a failed authentication attempt).
 */
export async function recordRateLimitHit(options: Omit<RateLimitOptions, 'cost'>): Promise<RateLimitResult> {
  return checkRateLimit({ ...options, cost: 1 });
}

/**
 * Creates a standardized HTTP 429 Too Many Requests response with
 * safe Retry-After header and localized error message.
 */
export function rateLimitResponse(
  retryAfterSeconds: number,
  message = 'تم تجاوز الحد المسموح من الطلبات. يرجى المحاولة لاحقاً.'
): NextResponse {
  const safeSeconds = Math.max(1, Math.ceil(retryAfterSeconds));
  return NextResponse.json(
    {
      error: message,
      retryAfter: safeSeconds,
    },
    {
      status: 429,
      headers: {
        'Retry-After': String(safeSeconds),
      },
    }
  );
}

// Rate limiting preset constants
export const RATE_LIMIT_CONFIG = {
  // Authentication & OTP protection
  RESEND_OTP_IP: { limit: 10, windowSeconds: 3600 },        // Max 10 OTP resends per IP/hr
  RESEND_OTP_EMAIL: { limit: 5, windowSeconds: 3600 },      // Max 5 OTP resends per target email/hr (prevents bombing)
  RESEND_OTP_COOLDOWN_SEC: 60,                              // 60-second cooldown per target email
  REGISTER_IP: { limit: 10, windowSeconds: 3600 },          // Max 10 account creations per IP/hr
  REGISTER_EMAIL_COOLDOWN_SEC: 60,                          // 60-second cooldown for re-registering unverified
  LOGIN_IP_FLOOD: { limit: 60, windowSeconds: 60 },         // Max 60 login requests per IP/min (anti-DDoS / CPU exhaustion)
  LOGIN_IP_FAIL: { limit: 15, windowSeconds: 900 },         // Max 15 failed logins per IP/15min (credential stuffing defense)
  LOGIN_ACCOUNT_LOCK_ATTEMPTS: 5,                           // Consecutive fails before locking user account
  LOGIN_ACCOUNT_LOCK_MINUTES: 15,                           // Lock duration (15 min)
  LOGIN_PAIR_FAIL: { limit: 3, windowSeconds: 900 },        // Max 3 failed attempts per (email, ip)/15min
  FORGOT_IP: { limit: 10, windowSeconds: 3600 },            // Max 10 forgot requests per IP/hr
  FORGOT_EMAIL_LIMIT: { limit: 5, windowSeconds: 3600 },    // Max 5 forgot requests per email/hr
  RESET_IP: { limit: 30, windowSeconds: 3600 },             // Max 30 reset password attempts per IP/hr
  VERIFY_IP: { limit: 20, windowSeconds: 3600 },            // Max 20 OTP verification guesses per IP/hr

  // AI Operation protection
  AI_USER: { limit: 15, windowSeconds: 3600 },              // Max 15 AI requests per user/hr
  AI_IP: { limit: 30, windowSeconds: 3600 },                // Max 30 AI requests per IP/hr
} as const;
