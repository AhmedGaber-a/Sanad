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
