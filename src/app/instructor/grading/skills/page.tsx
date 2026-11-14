'use client';
// src/app/instructor/grading/skills/page.tsx
// لوحة الدكتور: تقييم تبادل المهارات، الدرجة من 10 لكل طالب + بونص امتحان الـ AI + فحص المسار.
import React, { useCallback, useEffect, useState } from 'react';
import { DoctorShell } from '@/components/doctor/DoctorShell';
import { StudentFilters } from '@/components/doctor/StudentFilters';
import {
  COLOR_CLASS,
  GradeEditor,
  NoticeBar,
  parseGrade,
  postJson,
  studentName,
  useDoctorGate,
  type Draft,
  type Notice,
  type Student,
} from '@/components/doctor/gradingShared';
import { BONUS_TIERS, bonusForExam, type BonusColor, type ExamResult } from '@/lib/skillBonus';
import { ALL_STUDENTS, matchesFilter, type StudentFilter } from '@/lib/doctorFilters';
import { EVIDENCE_LABEL, type EvidenceLevel } from '@/lib/swapEvidence';

type SkillSwap = {
  id: string;
  giveSkill: string;
  takeSkill: string;
  from: Student;
  to: Student;
  skillGrades: { studentId: string; grade: number; feedback: string | null }[];
  // per student: the skill they learned and their AI exam result (null = no exam yet)
  exams: Record<string, { skill: string; exam: ExamResult }>;
  // proof that the swap happened: exams attempted, and what each student wrote in the shared room
  evidence: {
    level: EvidenceLevel;
    examsTaken: number;
    activeSides: number;
    roomItems: Record<string, number>;
  };
};

const SKILL_MAX = 10;

function ExamBonus({
  skill,
  exam,
  grade,
}: {
  skill: string;
  exam: ExamResult;
  grade: number | null; // the doctor's saved grade, null if not graded yet
}) {
  const info = bonusForExam(exam);
  return (
    <div className={`mb-2 rounded-lg border px-3 py-2 text-sm ${COLOR_CLASS[info.color]}`}>
      <p className="font-semibold">
        امتحان الـ AI ({skill}):{' '}
        {exam && exam.score !== null ? `${exam.score}%` : '—'} · {info.label}
        {exam && exam.attempts > 0 && <span className="mr-2 text-xs font-normal">المحاولات: {exam.attempts}</span>}
      </p>
      <p className="text-xs">
        البونص: {info.bonus > 0 ? `+${info.bonus}` : '0'}
        {grade !== null && <span className="mr-2 font-bold">· الإجمالي: {grade + info.bonus} (درجتك {grade} + بونص {info.bonus})</span>}
      </p>
    </div>
  );
}

const EVIDENCE_COLOR: Record<EvidenceLevel, BonusColor> = { VERIFIED: 'green', PARTIAL: 'amber', NONE: 'red' };

function EvidenceBadge({ swap }: { swap: SkillSwap }) {
  const ev = swap.evidence;
  if (!ev) return null;
  const meta = EVIDENCE_LABEL[ev.level];
  const items = (id: string) => ev.roomItems?.[id] ?? 0;
  return (
    <div className={`mb-3 rounded-lg border px-3 py-2 text-sm ${COLOR_CLASS[EVIDENCE_COLOR[ev.level]]}`}>
      <p className="font-semibold">فحص المسار: {meta.label}</p>
      <p className="text-xs">
        الامتحانات اللي اتحلّت: {ev.examsTaken} من 2 · نشاط الغرفة: {items(swap.from.id)} عنصر من {studentName(swap.from)} و
        {items(swap.to.id)} من {studentName(swap.to)}
      </p>
      {ev.level === 'NONE' && <p className="text-xs">{meta.hint}. اتأكدي إن التبادل حصل قبل التقييم.</p>}
    </div>
  );
}

export default function DoctorSkillsGradingPage() {
  const { isAuthenticated, isDoctor, gate } = useDoctorGate();

  const [swaps, setSwaps] = useState<SkillSwap[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [filter, setFilter] = useState<StudentFilter>(ALL_STUDENTS);
  const [evidenceFilter, setEvidenceFilter] = useState<'ALL' | EvidenceLevel>('ALL');

  // Split by department and year. A swap stays in the list if at least one of its students matches,
  // and only the matching students are shown inside it.
  const visibleSwaps = swaps.filter(
    (s) =>
      (matchesFilter(s.from, filter) || matchesFilter(s.to, filter)) &&
      (evidenceFilter === 'ALL' || s.evidence?.level === evidenceFilter)
  );

  const setDraft = (key: string, patch: Partial<Draft>) =>
    setDrafts((prev) => {
      const existing = prev[key] || { grade: '', feedback: '' };
      return { ...prev, [key]: { ...existing, ...patch } };
    });

  const loadSwaps = useCallback(async () => {
    setLoading(true);
    setNotice(null);
    try {
      const res = await fetch('/api/instructor/skill-exchanges', { credentials: 'include' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تحميل تبادل المهارات');
      const list: SkillSwap[] = data.swaps;
      setSwaps(list);
      const seeded: Record<string, Draft> = {};
      for (const s of list) {
        for (const st of [s.from, s.to]) {
          const existing = s.skillGrades.find((g) => g.studentId === st.id);
          seeded[`${s.id}:${st.id}`] = {
            grade: existing ? String(existing.grade) : '',
            feedback: existing?.feedback ?? '',
          };
        }
      }
      setDrafts((prev) => ({ ...seeded, ...prev }));
    } catch (e) {
      setNotice({ type: 'err', text: (e as Error).message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !isDoctor) return;
    loadSwaps();
  }, [isAuthenticated, isDoctor, loadSwaps]);

  const saveSkill = async (swap: SkillSwap, student: Student) => {
    const key = `${swap.id}:${student.id}`;
    const d = drafts[key] ?? { grade: '', feedback: '' };
    const grade = parseGrade(d.grade, SKILL_MAX);
    if (grade === null) {
      setNotice({ type: 'err', text: `الدرجة لازم تكون رقم من 0 لـ ${SKILL_MAX} (${studentName(student)})` });
      return;
    }
    setSavingKey(key);
    try {
      await postJson('/api/instructor/skill-grades', {
        swapId: swap.id,
        studentId: student.id,
        grade,
        feedback: d.feedback,
      });
      setSwaps((prev) =>
        prev.map((s) =>
          s.id !== swap.id
            ? s
            : {
                ...s,
                skillGrades: [
                  ...s.skillGrades.filter((g) => g.studentId !== student.id),
                  { studentId: student.id, grade, feedback: d.feedback || null },
                ],
              }
        )
      );
      setNotice({ type: 'ok', text: `اتسجلت درجة ${studentName(student)} في تبادل المهارات` });
    } catch (e) {
      setNotice({ type: 'err', text: (e as Error).message });
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <DoctorShell>
      <div dir="rtl" className="min-h-screen bg-bg-cream pb-12">
        <div className="section-container py-8">
          <h1 className="mb-1 text-2xl font-extrabold">لوحة الدكتور: تبادل المهارات</h1>
          <p className="mb-6 text-sm text-gray-600">
            الدرجة من {SKILL_MAX}، والبونص بيتحسب من نتيجة امتحان الـ AI.
          </p>

          {gate ?? (
            <>
              <StudentFilters
                students={swaps.flatMap((s) => [s.from, s.to])}
                value={filter}
                onChange={setFilter}
              />
              <NoticeBar notice={notice} />

                  <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-gray-600">البونص حسب درجة الامتحان:</span>
                    {BONUS_TIERS.map((t) => (
                      <span key={t.min} className={`rounded-full border px-3 py-1 ${COLOR_CLASS[t.color]}`}>
                        {t.min}% فأكتر: +{t.bonus} ({t.label})
                      </span>
                    ))}
                    <span className={`rounded-full border px-3 py-1 ${COLOR_CLASS.red}`}>رسب: 0</span>
                    <span className={`rounded-full border px-3 py-1 ${COLOR_CLASS.gray}`}>مفيش امتحان: 0</span>
                  </div>

                  <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-gray-600">فحص المسار:</span>
                    {(
                      [
                        ['ALL', 'الكل'],
                        ['VERIFIED', 'متحقق'],
                        ['PARTIAL', 'جزئي'],
                        ['NONE', 'مفيش دليل'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={evidenceFilter === id}
                        onClick={() => setEvidenceFilter(id)}
                        className={`rounded-full border px-3 py-1 font-semibold ${
                          evidenceFilter === id
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                            : 'border-gray-300 bg-white text-gray-700'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {loading && <p className="text-sm text-gray-500">بيتحمل...</p>}
                  {!loading && visibleSwaps.length === 0 && (
                    <p className="rounded-2xl bg-white p-6 text-center text-gray-600">
                      {swaps.length === 0
                        ? 'مفيش تبادلات مهارات مقبولة لسه.'
                        : 'مفيش تبادلات مطابقة للقسم والفرقة والفحص المختارين.'}
                    </p>
                  )}

                  <div className="flex flex-col gap-3">
                    {visibleSwaps.map((swap) => (
                      <div key={swap.id} className="rounded-2xl border border-gray-200 bg-white p-4">
                        <p className="mb-3 font-bold">
                          {studentName(swap.from)} ⇄ {studentName(swap.to)}
                        </p>
                        <p className="mb-3 text-sm text-gray-600">
                          المهارات: {swap.giveSkill} ⇄ {swap.takeSkill}
                        </p>
                        <EvidenceBadge swap={swap} />
                        <div className="flex flex-col gap-3">
                          {[swap.from, swap.to].filter((st) => matchesFilter(st, filter)).map((st) => {
                            const key = `${swap.id}:${st.id}`;
                            const saved = swap.skillGrades.find((g) => g.studentId === st.id);
                            const learned = swap.exams?.[st.id];
                            return (
                              <div key={key} className="rounded-xl bg-bg-cream p-3">
                                <p className="mb-2 text-sm font-semibold">
                                  {studentName(st)}
                                  <span className="mr-2 text-xs text-gray-500">{st.college || ''}</span>
                                </p>
                                <ExamBonus
                                  skill={learned?.skill ?? ''}
                                  exam={learned?.exam ?? null}
                                  grade={saved ? saved.grade : null}
                                />
                                <GradeEditor
                                  max={SKILL_MAX}
                                  draft={drafts[key] ?? { grade: '', feedback: '' }}
                                  saving={savingKey === key}
                                  onChange={(patch) => setDraft(key, patch)}
                                  onSave={() => saveSkill(swap, st)}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
            </>
          )}
        </div>
      </div>
    </DoctorShell>
  );
}
