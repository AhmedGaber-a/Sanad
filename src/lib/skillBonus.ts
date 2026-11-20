// src/lib/skillBonus.ts
/**
 * AI Exam Bonus Policy Module (Section 11.9)
 * CRITICAL POLICY RULE: Official AI exam bonus policy has not yet been specified by college administration.
 * To maintain evaluation integrity and prevent unauthorized grade modifications,
 * the automated AI exam bonus calculation remains explicitly DISABLED / UNCONFIGURED.
 * The instructor's evaluation (up to 10 points) remains the sole authoritative academic score.
 */

export type ExamStatus = 'EXAM_PENDING' | 'PASSED' | 'FAILED';
export type BonusColor = 'green' | 'blue' | 'amber' | 'red' | 'gray';

export type BonusInfo = {
  bonus: number;
  color: BonusColor;
  label: string;
  isConfigured: boolean;
};

export type ExamResult = {
  status: ExamStatus;
  score: number | null;
  attempts: number;
} | null;

/**
 * AI Exam bonus status. Returns bonus: 0 and clearly identifies the feature as unconfigured
 * until an official institutional policy is ratified.
 */
export function bonusForExam(exam: ExamResult): BonusInfo {
  if (!exam) {
    return {
      bonus: 0,
      color: 'gray',
      label: 'لا يوجد اختبار ذكاء اصطناعي',
      isConfigured: false,
    };
  }

  if (exam.status === 'EXAM_PENDING') {
    return {
      bonus: 0,
      color: 'gray',
      label: 'الاختبار قيد الانتظار',
      isConfigured: false,
    };
  }

  if (exam.status === 'FAILED' || exam.score === null) {
    return {
      bonus: 0,
      color: 'red',
      label: 'لم يجتز الاختبار',
      isConfigured: false,
    };
  }

  // Exam passed, but official bonus weighting formula is unratified by college council
  return {
    bonus: 0,
    color: 'blue',
    label: `اجتاز الاختبار (${exam.score}%) — بونص غير مفعل رسمياً`,
    isConfigured: false,
  };
}
