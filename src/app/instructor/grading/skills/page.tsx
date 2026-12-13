'use client';
// src/app/instructor/grading/skills/page.tsx
// لوحة الدكتور: تقييم تبادل المهارات، الدرجة من 10 لكل طالب + بونص امتحان الـ AI + فحص المسار.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { bonusForExam, type BonusColor, type ExamResult } from '@/lib/skillBonus';
import { ALL_STUDENTS, matchesFilter, type StudentFilter } from '@/lib/doctorFilters';
import { useLanguage } from '@/lib/context/LanguageContext';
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
  const { t } = useLanguage();
  const info = bonusForExam(exam);
  return (
    <div className="mb-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 ring-1 ring-inset ring-slate-200">
        <div className="min-w-0 text-xs">
          <p className="truncate font-semibold text-slate-700">{t('instr.grading.examLabel')} · {skill || '—'}</p>
          <p className="text-slate-500">
            {exam && exam.score !== null ? `${t('instr.grading.examScore')} ${exam.score}%` : t('instr.grading.examNotTaken')}
            {exam && exam.attempts > 0 ? ` · ${t('instr.grading.examAttempts')} ${exam.attempts}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Pill tone={info.color}>{info.label}</Pill>
        </div>
      </div>
      {grade !== null && (
        <p className="mt-2 text-xs text-slate-600">
          {t('instr.grading.gradeApproved')} <span className="font-bold text-sanad-navy tabular-nums">{grade}</span> {t('instr.grading.outOf10')} {t('instr.grading.bonusPending')}
        </p>
      )}
    </div>
  );
}

function EvidenceBadge({ swap }: { swap: SkillSwap }) {
  const { t } = useLanguage();
  const ev = swap.evidence;
  if (!ev) return null;
  const meta = EVIDENCE_LABEL[ev.level] ?? EVIDENCE_LABEL.NONE;
  const tone = EVIDENCE_TONE[ev.level] ?? 'gray';
  const items = (id: string) => ev.roomItems?.[id] ?? 0;
  return (
    <div className="text-right">
      <Pill tone={tone}>{t('instr.grading.auditLabel')} {meta.label}</Pill>
      <p className="mt-1 text-xs text-slate-500">
        {ev.examsTaken}/2 · {items(swap.from.id)} / {items(swap.to.id)}
      </p>
      {ev.level === 'NONE' && <p className="mt-0.5 text-xs text-rose-600">{meta.hint}</p>}
    </div>
  );
}

export default function DoctorSkillsGradingPage() {
  const { isAuthenticated, isDoctor, gate } = useDoctorGate();
  const { t } = useLanguage();

  const [swaps, setSwaps] = useState<SkillSwap[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [filter, setFilter] = useState<StudentFilter>(ALL_STUDENTS);
  const [evidenceFilter, setEvidenceFilter] = useState<'ALL' | EvidenceLevel>('ALL');

  const EVIDENCE_FILTERS = useMemo(() => [
    ['ALL', t('instr.grading.allEvidence')],
    ['VERIFIED', t('instr.grading.verified')],
    ['PARTIAL', t('instr.grading.partial')],
    ['NONE', t('instr.grading.noEvidence')],
  ] as const, [t]);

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
      setNotice({ type: 'err', text: `${t('instr.grading.rangeError')} ${SKILL_MAX} (${studentName(student)})` });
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
      setNotice({ type: 'ok', text: `${t('instr.grading.gradeSaved')} (${studentName(student)})` });
    } catch (e) {
      setNotice({ type: 'err', text: (e as Error).message });
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <DoctorShell>
      <PageHeader
        title={t('instr.grading.skillsTitle')}
        subtitle={t('instr.grading.skillsSubtitle')}
      />

      {gate ?? (
        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-1.5 p-4 border border-blue-100 bg-blue-50/50">
            <p className="text-xs font-bold text-sanad-navy">{t('instr.grading.policyTitle')}</p>
            <p className="text-xs text-slate-600 leading-relaxed">
              {t('instr.grading.policyBody')}
            </p>
          </Card>

          <StudentFilters
            students={swaps.flatMap((s) => [s.from, s.to])}
            value={filter}
            onChange={setFilter}
          />

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-bold text-slate-500">{t('instr.grading.auditLabel')}</span>
            <Segmented label={t('instr.grading.auditLabel')} value={evidenceFilter} options={EVIDENCE_FILTERS} onChange={setEvidenceFilter} />
          </div>

          <NoticeBar notice={notice} />

          {loading && <p className="text-sm text-slate-500">{t('instr.grading.loading')}</p>}
          {!loading && visibleSwaps.length === 0 && (
            <EmptyState>
              {swaps.length === 0
                ? t('instr.grading.noSkillRows')
                : t('instr.grading.noSkillMatches')}
            </EmptyState>
          )}

          <div className="flex flex-col gap-4">
            {visibleSwaps.map((swap) => {
              const sides = [swap.from, swap.to].filter((st) => matchesFilter(st, filter));
              return (
                <Card key={swap.id} className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-sanad-navy">
                        {studentName(swap.from)} <span className="text-slate-400">⇄</span> {studentName(swap.to)}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {t('instr.grading.skillsLabel')} {swap.giveSkill} ⇄ {swap.takeSkill}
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
                        <div key={key} className="rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200/70 min-w-0">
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
