// src/lib/erp/cors.ts
// Strict CORS origin matching for /api/erp/* endpoints.

export const ERP_CORS_ALLOWED_METHODS = 'GET, POST, PATCH, OPTIONS';
export const ERP_CORS_ALLOWED_HEADERS = 'Authorization, Content-Type';

/**
 * Parses a comma-separated ERP_ALLOWED_ORIGINS setting into normalized origins.
 * Wildcards ('*') and opaque 'null' origins are never allowed.
 */
export function parseAllowedOrigins(
  raw: string | undefined = process.env.ERP_ALLOWED_ORIGINS
): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((entry) => entry.trim().replace(/\/+$/, ''))
    .filter((entry) => entry.length > 0 && entry !== '*' && entry !== 'null');
}

/**
 * Returns the matched normalized origin if the request Origin header is explicitly allowed,
 * or null if missing/disallowed.
 */
export function matchAllowedOrigin(
  requestOrigin: string | null | undefined,
  rawAllowed: string | undefined = process.env.ERP_ALLOWED_ORIGINS
): string | null {
  if (!requestOrigin) return null;
  const normalized = requestOrigin.trim().replace(/\/+$/, '');
  if (!normalized || normalized === '*' || normalized === 'null') return null;

  const allowed = parseAllowedOrigins(rawAllowed);
  return allowed.includes(normalized) ? normalized : null;
}

/**
 * Builds CORS headers for /api/erp/* responses.
 * Always sets Vary: Origin; only emits Access-Control-Allow-Origin when the origin is explicitly allowed.
 */
export function buildErpCorsHeaders(
  requestOrigin: string | null | undefined,
  rawAllowed: string | undefined = process.env.ERP_ALLOWED_ORIGINS
): Headers {
  const headers = new Headers();
  headers.set('Vary', 'Origin');

  const allowedOrigin = matchAllowedOrigin(requestOrigin, rawAllowed);
  if (allowedOrigin) {
    headers.set('Access-Control-Allow-Origin', allowedOrigin);
    headers.set('Access-Control-Allow-Methods', ERP_CORS_ALLOWED_METHODS);
    headers.set('Access-Control-Allow-Headers', ERP_CORS_ALLOWED_HEADERS);
  }

  return headers;
}
