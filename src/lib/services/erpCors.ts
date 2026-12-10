// src/lib/services/erpCors.ts
// CORS for the Company ERP API, needed only when the ERP runs as a Flutter *web* app on another origin.
// Android / Windows / Linux builds are not browsers and ignore CORS.
// Allowed origins come from ERP_ALLOWED_ORIGINS (comma-separated, exact match, no wildcards).
// Requests are still authenticated by Staff JWT / HMAC; CORS only decides which browser origins may read replies.
import { NextRequest, NextResponse } from 'next/server';

function allowedOrigins(): string[] {
  return (process.env.ERP_ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

const ALLOWED_HEADERS = [
  'Authorization',
  'Content-Type',
  'Accept',
  'x-erp-timestamp',
  'x-erp-nonce',
  'x-erp-signature',
  'x-erp-idempotency-key',
].join(', ');

export function erpCorsHeaders(req: NextRequest): Record<string, string> | null {
  const origin = req.headers.get('origin');
  if (!origin || !allowedOrigins().includes(origin)) return null;
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': ALLOWED_HEADERS,
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

/** Answers a preflight, or adds CORS headers to the normal response for an allowed origin. */
export function withErpCors(req: NextRequest): NextResponse {
  const cors = erpCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new NextResponse(null, { status: cors ? 204 : 403, headers: cors ?? {} });
  }
  const res = NextResponse.next();
  if (cors) for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
  return res;
}
