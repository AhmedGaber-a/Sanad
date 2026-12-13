'use client';
// src/app/instructor/grading/projects/page.tsx
// لوحة الدكتور: تقييم المشاريع العملية (فردي وجماعي)، الدرجة من 20 لكل طالب.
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
  Stat,
  parseGrade,
  postJson,
  studentName,
  useDoctorGate,
  type Draft,
  type Notice,
  type Student,
} from '@/components/doctor/gradingShared';
import { ALL_STUDENTS, matchesFilter, type StudentFilter, YEAR_NAMES } from '@/lib/doctorFilters';
import { useLanguage } from '@/lib/context/LanguageContext';
import type { BonusColor } from '@/lib/skillBonus';

type ProjectRow = {
  key: string;
  mode: 'SOLO' | 'TEAM';
  project: { id: string; title: string };
  team: { id: string; name: string } | null;
  student: Student;
  work: { name: string | null; url: string | null; status: string | null; submittedAt: string | null };
  grade: { grade: number; feedback: string | null } | null;
};

const STATUS: Record<string, { label: string; tone: BonusColor }> = {
  APPROVED: { label: 'مقبول', tone: 'green' },
  PENDING: { label: 'قيد المراجعة', tone: 'amber' },
  REJECTED: { label: 'مرفوض', tone: 'red' },
};

const MODES = [
  ['SOLO', 'فردي'],
  ['TEAM', 'جماعي'],
] as const;

const PROJECT_MAX = 20;

export default function DoctorProjectsGradingPage() {
  const { isAuthenticated, isDoctor, gate } = useDoctorGate();
  const { t, lang } = useLanguage();

  const [projectMode, setProjectMode] = useState<'SOLO' | 'TEAM'>('SOLO');
  const [rows, setRows] = useState<ProjectRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [filter, setFilter] = useState<StudentFilter>(ALL_STUDENTS);

  const MODES = useMemo(() => [
    ['SOLO', t('instr.grading.soloMode')],
    ['TEAM', t('instr.grading.teamMode')],
  ] as const, [t]);

  const STATUS = useMemo((): Record<string, { label: string; tone: BonusColor }> => ({
    APPROVED: { label: t('instr.submissions.approvedStatus'), tone: 'green' },
    PENDING: { label: t('instr.submissions.pendingStatus'), tone: 'amber' },
    REJECTED: { label: t('instr.submissions.rejectedStatus'), tone: 'red' },
  }), [t]);

  // Split by department and year.
  const visibleRows = rows.filter((r) => matchesFilter(r.student, filter));
  const gradedCount = visibleRows.filter((r) => r.grade).length;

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

  useEffect(() => {
    if (!isAuthenticated || !isDoctor) return;
    loadProjects(projectMode);
  }, [isAuthenticated, isDoctor, projectMode, loadProjects]);

  const saveProject = async (row: ProjectRow) => {
    const d = drafts[row.key] ?? { grade: '', feedback: '' };
    const grade = parseGrade(d.grade, PROJECT_MAX);
    if (grade === null) {
      setNotice({ type: 'err', text: `${t('instr.grading.rangeError')} ${PROJECT_MAX} (${studentName(row.student)})` });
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
      setNotice({ type: 'ok', text: `${t('instr.grading.gradeSaved')} (${studentName(row.student)})` });
    } catch (e) {
      setNotice({ type: 'err', text: (e as Error).message });
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <DoctorShell>
      <PageHeader
        title={t('instr.grading.projectsTitle')}
        subtitle={t('instr.grading.projectsSubtitle')}
        actions={<Segmented label={t('instr.grading.projectLabel')} value={projectMode} options={MODES} onChange={setProjectMode} />}
      />

      {gate ?? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Stat label={t('instr.projects.submissions')} value={visibleRows.length} />
            <Stat label={t('instr.grading.graded')} value={gradedCount} />
            <Stat label={t('instr.grading.awaitingGrade')} value={visibleRows.length - gradedCount} />
          </div>

          <StudentFilters students={rows.map((r) => r.student)} value={filter} onChange={setFilter} />
          <NoticeBar notice={notice} />

          {loading && <p className="text-sm text-slate-500">{t('instr.grading.loading')}</p>}
          {!loading && visibleRows.length === 0 && (
            <EmptyState>
              {rows.length === 0
                ? (projectMode === 'SOLO' ? t('instr.grading.noSoloSubs') : t('instr.grading.noTeamSubs'))
                : t('instr.grading.noMatches')}
            </EmptyState>
          )}

          <div className="flex flex-col gap-3">
            {visibleRows.map((row) => {
              const safeUrl = row.work.url && /^(https?:\/\/|\/)/.test(row.work.url) ? row.work.url : null;
              const status = row.work.status ? STATUS[row.work.status] : undefined;
              return (
                <Card
                  key={row.key}
                  className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={studentName(row.student)} />
                    <div className="min-w-0">
                      <p className="truncate font-bold text-sanad-navy">{studentName(row.student)}</p>
                      <p className="truncate text-xs text-slate-500">
                        {row.student.college || '—'}
                        {row.student.academicYear ? ` · ${lang === 'ar' ? (YEAR_NAMES[row.student.academicYear] || `الفرقة ${row.student.academicYear}`) : `${t('instr.students.yearPrefix')} ${row.student.academicYear}`}` : ''}
                      </p>
                      <div className="mt-1">
                        {row.grade ? (
                          <Pill tone="green">{t('instr.grading.graded')} · {row.grade.grade}/{PROJECT_MAX}</Pill>
                        ) : (
                          <Pill>{t('instr.grading.awaitingGrade')}</Pill>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <p className="truncate text-sm font-semibold text-text-primary">{row.project.title}</p>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {row.team && <span className="text-slate-500">{t('instr.grading.teamLabel')} {row.team.name}</span>}
                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-sanad-blue underline-offset-2 hover:underline"
                        >
                          {t('instr.grading.openFile')} ↗
                        </a>
                      ) : (
                        <span className="text-slate-400">{t('instr.grading.noSubLink')}</span>
                      )}
                      {status && <Pill tone={status.tone}>{status.label}</Pill>}
                    </div>
                  </div>

                  <GradeEditor
                    max={PROJECT_MAX}
                    draft={drafts[row.key] ?? { grade: '', feedback: '' }}
                    saving={savingKey === row.key}
                    onChange={(patch) => setDraft(row.key, patch)}
                    onSave={() => saveProject(row)}
                  />
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </DoctorShell>
  );
}
