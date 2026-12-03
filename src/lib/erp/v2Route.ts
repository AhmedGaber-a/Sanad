// src/lib/erp/v2Route.ts
// Shared auth, configuration, parsing, audit, and error-handling helpers for /api/erp/v2/* routes.
import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@/generated/erp-client';
import erpDb, { isErpDbConfigured } from '@/lib/erp/db';
import { ErpAuthResult, verifyErpStaffRequestWithStatus } from '@/lib/services/erpAuth';

export const NO_STORE_HEADERS = { 'Cache-Control': 'private, no-store' } as const;

export type ErpV2GuardResult =
  | { ok: true; auth: ErpAuthResult }
  | { ok: false; response: NextResponse };

/**
 * Verifies Staff Bearer JWT (returning 401 on missing/invalid token, 403 on inactive staff)
 * and ensures ERP_DATABASE_URL is configured (returning 503 if missing).
 */
export async function requireErpV2Context(req: NextRequest): Promise<ErpV2GuardResult> {
  const authResult = await verifyErpStaffRequestWithStatus(req);
  if (!authResult.ok) {
    return {
      ok: false,
      response: NextResponse.json({ error: authResult.error }, { status: authResult.status }),
    };
  }

  if (!isErpDbConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'ERP database is not configured' },
        { status: 503 }
      ),
    };
  }

  return { ok: true, auth: authResult.auth };
}

export type JsonObjectResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; response: NextResponse };

export async function parseJsonObject(req: NextRequest): Promise<JsonObjectResult> {
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        response: NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 }),
      };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 }),
    };
  }
}

export type ErpAuditWriter = Pick<typeof erpDb, 'auditLog'>;

export async function writeErpAuditLog(
  writer: ErpAuditWriter,
  params: {
    actor: string;
    action: string;
    targetType: string;
    targetId?: string | null;
    details?: Prisma.InputJsonValue;
  }
) {
  return writer.auditLog.create({
    data: {
      actor: params.actor,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId ?? null,
      details: params.details,
    },
  });
}

export function getPrismaErrorCode(err: unknown): string | undefined {
  return (err as { code?: string })?.code;
}

export function erpV2ServerError(operation: string, err: unknown): NextResponse {
  const code = getPrismaErrorCode(err);
  console.error(`[ERP v2] ${operation} failed:`, code || 'INTERNAL_ERROR');
  return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
}
