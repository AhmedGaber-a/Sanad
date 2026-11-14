// src/lib/skillBonus.ts
// Bonus tiers for skill-exchange grading. The bonus comes from the learner's AI exam score
// (SkillEndorsement.score, 0..100). It is computed on read and never stored, so changing
// the tiers below updates every student immediately.
// Pure module (no server imports) so the doctor page and the API share the same rules.

export type ExamStatus = 'EXAM_PENDING' | 'PASSED' | 'FAILED';
export type BonusColor = 'green' | 'blue' | 'amber' | 'red' | 'gray';

export type BonusTier = {
  min: number; // lowest exam score (inclusive) for this tier
  bonus: number; // extra marks added on top of the doctor's grade
  color: BonusColor;
  label: string;
};

// Highest first. 70 is the pass mark used by /api/peers/endorse/[id]/answer.
export const BONUS_TIERS: BonusTier[] = [
  { min: 90, bonus: 3, color: 'green', label: 'ممتاز' },
  { min: 80, bonus: 2, color: 'blue', label: 'جيد جداً' },
  { min: 70, bonus: 1, color: 'amber', label: 'ناجح' },
];

export const NO_BONUS: Record<'failed' | 'pending' | 'none', { color: BonusColor; label: string }> = {
  failed: { color: 'red', label: 'رسب في الامتحان' },
  pending: { color: 'gray', label: 'لسه ما امتحنش' },
  none: { color: 'gray', label: 'مفيش امتحان' },
};

export type ExamResult = { status: ExamStatus; score: number | null; attempts: number } | null;

export type BonusInfo = { bonus: number; color: BonusColor; label: string };

/** Bonus for one learner's exam. Only a PASSED exam with a score earns a bonus. */
export function bonusForExam(exam: ExamResult): BonusInfo {
  if (!exam) return { bonus: 0, ...NO_BONUS.none };
  if (exam.status === 'EXAM_PENDING') return { bonus: 0, ...NO_BONUS.pending };
  if (exam.status === 'FAILED' || exam.score === null) return { bonus: 0, ...NO_BONUS.failed };
  const tier = BONUS_TIERS.find((t) => exam.score! >= t.min);
  return tier ? { bonus: tier.bonus, color: tier.color, label: tier.label } : { bonus: 0, ...NO_BONUS.failed };
}
