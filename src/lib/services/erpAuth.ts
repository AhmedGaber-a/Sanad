// src/lib/services/erpAuth.ts
// Secure authentication layer for Company ERP integration (Sections 4 & 16).
// Supports:
//  1. Server-to-server authenticated requests via timing-safe API keys (with secondary key rotation support).
//  2. Request replay defense via timestamp verification (5-minute maximum clock skew).
//  3. Optional HMAC-SHA256 signature verification via x-erp-signature.
//  4. Staff session tokens via Bearer JWT with immediate database revocation checks.
import { NextRequest } from 'next/server';
import { createHmac, createHash, timingSafeEqual } from 'crypto';
import jwt from 'jsonwebtoken';
import prisma from '@/lib/prisma';

export const ERP_TOKEN_TTL = '8h';
export const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000; // 5 minutes

// In-memory cache for replay defense against reused nonces within 5-minute skew window
const seenNonces = new Map<string, number>();

export function checkAndRecordNonce(nonce: string, now: number = Date.now()): boolean {
  if (!nonce) return true;
  // Prune expired nonces
  for (const [key, exp] of seenNonces.entries()) {
    if (exp <= now) seenNonces.delete(key);
  }
  if (seenNonces.has(nonce)) {
    return false; // Replay attack detected via duplicate nonce
  }
  seenNonces.set(nonce, now + MAX_CLOCK_SKEW_MS);
  return true;
}

export function resetSeenNoncesForTesting(): void {
  seenNonces.clear();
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

function safeCompare(aStr: string, bStr: string): boolean {
  if (typeof aStr !== 'string' || typeof bStr !== 'string') return false;
  const a = Buffer.from(aStr);
  const b = Buffer.from(bStr);
  return a.length === b.length && timingSafeEqual(a, b);
}

function keyMatches(provided: string): boolean {
  const primary = process.env.ERP_API_KEY;
  const secondary = process.env.ERP_API_KEY_SECONDARY; // Supports zero-downtime key rotation

  if (primary && primary.length >= 32 && safeCompare(provided, primary)) {
    return true;
  }
  if (secondary && secondary.length >= 32 && safeCompare(provided, secondary)) {
    return true;
  }
  return false;
}

export type ErpAuthMode = 'HMAC' | 'API_KEY' | 'STAFF_JWT';

export interface ErpAuthResult {
  actor: string;
  role: string;
  mode: ErpAuthMode;
}

export interface VerifyErpOptions {
  /** Explicitly allowed authentication modes for this endpoint */
  allowedModes?: ErpAuthMode[];
  /** Require x-idempotency-key for state-mutating requests */
  requireIdempotencyKey?: boolean;
}

/**
 * Validates request timestamp to protect against replay attacks.
 * Returns true if valid or if not provided (for backwards compatibility),
 * returns false if timestamp is expired or outside the allowable window.
 */
export function isTimestampValid(req: NextRequest): boolean {
  const tsHeader = req.headers.get('x-erp-timestamp') || req.headers.get('x-timestamp');
  if (!tsHeader) return true; // Optional for basic requests, strictly validated when provided

  const ts = parseInt(tsHeader, 10);
  if (isNaN(ts)) return false;

  const now = Date.now();
  return Math.abs(now - ts) <= MAX_CLOCK_SKEW_MS;
}

/**
 * Machine-to-Machine (M2M) Cryptographic Request Verification
 * MANDATORY for all data-changing operations (sync, evaluations).
 * Strictly requires:
 *  - Valid HMAC-SHA256 signature in x-erp-signature
 *  - Fresh timestamp in x-erp-timestamp within 5-minute skew window
 *  - Unique nonce in x-erp-nonce
 *  - Idempotency key in x-idempotency-key (when requireIdempotencyKey is true)
 *  - Canonical binding to HTTP method, request path, and exact raw-body SHA-256
 * 
 * ZERO fallback to API-key-only or staff Bearer JWT.
 */
export async function verifyErpM2mRequest(
  req: NextRequest,
  options?: { requireIdempotencyKey?: boolean }
): Promise<ErpAuthResult | null> {
  // 1. Mandatory timestamp verification (no optional pass)
  const tsHeader = req.headers.get('x-erp-timestamp');
  if (!tsHeader) return null;
  const ts = parseInt(tsHeader, 10);
  if (isNaN(ts)) return null;
  const now = Date.now();
  if (Math.abs(now - ts) > MAX_CLOCK_SKEW_MS) return null;

  // 2. Mandatory Nonce verification
  const nonce = req.headers.get('x-erp-nonce');
  if (!nonce || !nonce.trim()) return null;
  if (!checkAndRecordNonce(nonce)) {
    return null; // Replay attack detected via duplicate nonce
  }

  // 3. Mandatory Idempotency Key (when required for mutations)
  const idempotencyKey = req.headers.get('x-idempotency-key') || req.headers.get('idempotency-key') || '';
  if (options?.requireIdempotencyKey && (!idempotencyKey || !idempotencyKey.trim())) {
    return null; // Missing required idempotency key on mutating operation
  }

  // 4. Mandatory HMAC Signature Verification
  const signature = req.headers.get('x-erp-signature');
  if (!signature) return null;

  const pathname = req.nextUrl?.pathname || new URL(req.url).pathname;
  const method = req.method.toUpperCase();

  let rawBody = '';
  try {
    if (req.body) {
      rawBody = await req.clone().text();
    }
  } catch {
    rawBody = '';
  }

  const primarySecret = process.env.ERP_API_KEY;
  const secondarySecret = process.env.ERP_API_KEY_SECONDARY;

  let matched = false;
  if (primarySecret && primarySecret.length >= 32) {
    const expected = computeErpSignature(primarySecret, method, pathname, tsHeader, nonce, idempotencyKey, rawBody);
    if (safeCompare(signature, expected)) matched = true;
  }
  if (!matched && secondarySecret && secondarySecret.length >= 32) {
    const expectedSec = computeErpSignature(secondarySecret, method, pathname, tsHeader, nonce, idempotencyKey, rawBody);
    if (safeCompare(signature, expectedSec)) matched = true;
  }

  if (matched) {
    return { actor: 'erp-m2m-gateway', role: 'ADMIN', mode: 'HMAC' };
  }

  // Cryptographic signature check failed — strictly reject (NO fallback to key or JWT)
  return null;
}

/**
 * Human Company Staff Bearer JWT Verification
 * For authorized human staff operations (e.g. reviewing submissions, student details).
 */
export async function verifyErpStaffRequest(req: NextRequest): Promise<ErpAuthResult | null> {
  const authHeader = req.headers.get('authorization') || '';
  const secret = getErpJwtSecret();
  if (!authHeader.startsWith('Bearer ') || !secret) return null;

  try {
    const payload = jwt.verify(authHeader.slice(7), secret) as { staffId?: string; typ?: string };
    if (payload.typ !== 'erp' || !payload.staffId) return null;
    const staff = await prisma.erpStaff.findUnique({ where: { id: payload.staffId } });
    if (!staff || !staff.active) return null;
    return { actor: staff.email, role: staff.role, mode: 'STAFF_JWT' };
  } catch {
    return null;
  }
}

/**
 * General ERP Verification Router
 * Configurable via options.allowedModes:
 *  - ['HMAC']: Only accepts cryptographically signed M2M requests (zero fallback).
 *  - ['STAFF_JWT']: Only accepts verified human company staff sessions.
 *  - ['API_KEY']: Only accepts server API key (isolated to read-only/status checks).
 */
export async function verifyErpRequest(
  req: NextRequest,
  options?: VerifyErpOptions
): Promise<ErpAuthResult | null> {
  const allowed = options?.allowedModes || ['HMAC', 'API_KEY', 'STAFF_JWT'];

  // 1. If HMAC is allowed and signature is present (or HMAC is exclusively required)
  if (allowed.includes('HMAC')) {
    if (allowed.length === 1 && allowed[0] === 'HMAC') {
      // Exclusively HMAC: strictly enforce M2M rules
      return verifyErpM2mRequest(req, { requireIdempotencyKey: options?.requireIdempotencyKey });
    }

    const signature = req.headers.get('x-erp-signature');
    if (signature) {
      return verifyErpM2mRequest(req, { requireIdempotencyKey: options?.requireIdempotencyKey });
    }
  }

  // 2. Server API Key Check (Timing-safe + Key Rotation)
  if (allowed.includes('API_KEY')) {
    if (!isTimestampValid(req)) return null;
    const key = req.headers.get('x-erp-key');
    if (key && keyMatches(key)) {
      return { actor: 'erp-server', role: 'ADMIN', mode: 'API_KEY' };
    }
  }

  // 3. Staff Bearer JWT Check
  if (allowed.includes('STAFF_JWT')) {
    return verifyErpStaffRequest(req);
  }

  return null;
}
