// src/lib/services/erpV2.ts
// Shared helpers for the Company ERP v2 routes (/api/erp/v2/* and /api/erp/students).
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyErpRequest, type ErpAuthResult } from '@/lib/services/erpAuth';

export const NO_STORE = { 'Cache-Control': 'private, no-store' } as const;

export type ErpRole = 'ADMIN' | 'REVIEWER' | 'MODERATOR' | 'STAFF';

/** What each staff role may do. Used by /api/erp/v2/permissions and as documentation for the guards. */
export const ROLE_PERMISSIONS: Record<ErpRole, string[]> = {
  ADMIN: [
    'students.read',
    'students.write',
    'submissions.review',
    'community.moderate',
    'projects.write',
    'companies.write',
    'cases.write',
    'evaluations.write',
    'security.review',
    'tickets.write',
    'audit.read',
    'permissions.read',
  ],
  REVIEWER: [
    'students.read',
    'submissions.review',
    'cases.write',
    'evaluations.write',
    'security.review',
    'tickets.write',
  ],
  MODERATOR: ['students.read', 'community.moderate', 'tickets.write'],
  STAFF: ['students.read'],
};

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export type ErpGuardResult =
  | { ok: true; erp: ErpAuthResult; rawBody: string }
  | { ok: false; response: NextResponse };

/**
 * Authenticates an ERP request (HMAC or Staff JWT) and checks the staff role.
 * HMAC callers are the trusted company gateway and are always treated as ADMIN by verifyErpRequest.
 * The raw body is read first because HMAC verification hashes the exact bytes received.
 */
export async function guardErp(
  req: NextRequest,
  options: { roles?: ErpRole[]; hasBody?: boolean } = {}
): Promise<ErpGuardResult> {
  let rawBody = '';
  if (options.hasBody) {
    try {
      rawBody = await req.text();
    } catch {
      return { ok: false, response: jsonError('Invalid request body', 400) };
    }
  }

  const erp = await verifyErpRequest(req, { allowedModes: ['HMAC', 'STAFF_JWT'], rawBody });
  if (!erp) return { ok: false, response: jsonError('Unauthorized', 401) };

  if (options.roles && !options.roles.includes(erp.role as ErpRole)) {
    return { ok: false, response: jsonError(`Forbidden: requires ${options.roles.join(' or ')}`, 403) };
  }
  return { ok: true, erp, rawBody };
}

export function parseJsonObject(rawBody: string): Record<string, unknown> | null {
  try {
    const parsed = rawBody ? JSON.parse(rawBody) : {};
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function clampInt(value: string | null, fallback: number, min: number, max: number): number {
  const n = Number(value ?? fallback);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(Math.trunc(n), min), max);
}

/** Best-effort audit trail: never fail a successful action because logging failed. */
export async function auditErp(actor: string, action: string, target: string | null, payload?: unknown) {
  try {
    await prisma.erpAuditLog.create({
      data: { actor, action, target, payload: (payload ?? null) as never },
    });
  } catch {
    // ignore audit failures
  }
}
