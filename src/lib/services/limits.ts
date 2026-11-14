// src/lib/services/limits.ts
import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import prisma from '@/lib/prisma';

export const hourAgo = () => new Date(Date.now() - 60 * 60 * 1000);

export const tooMany = (msg: string) => NextResponse.json({ error: msg }, { status: 429 });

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
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(label)), ms);
    promise.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e) => { clearTimeout(timer); reject(e); }
    );
  });
}
