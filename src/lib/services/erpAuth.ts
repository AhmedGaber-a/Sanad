// src/lib/services/erpAuth.ts
// Secure authentication layer for Company ERP integration (F-09, F-11).
// Supports:
//  1. Cryptographic M2M HMAC-SHA256 authentication (with secondary secret rotation).
//  2. Replay defense: 5-minute timestamp window + atomic nonce persistence (DB-backed in production, bounded memory in test).
//  3. Human staff session tokens via Bearer JWT with immediate DB active-status checks.
//  4. Static x-erp-key is NEVER accepted by default or on mutating endpoints.
import { NextRequest } from 'next/server';
import { createHmac, createHash, timingSafeEqual } from 'crypto';
import jwt from 'jsonwebtoken';
import prisma from '@/lib/prisma';

export const ERP_TOKEN_TTL = '8h';
export const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000; // 5 minutes
const MAX_MEMORY_NONCES = 10_000;
const TIMESTAMP_PATTERN = /^\d{10,16}$/;

// Bounded in-memory nonce cache (used in test/local fallback when DB nonce table is unavailable)
const seenNonces = new Map<string, number>();

export function checkAndRecordNonce(nonce: string, now: number = Date.now()): boolean {
  const trimmed = typeof nonce === 'string' ? nonce.trim() : '';
  if (!trimmed || trimmed.length > 128) return false;

  // Prune expired entries first
  for (const [key, exp] of seenNonces.entries()) {
    if (exp <= now) seenNonces.delete(key);
  }
  if (seenNonces.has(trimmed)) {
    return false; // Replay attack detected via duplicate nonce
  }
  // Enforce hard memory cap to prevent DoS exhaustion
  if (seenNonces.size >= MAX_MEMORY_NONCES) {
    const oldestKey = seenNonces.keys().next().value;
    if (oldestKey !== undefined) seenNonces.delete(oldestKey);
  }
  seenNonces.set(trimmed, now + MAX_CLOCK_SKEW_MS);
  return true;
}

/**
 * Durable atomic nonce recording for production multi-instance deployments.
 * Uses ErpUsedNonce table via Prisma unique primary key so concurrent replays across
 * serverless instances fail atomically with P2002.
 * Fails closed in production if persistent storage is unavailable.
 */
async function recordDurableNonce(nonce: string, now: number = Date.now()): Promise<boolean> {
  const nonceHash = createHash('sha256').update(nonce).digest('hex');
  const expiresAt = new Date(now + MAX_CLOCK_SKEW_MS);

  const erpUsedNonceModel = (prisma as unknown as {
    erpUsedNonce?: {
      create: (args: { data: { nonce: string; expiresAt: Date } }) => Promise<unknown>;
      deleteMany?: (args: { where: { expiresAt: { lte: Date } } }) => Promise<unknown>;
    };
  }).erpUsedNonce;

  const isProd = process.env.NODE_ENV === 'production';
  const hasDatabase = Boolean(process.env.DATABASE_URL);

  if (erpUsedNonceModel && typeof erpUsedNonceModel.create === 'function' && (isProd || hasDatabase)) {
    try {
      await erpUsedNonceModel.create({
        data: { nonce: nonceHash, expiresAt },
      });
      // Opportunistic cleanup of expired nonces (~5% of requests)
      if (erpUsedNonceModel.deleteMany && Math.random() < 0.05) {
        erpUsedNonceModel.deleteMany({ where: { expiresAt: { lte: new Date(now) } } }).catch(() => {});
      }
      return true;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'P2002') {
        return false; // Atomic replay rejection across all instances
      }
      if (isProd) {
        // Fail closed in production rather than degrading to single-process memory
        console.error('ERP durable nonce storage failure in production:', code || 'UNKNOWN');
        return false;
      }
      // In local dev/test without a migrated table, fall back to bounded in-memory store
    }
  } else if (isProd) {
    console.error('ERP durable nonce store is not configured in production');
    return false;
  }

  return checkAndRecordNonce(nonce, now);
}

export function resetSeenNoncesForTesting(): void {
  seenNonces.clear();
}

export function getSeenNoncesCountForTesting(): number {
  return seenNonces.size;
}

export function computeCanonicalRequestString(
  method: string,
  pathname: string,
  timestamp: string,
  nonce: string,
  idempotencyKey: string,
  bodyHash: string
): string {
  return [
    method.toUpperCase(),
    pathname,
    timestamp,
    nonce,
    idempotencyKey,
    bodyHash,
  ].join('\n');
}

export function computeErpSignature(
  secret: string,
  method: string,
  pathname: string,
  timestamp: string,
  nonce: string,
  idempotencyKey: string,
  rawBody: string = ''
): string {
  const bodyHash = createHash('sha256').update(rawBody).digest('hex');
  const canonical = computeCanonicalRequestString(method, pathname, timestamp, nonce, idempotencyKey, bodyHash);
  return createHmac('sha256', secret).update(canonical).digest('hex');
}

export function getErpJwtSecret(): string | null {
  const secret = process.env.ERP_JWT_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

function getErpHmacSecrets(): string[] {
  const candidates = [
    process.env.ERP_HMAC_SECRET,
    process.env.ERP_HMAC_SECRET_SECONDARY,
    // Backwards-compatible env var names for HMAC signing only (static x-erp-key is disabled)
    process.env.ERP_API_KEY,
    process.env.ERP_API_KEY_SECONDARY,
  ];
  return candidates.filter((s): s is string => typeof s === 'string' && s.length >= 32);
}

function safeCompare(aStr: string, bStr: string): boolean {
  if (typeof aStr !== 'string' || typeof bStr !== 'string') return false;
  const a = Buffer.from(aStr);
  const b = Buffer.from(bStr);
  return a.length === b.length && timingSafeEqual(a, b);
}

export type ErpAuthMode = 'HMAC' | 'STAFF_JWT';

export interface ErpAuthResult {
  actor: string;
  role: string;
  mode: ErpAuthMode;
}

export interface VerifyErpOptions {
  /** Explicitly allowed authentication modes for this endpoint (defaults to HMAC + STAFF_JWT; static API_KEY removed) */
  allowedModes?: ErpAuthMode[];
  /** Require x-idempotency-key for state-mutating requests */
  requireIdempotencyKey?: boolean;
  /** Optional pre-read exact raw request body string */
  rawBody?: string;
}

/**
 * Validates request timestamp to protect against replay attacks.
 */
export function isTimestampValid(req: NextRequest): boolean {
  const tsHeader = (req.headers.get('x-erp-timestamp') || req.headers.get('x-timestamp') || '').trim();
  if (!tsHeader || !TIMESTAMP_PATTERN.test(tsHeader)) return false;

  const ts = Number(tsHeader);
  if (!Number.isSafeInteger(ts)) return false;

  const now = Date.now();
  return Math.abs(now - ts) <= MAX_CLOCK_SKEW_MS;
}

/**
 * Machine-to-Machine (M2M) Cryptographic Request Verification
 * MANDATORY for all automated integration mutations (sync, evaluations).
 * Strictly requires:
 *  - Valid HMAC-SHA256 signature in x-erp-signature (verified BEFORE recording nonce!)
 *  - Fresh timestamp in x-erp-timestamp within 5-minute skew window
 *  - Unique nonce in x-erp-nonce (recorded atomically AFTER signature verification)
 *  - Idempotency key in x-idempotency-key (when requireIdempotencyKey is true)
 *  - Canonical binding to HTTP method, request path, and exact raw-body SHA-256
 *
 * ZERO fallback to static API key or staff Bearer JWT.
 */
export async function verifyErpM2mRequest(
  req: NextRequest,
  options?: { requireIdempotencyKey?: boolean; rawBody?: string }
): Promise<ErpAuthResult | null> {
  // 1. Mandatory timestamp verification (strict numeric format + 5-minute skew window)
  const tsHeader = (req.headers.get('x-erp-timestamp') || '').trim();
  if (!tsHeader || !TIMESTAMP_PATTERN.test(tsHeader)) return null;
  const ts = Number(tsHeader);
  if (!Number.isSafeInteger(ts)) return null;
  const now = Date.now();
  if (Math.abs(now - ts) > MAX_CLOCK_SKEW_MS) return null;

  // 2. Mandatory Nonce format check (do NOT record before signature verification!)
  const nonce = (req.headers.get('x-erp-nonce') || '').trim();
  if (!nonce || nonce.length > 128) return null;

  // 3. Mandatory Idempotency Key (when required for mutations)
  const idempotencyKey = (
    req.headers.get('x-idempotency-key') ||
    req.headers.get('idempotency-key') ||
    ''
  ).trim();
  if (options?.requireIdempotencyKey && !idempotencyKey) {
    return null;
  }

  // 4. Mandatory HMAC Signature Verification BEFORE mutating nonce store (prevents unauthenticated nonce OOM DoS)
  const signature = (req.headers.get('x-erp-signature') || '').trim();
  if (!signature || !/^[a-fA-F0-9]{64}$/.test(signature)) return null;

  const secrets = getErpHmacSecrets();
  if (secrets.length === 0) return null;

  const pathname = req.nextUrl?.pathname || new URL(req.url).pathname;
  const method = req.method.toUpperCase();

  let rawBody = '';
  if (typeof options?.rawBody === 'string') {
    rawBody = options.rawBody;
  } else {
    try {
      if (req.body) {
        rawBody = await req.clone().text();
      }
    } catch {
      return null;
    }
  }

  let matched = false;
  for (const secret of secrets) {
    const expected = computeErpSignature(
      secret,
      method,
      pathname,
      tsHeader,
      nonce,
      idempotencyKey,
      rawBody
    );
    if (safeCompare(signature.toLowerCase(), expected)) {
      matched = true;
      break;
    }
  }

  if (!matched) {
    return null;
  }

  // 5. Record nonce atomically AFTER cryptographic authentication succeeds
  const acceptedNonce = await recordDurableNonce(nonce, now);
  if (!acceptedNonce) {
    return null; // Replay detected or durable store failed closed in production
  }

  return { actor: 'erp-m2m-gateway', role: 'ADMIN', mode: 'HMAC' };
}

export type ErpStaffVerificationResult =
  | { ok: true; auth: ErpAuthResult }
  | { ok: false; status: 401 | 403; error: string };

/**
 * Human Company Staff Bearer JWT Verification (status-aware for ERP v2 routes).
 * Distinguishes invalid/missing tokens (401) from inactive staff accounts (403).
 */
export async function verifyErpStaffRequestWithStatus(
  req: NextRequest
): Promise<ErpStaffVerificationResult> {
  const authHeader = req.headers.get('authorization') || '';
  const secret = getErpJwtSecret();
  if (!authHeader.startsWith('Bearer ') || !secret) {
    return { ok: false, status: 401, error: 'Unauthorized' };
  }

  try {
    const payload = jwt.verify(authHeader.slice(7), secret) as { staffId?: string; typ?: string };
    if (payload.typ !== 'erp' || !payload.staffId) {
      return { ok: false, status: 401, error: 'Unauthorized' };
    }
    const staff = await prisma.erpStaff.findUnique({ where: { id: payload.staffId } });
    if (!staff) {
      return { ok: false, status: 401, error: 'Unauthorized' };
    }
    if (!staff.active) {
      return { ok: false, status: 403, error: 'Staff account is inactive' };
    }
    return { ok: true, auth: { actor: staff.email, role: staff.role, mode: 'STAFF_JWT' } };
  } catch {
    return { ok: false, status: 401, error: 'Unauthorized' };
  }
}

/**
 * Human Company Staff Bearer JWT Verification
 * For authorized human staff operations (e.g. reviewing submissions, student details).
 */
export async function verifyErpStaffRequest(req: NextRequest): Promise<ErpAuthResult | null> {
  const result = await verifyErpStaffRequestWithStatus(req);
  return result.ok ? result.auth : null;
}

/**
 * General ERP Verification Router
 * Default allowedModes: ['HMAC', 'STAFF_JWT'] — static x-erp-key authentication is permanently disabled (F-09).
 */
export async function verifyErpRequest(
  req: NextRequest,
  options?: VerifyErpOptions
): Promise<ErpAuthResult | null> {
  const allowed = options?.allowedModes || ['HMAC', 'STAFF_JWT'];

  // 1. Cryptographic M2M HMAC Verification
  if (allowed.includes('HMAC')) {
    if (allowed.length === 1 && allowed[0] === 'HMAC') {
      return verifyErpM2mRequest(req, {
        requireIdempotencyKey: options?.requireIdempotencyKey,
        rawBody: options?.rawBody,
      });
    }

    const signature = req.headers.get('x-erp-signature');
    if (signature) {
      return verifyErpM2mRequest(req, {
        requireIdempotencyKey: options?.requireIdempotencyKey,
        rawBody: options?.rawBody,
      });
    }
  }

  // 2. Staff Bearer JWT Verification
  if (allowed.includes('STAFF_JWT')) {
    return verifyErpStaffRequest(req);
  }

  return null;
}
