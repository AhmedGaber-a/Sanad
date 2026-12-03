// src/lib/erp/validation.ts
// Pure validation helpers for ERP v2 route payloads.

export const CASE_TYPES = ['SOLO', 'TEAM'] as const;
export type CaseType = (typeof CASE_TYPES)[number];

export const MODERATION_DECISIONS = ['CORRECT', 'WRONG'] as const;
export type ModerationDecisionValue = (typeof MODERATION_DECISIONS)[number];

export const SECURITY_REVIEW_RESULTS = ['PASSED', 'ISSUE'] as const;
export type SecurityReviewResultValue = (typeof SECURITY_REVIEW_RESULTS)[number];

export const TICKET_STATUSES = ['OPEN', 'IN_PROGRESS', 'CLOSED'] as const;
export type TicketStatusValue = (typeof TICKET_STATUSES)[number];

export function isValidCaseType(value: unknown): value is CaseType {
  return typeof value === 'string' && (CASE_TYPES as readonly string[]).includes(value);
}

export function isValidScorePercent(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100;
}

export function isValidModerationDecision(value: unknown): value is ModerationDecisionValue {
  return typeof value === 'string' && (MODERATION_DECISIONS as readonly string[]).includes(value);
}

export function isValidSecurityReviewResult(value: unknown): value is SecurityReviewResultValue {
  return typeof value === 'string' && (SECURITY_REVIEW_RESULTS as readonly string[]).includes(value);
}

export function isValidTicketStatus(value: unknown): value is TicketStatusValue {
  return typeof value === 'string' && (TICKET_STATUSES as readonly string[]).includes(value);
}

export function parseNonEmptyString(value: unknown, maxLength = 500): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return null;
  return trimmed;
}

export function parseOptionalNote(
  value: unknown,
  maxLength = 2000
): { ok: true; value: string | null } | { ok: false } {
  if (value === undefined || value === null) {
    return { ok: true, value: null };
  }
  if (typeof value !== 'string') {
    return { ok: false };
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: true, value: null };
  }
  if (trimmed.length > maxLength) {
    return { ok: false };
  }
  return { ok: true, value: trimmed };
}

export function isValidEmail(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) && trimmed.length <= 254;
}
