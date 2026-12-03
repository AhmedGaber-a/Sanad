// src/lib/erp/caseStateMachine.ts
// Strict sequential state machine for CompanyCase transitions.

export const CASE_STATES = [
  'RECEIVED',
  'FILES_REVIEWED',
  'DEMO_CHECKED',
  'SENT_TO_COMPANY',
  'COMPANY_REVIEWED',
  'PUBLISHED',
] as const;

export type CaseState = (typeof CASE_STATES)[number];

export function isCaseState(value: unknown): value is CaseState {
  return typeof value === 'string' && (CASE_STATES as readonly string[]).includes(value);
}

/**
 * Returns the single allowed next state in the sequential pipeline, or null when terminal/unknown.
 */
export function getNextCaseState(currentState: string): CaseState | null {
  const index = (CASE_STATES as readonly string[]).indexOf(currentState);
  if (index < 0 || index >= CASE_STATES.length - 1) {
    return null;
  }
  return CASE_STATES[index + 1];
}

/**
 * Validates that a transition advances exactly one step in CASE_STATES order.
 * Skipped steps, backward steps, and self-transitions all return false.
 */
export function canTransitionCase(fromState: string, toState: string): boolean {
  const expectedNext = getNextCaseState(fromState);
  return expectedNext !== null && expectedNext === toState;
}
