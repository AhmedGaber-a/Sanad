// src/lib/services/erpCases.ts
// Company case workflow shared by the ERP v2 routes. Must match CompanyCase.workflowOrder in the Flutter app.
export const CASE_STATES = [
  'RECEIVED',
  'FILES_REVIEWED',
  'DEMO_CHECKED',
  'SENT_TO_COMPANY',
  'COMPANY_REVIEWED',
  'PUBLISHED',
] as const;

export function nextCaseState(state: string): string | null {
  const i = (CASE_STATES as readonly string[]).indexOf(state);
  return i >= 0 && i < CASE_STATES.length - 1 ? CASE_STATES[i + 1] : null;
}

export function serializeCase(c: {
  id: string;
  companyId: string;
  title: string;
  type: string;
  state: string;
  createdAt: Date;
  company?: { name: string } | null;
}) {
  return {
    id: c.id,
    companyId: c.companyId,
    title: c.title,
    type: c.type,
    state: c.state,
    company: c.company ? { name: c.company.name } : null,
    createdAt: c.createdAt.toISOString(),
  };
}
