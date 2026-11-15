import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import prisma from '@/lib/prisma';

export const hourAgo = () => new Date(Date.now() - 60 * 60 * 1000);

export const tooMany = (msg: string, retryAfterSeconds: number = 60) => {
  const safeSeconds = Math.max(1, Math.ceil(retryAfterSeconds));
  return NextResponse.json(
    { error: msg, retryAfter: safeSeconds },
    { status: 429, headers: { 'Retry-After': String(safeSeconds) } }
  );
};

// Per-user/key hourly rate limiter using VerificationToken rows so no extra table is needed
export async function checkRateLimit(key: string, maxPerHour: number): Promise<boolean> {
  const count = await prisma.verificationToken.count({
    where: { identifier: key, createdAt: { gte: hourAgo() } },
  });
  if (count >= maxPerHour) return false;
  await prisma.verificationToken.create({
    data: {
      identifier: key,
      token: `rl-${randomUUID()}`,
      expires: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  return true;
}

// Stops waiting on a slow external service instead of hanging the request.
export function withTimeout<T>(promise: Promise<T>, ms: number, label = 'timeout'): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
