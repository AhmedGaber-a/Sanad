'use client';
// src/app/instructor/grading/projects/page.tsx
// لوحة الدكتور: تقييم المشاريع العملية (فردي وجماعي)، الدرجة من 20 لكل طالب.
import React, { useCallback, useEffect, useState } from 'react';
import { DoctorShell } from '@/components/doctor/DoctorShell';
import { StudentFilters } from '@/components/doctor/StudentFilters';
import {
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
import { ALL_STUDENTS, matchesFilter, type StudentFilter } from '@/lib/doctorFilters';

type ProjectRow = {
  key: string;
  mode: 'SOLO' | 'TEAM';
  project: { id: string; title: string };
  team: { id: string; name: string } | null;
  student: Student;
  work: { name: string | null; url: string | null; status: string | null; submittedAt: string | null };
  grade: { grade: number; feedback: string | null } | null;
};

const STATUS_LABEL: Record<string, string> = {
  APPROVED: 'مقبول',
  PENDING: 'قيد المراجعة',
  REJECTED: 'مرفوض',
};

const PROJECT_MAX = 20;

export default function DoctorProjectsGradingPage() {
  const { isAuthenticated, isDoctor, gate } = useDoctorGate();

  const [projectMode, setProjectMode] = useState<'SOLO' | 'TEAM'>('SOLO');
  const [rows, setRows] = useState<ProjectRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [filter, setFilter] = useState<StudentFilter>(ALL_STUDENTS);

  // Split by department and year.
  const visibleRows = rows.filter((r) => matchesFilter(r.student, filter));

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

  return (
    <DoctorShell>
      <div dir="rtl" className="min-h-screen bg-bg-cream pb-12">
        <div className="section-container py-8">
          <h1 className="mb-1 text-2xl font-extrabold">لوحة الدكتور: المشاريع العملية</h1>
          <p className="mb-6 text-sm text-gray-600">تقييم المشاريع الفردية والجماعية، الدرجة من {PROJECT_MAX}.</p>

          {gate ?? (
            <>
              <StudentFilters students={rows.map((r) => r.student)} value={filter} onChange={setFilter} />
              <NoticeBar notice={notice} />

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
        </div>
      </div>
    </DoctorShell>
  );
}
