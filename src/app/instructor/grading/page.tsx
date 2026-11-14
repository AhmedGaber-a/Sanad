'use client';
// src/app/instructor/grading/page.tsx
// لوحة الدكتور: تقييم أعمال السنة.
// - المشاريع العملية: تبويب فردي وتبويب جماعي، الدرجة من 20 لكل طالب.
// - تبادل المهارات: الطلبة اللي تبادلوا مهارات، الدرجة من 10 لكل طالب.
import React, { useCallback, useEffect, useState } from 'react';
import { DoctorShell } from '@/components/doctor/DoctorShell';
import { useAuth } from '@/lib/context/AuthContext';
import { BONUS_TIERS, bonusForExam, type BonusColor, type ExamResult } from '@/lib/skillBonus';
import { StudentFilters } from '@/components/doctor/StudentFilters';
import { ALL_STUDENTS, matchesFilter, type StudentFilter } from '@/lib/doctorFilters';
import { EVIDENCE_LABEL, type EvidenceLevel } from '@/lib/swapEvidence';

type Student = {
  id: string;
  name: string;
  fullName: string | null;
  college: string | null;
  academicYear: number | null;
};

type ProjectRow = {
  key: string;
  mode: 'SOLO' | 'TEAM';
  project: { id: string; title: string };
  team: { id: string; name: string } | null;
  student: Student;
  work: { name: string | null; url: string | null; status: string | null; submittedAt: string | null };
  grade: { grade: number; feedback: string | null } | null;
};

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

type Draft = { grade: string; feedback: string };
type Notice = { type: 'ok' | 'err'; text: string } | null;

const STATUS_LABEL: Record<string, string> = {
  APPROVED: 'مقبول',
  PENDING: 'قيد المراجعة',
  REJECTED: 'مرفوض',
};

const PROJECT_MAX = 20;
const SKILL_MAX = 10;

function studentName(s: Student) {
  return s.fullName || s.name;
}

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'حصل خطأ، حاول تاني');
  return data;
}

const COLOR_CLASS: Record<BonusColor, string> = {
  green: 'bg-green-100 text-green-800 border-green-300',
  blue: 'bg-blue-100 text-blue-800 border-blue-300',
  amber: 'bg-amber-100 text-amber-800 border-amber-300',
  red: 'bg-red-100 text-red-700 border-red-300',
  gray: 'bg-gray-100 text-gray-600 border-gray-300',
};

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

function parseGrade(raw: string, max: number): number | null {
  if (raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : null;
}

function GradeEditor({
  max,
  draft,
  saving,
  onChange,
  onSave,
}: {
  max: number;
  draft: Draft;
  saving: boolean;
  onChange: (patch: Partial<Draft>) => void;
  onSave: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="number"
        min={0}
        max={max}
        step={1}
        inputMode="numeric"
        value={draft.grade}
        onChange={(e) => onChange({ grade: e.target.value })}
        aria-label={`الدرجة من ${max}`}
        className="w-20 rounded-lg border border-gray-300 px-2 py-1 text-center"
      />
      <span className="text-sm text-gray-500">/ {max}</span>
      <input
        value={draft.feedback}
        onChange={(e) => onChange({ feedback: e.target.value })}
        placeholder="ملاحظات (اختياري)"
        className="min-w-[160px] flex-1 rounded-lg border border-gray-300 px-2 py-1 text-sm"
      />
      <button
        type="button"
        onClick={onSave}
        disabled={saving}
        className="rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-bold text-white disabled:opacity-50"
      >
        {saving ? 'بيتحفظ...' : 'حفظ'}
      </button>
    </div>
  );
}

export default function DoctorGradingPage() {
  const { user, isAuthenticated } = useAuth();
  const isDoctor = user?.userRole === 'INSTRUCTOR';

  const [tab, setTab] = useState<'projects' | 'skills'>('projects');
  const [projectMode, setProjectMode] = useState<'SOLO' | 'TEAM'>('SOLO');
  const [rows, setRows] = useState<ProjectRow[]>([]);
  const [swaps, setSwaps] = useState<SkillSwap[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [filter, setFilter] = useState<StudentFilter>(ALL_STUDENTS);
  const [evidenceFilter, setEvidenceFilter] = useState<'ALL' | EvidenceLevel>('ALL');

  // Split by department and year. A swap stays in the list if at least one of its students matches,
  // and only the matching students are shown inside it.
  const visibleRows = rows.filter((r) => matchesFilter(r.student, filter));
  const visibleSwaps = swaps.filter(
    (s) =>
      (matchesFilter(s.from, filter) || matchesFilter(s.to, filter)) &&
      (evidenceFilter === 'ALL' || s.evidence?.level === evidenceFilter)
  );
  const filterStudents: Student[] = [...rows.map((r) => r.student), ...swaps.flatMap((s) => [s.from, s.to])];

  const setDraft = (key: string, patch: Partial<Draft>) =>
    setDrafts((prev) => {
      const existing = prev[key] || { grade: '', feedback: '' };
      return { ...prev, [key]: { ...existing, ...patch } };
    });

  const loadProjects = useCallback(async (mode: 'SOLO' | 'TEAM') => {
    setLoading(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/instructor/projects?type=${mode}`, { credentials: 'include' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تحميل المشاريع');
      const list: ProjectRow[] = data.rows;
      setRows(list);
      const seeded: Record<string, Draft> = {};
      for (const r of list) {
        seeded[r.key] = { grade: r.grade ? String(r.grade.grade) : '', feedback: r.grade?.feedback ?? '' };
      }
      setDrafts((prev) => ({ ...seeded, ...prev }));
    } catch (e) {
      setNotice({ type: 'err', text: (e as Error).message });
    } finally {
      setLoading(false);
    }
  }, []);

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
    if (tab === 'projects') loadProjects(projectMode);
    else loadSwaps();
  }, [isAuthenticated, isDoctor, tab, projectMode, loadProjects, loadSwaps]);

  const saveProject = async (row: ProjectRow) => {
    const d = drafts[row.key] ?? { grade: '', feedback: '' };
    const grade = parseGrade(d.grade, PROJECT_MAX);
    if (grade === null) {
      setNotice({ type: 'err', text: `الدرجة لازم تكون رقم من 0 لـ ${PROJECT_MAX} (${studentName(row.student)})` });
      return;
    }
    setSavingKey(row.key);
    try {
      const data = await postJson('/api/instructor/project-grades', {
        projectId: row.project.id,
        studentId: row.student.id,
        grade,
        feedback: d.feedback,
      });
      setRows((prev) =>
        prev.map((r) =>
          r.key === row.key ? { ...r, grade: { grade: data.grade.grade, feedback: data.grade.feedback } } : r
        )
      );
      setNotice({ type: 'ok', text: `اتسجلت درجة ${studentName(row.student)}` });
    } catch (e) {
      setNotice({ type: 'err', text: (e as Error).message });
    } finally {
      setSavingKey(null);
    }
  };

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

  const gate = !isAuthenticated ? (
    <p className="rounded-2xl bg-white p-6 text-center">سجّل دخولك عشان تشوف لوحة الدكتور.</p>
  ) : !isDoctor ? (
    <p className="rounded-2xl bg-white p-6 text-center">الصفحة دي للدكاترة بس.</p>
  ) : null;

  return (
    <DoctorShell>
      <div dir="rtl" className="min-h-screen bg-bg-cream pb-12">
        <div className="section-container py-8">
          <h1 className="mb-1 text-2xl font-extrabold">لوحة الدكتور: تقييم أعمال السنة</h1>
          <p className="mb-6 text-sm text-gray-600">
            المشاريع العملية من 20، وتبادل المهارات من 10 (والبونص بيتحسب من نتيجة امتحان الـ AI).
          </p>

          {gate ?? (
            <>
              <div className="mb-4 flex gap-2">
                {(
                  [
                    ['projects', 'المشاريع العملية'],
                    ['skills', 'تبادل المهارات'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={`rounded-full px-5 py-2 text-sm font-bold ${
                      tab === id ? 'bg-indigo-600 text-white' : 'bg-white text-gray-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <StudentFilters students={filterStudents} value={filter} onChange={setFilter} />

              {notice && (
                <div
                  role="status"
                  className={`mb-4 rounded-xl px-4 py-2 text-sm ${
                    notice.type === 'ok' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'
                  }`}
                >
                  {notice.text}
                </div>
              )}

              {tab === 'projects' && (
                <>
                  <div className="mb-4 flex gap-2">
                    {(
                      [
                        ['SOLO', 'فردي'],
                        ['TEAM', 'جماعي'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setProjectMode(id)}
                        className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${
                          projectMode === id ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-gray-300 bg-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {loading && <p className="text-sm text-gray-500">بيتحمل...</p>}
                  {!loading && visibleRows.length === 0 && (
                    <p className="rounded-2xl bg-white p-6 text-center text-gray-600">
                      {rows.length === 0
                        ? `مفيش طلبة سلّموا مشاريع ${projectMode === 'SOLO' ? 'فردية' : 'جماعية'} لسه.`
                        : 'مفيش طلبة في القسم والفرقة المختارين.'}
                    </p>
                  )}

                  <div className="flex flex-col gap-3">
                    {visibleRows.map((row) => (
                      <div key={row.key} className="rounded-2xl border border-gray-200 bg-white p-4">
                        <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-bold">{studentName(row.student)}</p>
                            <p className="text-xs text-gray-500">
                              {row.student.college || '—'}
                              {row.student.academicYear ? ` · الفرقة ${row.student.academicYear}` : ''}
                            </p>
                          </div>
                          <div className="text-left text-sm">
                            <p className="font-semibold">{row.project.title}</p>
                            {row.team && <p className="text-xs text-gray-500">الفريق: {row.team.name}</p>}
                          </div>
                        </div>

                        <div className="mb-3 text-sm">
                          {row.work.url && (row.work.url.startsWith('https://') || row.work.url.startsWith('http://') || row.work.url.startsWith('/')) ? (
                            <a href={row.work.url} target="_blank" rel="noreferrer" className="text-indigo-600 underline">
                              فتح التسليم
                            </a>
                          ) : (
                            <span className="text-gray-500">مفيش رابط تسليم</span>
                          )}
                          {row.work.status && (
                            <span className="mr-3 text-gray-500">
                              · {STATUS_LABEL[row.work.status] ?? row.work.status}
                            </span>
                          )}
                        </div>

                        <GradeEditor
                          max={PROJECT_MAX}
                          draft={drafts[row.key] ?? { grade: '', feedback: '' }}
                          saving={savingKey === row.key}
                          onChange={(patch) => setDraft(row.key, patch)}
                          onSave={() => saveProject(row)}
                        />
                      </div>
                    ))}
                  </div>
                </>
              )}

              {tab === 'skills' && (
                <>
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

                  {loading && <p className="text-sm text-gray-500">بيتحمل...</p>}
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
            </>
          )}
        </div>
      </div>
    </DoctorShell>
  );
}
