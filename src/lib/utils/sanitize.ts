// src/lib/utils/sanitize.ts
/**
 * Utility for input sanitization and XSS prevention across user-generated content.
 * Prevents payload abuse, strips null bytes and dangerous HTML tags,
 * and enforces length boundaries.
 */

/**
 * Strips dangerous HTML injection tags, scripts, null bytes, and malicious URI schemes
 * while preserving valid user text, Arabic characters, emojis, and normal punctuation.
 */
export function sanitizeUserText(input: unknown): string {
  if (typeof input !== 'string') return '';

  return input
    // Strip null bytes
    .replace(/\0/g, '')
    // Strip <script>...</script> tags and contents
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    // Strip <style>...</style> tags and contents
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    // Strip dangerous tags (iframe, object, embed, applet, meta, link)
    .replace(/<\/?(iframe|object|embed|applet|meta|link)\b[^>]*>/gi, '')
    // Strip inline javascript/data URI execution vectors
    .replace(/javascript:[^\s"'>]*/gi, '')
    .replace(/vbscript:[^\s"'>]*/gi, '')
    .trim();
}

export interface ValidationOptions {
  minLength?: number;
  maxLength?: number;
  required?: boolean;
  fieldName?: string;
}

export interface ValidationResult {
  valid: boolean;
  sanitized: string;
  error?: string;
}

/**
 * Validates text length and content integrity.
 */
export function validateTextContent(
  rawInput: unknown,
  options: ValidationOptions = {}
): ValidationResult {
  const {
    minLength = 1,
    maxLength = 5000,
    required = true,
    fieldName = 'المحتوى',
  } = options;

  if (rawInput === undefined || rawInput === null || typeof rawInput !== 'string') {
    if (required) {
      return { valid: false, sanitized: '', error: `${fieldName} مطلوب` };
    }
    return { valid: true, sanitized: '' };
  }

  const sanitized = sanitizeUserText(rawInput);

  if (required && sanitized.length < minLength) {
    return { valid: false, sanitized: '', error: `${fieldName} لا يمكن أن يكون فارغاً` };
  }

  if (sanitized.length > maxLength) {
    return {
      valid: false,
      sanitized,
      error: `${fieldName} يتجاوز الحد الأقصى المسموح (${maxLength} حرف)`,
    };
  }

  return { valid: true, sanitized };
}

/**
 * Ensures a URL strictly uses http: or https: schemes (or relative safe paths),
 * mitigating stored and reflected XSS execution via javascript:, data:, or vbscript: links.
 */
export function isSafeHttpUrl(url: unknown): boolean {
  if (typeof url !== 'string' || !url.trim()) return false;
  const trimmed = url.trim();
  // Reject protocol-relative URLs that start with '//'
  if (trimmed.startsWith('//')) return false;
  // Reject dangerous execution schemes
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed, 'https://elite-synergy.local');
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeSafeUrl(url: unknown): string | null {
  if (!isSafeHttpUrl(url)) return null;
  return (url as string).trim();
}

/**
 * Escapes HTML metacharacters for safe interpolation inside HTML templates (e.g. emails).
 */
export function escapeHtml(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Sanitizes post-login redirect targets to prevent Open Redirect attacks.
 * Only permits same-origin relative paths starting with a single '/'.
 */
export function safeRedirectPath(raw: unknown, fallback = '/'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  // Reject control characters, backslashes, protocol-relative '//', and any scheme
  if (/[\r\n\0\\]/.test(trimmed)) return fallback;
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return fallback;
  try {
    const parsed = new URL(trimmed, 'https://elite-synergy.local');
    if (parsed.origin !== 'https://elite-synergy.local') return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Derives the exact allowlisted Vercel Blob hostnames for this deployment.
 * Never falls back to a wildcard `.blob.vercel-storage.com` suffix.
 */
export function resolveAllowedBlobHosts(
  env: Record<string, string | undefined> = process.env
): Set<string> {
  const hosts = new Set<string>();

  const configured = env.BLOB_STORE_HOST;
  if (configured) {
    for (const entry of configured.split(',')) {
      const cleaned = entry
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .replace(/\/.*$/, '');
      if (cleaned && cleaned.endsWith('.blob.vercel-storage.com')) {
        hosts.add(cleaned);
      }
    }
  }

  const token = env.BLOB_READ_WRITE_TOKEN || '';
  // Standard Vercel Blob token format: vercel_blob_rw_<storeId>_<secret>
  const match = token.match(/^vercel_blob_rw_([a-zA-Z0-9]+)_/);
  if (match && match[1]) {
    const storeId = match[1].toLowerCase();
    hosts.add(`${storeId}.private.blob.vercel-storage.com`);
    hosts.add(`${storeId}.public.blob.vercel-storage.com`);
  }

  return hosts;
}
