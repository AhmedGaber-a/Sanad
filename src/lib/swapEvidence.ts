// src/lib/swapEvidence.ts
// Evidence that a skill swap really happened. An accepted swap only means both sides agreed;
// this looks at what the students did afterwards. Pure module, shared by the API and the doctor page.
//
// Evidence per swap:
//  - examsTaken (0..2): how many of the two AI exams were attempted (one per direction).
//  - activeSides (0..2): how many students wrote something (note / skill / file) in their shared room.
//    Video calls are not tracked, so a swap done only by call shows no room activity.

export type EvidenceLevel = 'VERIFIED' | 'PARTIAL' | 'NONE';

export type SwapEvidence = {
  level: EvidenceLevel;
  examsTaken: number;
  activeSides: number;
};

export function swapEvidence(input: {
  examAttempts: [number, number]; // attempts of each direction's exam (0 when none)
  roomItems: [number, number]; // items each student wrote in the shared room
}): SwapEvidence {
  const examsTaken = input.examAttempts.filter((a) => a > 0).length;
  const activeSides = input.roomItems.filter((n) => n > 0).length;

  let level: EvidenceLevel = 'NONE';
  if (examsTaken === 2 || (examsTaken >= 1 && activeSides === 2)) level = 'VERIFIED';
  else if (examsTaken + activeSides > 0) level = 'PARTIAL';

  return { level, examsTaken, activeSides };
}

export const EVIDENCE_LABEL: Record<EvidenceLevel, { label: string; hint: string }> = {
  VERIFIED: { label: 'متحقق', hint: 'الاتنين اتمتحنوا، أو واحد اتمتحن والاتنين شغالين في الغرفة' },
  PARTIAL: { label: 'جزئي', hint: 'فيه دليل من طرف واحد بس' },
  NONE: { label: 'مفيش دليل', hint: 'التبادل اتقبل بس مفيش امتحان ولا نشاط في الغرفة' },
};
