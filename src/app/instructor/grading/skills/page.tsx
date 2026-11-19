'use client';
// src/app/instructor/grading/skills/page.tsx
// لوحة الدكتور: تقييم تبادل المهارات، الدرجة من 10 لكل طالب + بونص امتحان الـ AI + فحص المسار.
import React, { useCallback, useEffect, useState } from 'react';
import { DoctorShell } from '@/components/doctor/DoctorShell';
import { StudentFilters } from '@/components/doctor/StudentFilters';
import {
  Avatar,
  Card,
  EmptyState,
  GradeEditor,
  NoticeBar,
  PageHeader,
  Pill,
  Segmented,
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

const EVIDENCE_TONE: Record<EvidenceLevel, BonusColor> = { VERIFIED: 'green', PARTIAL: 'amber', NONE: 'red' };

const EVIDENCE_FILTERS = [
  ['ALL', 'الكل'],
  ['VERIFIED', 'متحقق'],
  ['PARTIAL', 'جزئي'],
  ['NONE', 'مفيش دليل'],
] as const;

function ExamBonus({ skill, exam, grade }: { skill: string; exam: ExamResult; grade: number | null }) {
  const info = bonusForExam(exam);
  return (
    <div className="mb-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 ring-1 ring-inset ring-slate-200">
        <div className="min-w-0 text-xs">
          <p className="truncate font-semibold text-slate-700">امتحان الـ AI · {skill || '—'}</p>
          <p className="text-slate-500">
            {exam && exam.score !== null ? `${exam.score}%` : '—'}
            {exam && exam.attempts > 0 ? ` · المحاولات ${exam.attempts}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Pill tone={info.color}>{info.label}</Pill>
          <span className="text-sm font-bold tabular-nums text-brand-navy">
            بونص {info.bonus > 0 ? `+${info.bonus}` : '0'}
          </span>
        </div>
      </div>
      {grade !== null && (
        <p className="mt-2 text-xs text-slate-600">
          الإجمالي <span className="font-bold text-brand-navy tabular-nums">{grade + info.bonus}</span> = درجتك {grade} +
          بونص {info.bonus}
        </p>
      )}
    </div>
  );
}

function EvidenceBadge({ swap }: { swap: SkillSwap }) {
  const ev = swap.evidence;
  if (!ev) return null;
  const meta = EVIDENCE_LABEL[ev.level];
  const items = (id: string) => ev.roomItems?.[id] ?? 0;
  return (
    <div className="text-right">
      <Pill tone={EVIDENCE_TONE[ev.level]}>فحص المسار: {meta.label}</Pill>
      <p className="mt-1 text-xs text-slate-500">
        امتحانات {ev.examsTaken}/2 · الغرفة: {items(swap.from.id)} / {items(swap.to.id)}
      </p>
      {ev.level === 'NONE' && <p className="mt-0.5 text-xs text-rose-600">{meta.hint}. اتأكدي إن التبادل حصل قبل التقييم.</p>}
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
      <PageHeader
        title="تبادل المهارات"
        subtitle={`تقييم الطلبة اللي تبادلوا مهارات. الدرجة من ${SKILL_MAX}، والبونص بيتحسب من امتحان الـ AI.`}
      />

      {gate ?? (
        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-3 p-4">
            <p className="text-xs font-bold text-slate-500">شرائح البونص من امتحان الـ AI</p>
            <div className="flex flex-wrap gap-2">
              {BONUS_TIERS.map((t) => (
                <Pill key={t.min} tone={t.color}>
                  {t.min}%+ · +{t.bonus} {t.label}
                </Pill>
              ))}
              <Pill tone="red">رسب · 0</Pill>
              <Pill>مفيش امتحان · 0</Pill>
            </div>
          </Card>

          <StudentFilters
            students={swaps.flatMap((s) => [s.from, s.to])}
            value={filter}
            onChange={setFilter}
          />

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-bold text-slate-500">فحص المسار</span>
            <Segmented label="فحص المسار" value={evidenceFilter} options={EVIDENCE_FILTERS} onChange={setEvidenceFilter} />
          </div>

          <NoticeBar notice={notice} />

          {loading && <p className="text-sm text-slate-500">بيتحمل...</p>}
          {!loading && visibleSwaps.length === 0 && (
            <EmptyState>
              {swaps.length === 0
                ? 'مفيش تبادلات مهارات مقبولة لسه.'
                : 'مفيش تبادلات مطابقة للقسم والفرقة والفحص المختارين.'}
            </EmptyState>
          )}

          <div className="flex flex-col gap-4">
            {visibleSwaps.map((swap) => {
              const sides = [swap.from, swap.to].filter((st) => matchesFilter(st, filter));
              return (
                <Card key={swap.id} className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-brand-navy">
                        {studentName(swap.from)} <span className="text-slate-400">⇄</span> {studentName(swap.to)}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        المهارات: {swap.giveSkill} ⇄ {swap.takeSkill}
                      </p>
                    </div>
                    <EvidenceBadge swap={swap} />
                  </div>

                  <div className={`grid gap-3 ${sides.length > 1 ? 'md:grid-cols-2' : ''}`}>
                    {sides.map((st) => {
                      const key = `${swap.id}:${st.id}`;
                      const saved = swap.skillGrades.find((g) => g.studentId === st.id);
                      const learned = swap.exams?.[st.id];
                      return (
                        <div key={key} className="rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200/70">
                          <div className="mb-3 flex items-center gap-3">
                            <Avatar name={studentName(st)} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-text-primary">{studentName(st)}</p>
                              <p className="truncate text-xs text-slate-500">{st.college || ''}</p>
                            </div>
                          </div>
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
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </DoctorShell>
  );
}
