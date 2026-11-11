'use client';
// src/app/instructor/grading/page.tsx
// Doctors' coursework grading. Open a task for students (a project, a practical case, or skill exchanges),
// see each student's work, and grade it. Separate from the company ERP.
import React, { useEffect, useMemo, useState } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { useAuth } from '@/lib/context/AuthContext';
import { DEPARTMENTS } from '@/lib/departments';

type Kind = 'PROJECT' | 'CASE' | 'SKILL_EXCHANGE';
type Task = {
  id: string;
  title: string;
  kind: Kind;
  college: string | null;
  dueDate: string | null;
  project: { id: string; title: string } | null;
  gradedCount: number;
};
type Work = { label: string; status: string; grade: number | null } | null;
type StudentRow = {
  id: string;
  name: string;
  fullName: string;
  college: string;
  academicYear: number | null;
  work: Work;
  grade: number | null;
  feedback: string | null;
};
type Exchange = {
  id: string;
  skill: string;
  status: string;
  score: number | null;
  attempts: number;
  teacher: { name: string; college: string };
  learner: { name: string; college: string };
};
type ProjectOption = { id: string; title: string };

const KIND_LABEL: Record<Kind, string> = {
  PROJECT: 'مشروع فريق',
  CASE: 'حالة عملية فردية',
  SKILL_EXCHANGE: 'تبادل مهارات',
};

const STATUS_LABEL: Record<string, string> = {
  APPROVED: 'مقبول',
  PENDING: 'قيد المراجعة',
  REJECTED: 'مرفوض',
  PASSED: 'اجتاز',
  FAILED: 'لم يجتز',
  EXAM_PENDING: 'الامتحان لم يُكمل',
  NONE: 'لم يسلّم',
};

export default function GradingPage() {
  const { user, isAuthenticated } = useAuth();
  const isInstructor = user?.userRole === 'INSTRUCTOR' || user?.userRole === 'ADMIN';

  const [tab, setTab] = useState<'tasks' | 'exchanges'>('tasks');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [selected, setSelected] = useState<string>('');
  const [detail, setDetail] = useState<{ students: StudentRow[] } | null>(null);
  const [drafts, setDrafts] = useState<Record<string, { grade: string; feedback: string }>>({});
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // New task form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState<Kind>('CASE');
  const [projectId, setProjectId] = useState('');
  const [college, setCollege] = useState('');
  const [dueDate, setDueDate] = useState('');

  const loadTasks = async () => {
    const res = await fetch('/api/instructor/tasks', { credentials: 'include', cache: 'no-store' });
    const data = await res.json();
    if (!res.ok) return setError(data.error || 'تعذر تحميل المهام');
    setTasks(data.tasks || []);
  };

  useEffect(() => {
    if (!isAuthenticated || !isInstructor) return;
    loadTasks().catch(() => setError('تعذر الاتصال بالسيرفر'));
    fetch('/api/projects', { credentials: 'include', cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setProjects((d.projects || []).map((p: ProjectOption) => ({ id: p.id, title: p.title }))))
      .catch(() => setProjects([]));
  }, [isAuthenticated, isInstructor]);

  useEffect(() => {
    if (!selected) return;
    setDetail(null);
    fetch(`/api/instructor/tasks/${selected}`, { credentials: 'include', cache: 'no-store' })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) return setError(d.error || 'تعذر تحميل المهمة');
        setError('');
        setDetail({ students: d.students || [] });
        setDrafts({});
      })
      .catch(() => setError('تعذر الاتصال بالسيرفر'));
  }, [selected]);

  useEffect(() => {
    if (tab !== 'exchanges' || !isInstructor) return;
    fetch('/api/instructor/skill-exchanges', { credentials: 'include', cache: 'no-store' })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) return setError(d.error || 'تعذر تحميل التبادلات');
        setExchanges(d.exchanges || []);
      })
      .catch(() => setError('تعذر الاتصال بالسيرفر'));
  }, [tab, isInstructor]);

  const selectedTask = useMemo(() => tasks.find((t) => t.id === selected) || null, [tasks, selected]);

  const createTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    const res = await fetch('/api/instructor/tasks', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        description,
        kind,
        projectId: kind === 'SKILL_EXCHANGE' ? null : projectId || null,
        college: college || null,
        dueDate: dueDate || null,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error || 'تعذر إنشاء المهمة');
    setMessage('اتفتحت المهمة، والطلبة اتبعتلهم إشعار.');
    setTitle('');
    setDescription('');
    setProjectId('');
    setDueDate('');
    await loadTasks();
    setSelected(data.task.id);
  };

  const saveGrade = async (studentId: string) => {
    if (!selected) return;
    const draft: { grade?: string; feedback?: string } = drafts[studentId] || {};
    const current = detail?.students.find((s) => s.id === studentId);
    const gradeValue = draft.grade !== undefined ? draft.grade : current?.grade ?? '';
    const feedbackValue = draft.feedback !== undefined ? draft.feedback : current?.feedback ?? '';
    setBusy(true);
    setError('');
    const res = await fetch('/api/instructor/grades', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId: selected, studentId, grade: gradeValue === '' ? null : Number(gradeValue), feedback: feedbackValue }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error || 'تعذر حفظ الدرجة');
    setMessage('اتحفظت الدرجة.');
    const reload = await fetch(`/api/instructor/tasks/${selected}`, { credentials: 'include', cache: 'no-store' });
    const d = await reload.json();
    setDetail({ students: d.students || [] });
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[studentId];
      return next;
    });
    loadTasks().catch(() => undefined);
  };

  if (!isAuthenticated) {
    return (
      <AppLayout>
        <div className="section-container py-12 text-center text-text-muted">سجّل دخولك عشان تشوف الصفحة دي.</div>
      </AppLayout>
    );
  }

  if (!isInstructor) {
    return (
      <AppLayout>
        <div className="section-container py-12">
          <div className="bg-white rounded-3xl p-10 text-center border border-gray-100">
            <p className="font-bold text-text-primary">الصفحة دي للدكاترة بس</p>
            <p className="text-sm text-text-muted mt-2">لو إنت دكتور، كلم فريق Elite Synergy عشان يفعّلك.</p>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="bg-bg-cream min-h-screen pb-12">
        <div className="section-container py-8">
          <h1 className="text-2xl font-black text-text-primary mb-1">تقييم اعمال السنة</h1>
          <p className="text-sm text-text-muted mb-6">افتح مهمة للطلبة، شوف شغلهم، وادّيهم درجاتهم.</p>

          <div className="flex gap-2 mb-6">
            <button onClick={() => setTab('tasks')} className={`px-4 py-2 rounded-xl text-xs font-bold ${tab === 'tasks' ? 'bg-brand-navy text-white' : 'bg-white text-text-body border border-gray-100'}`}>
              المهام والدرجات
            </button>
            <button onClick={() => setTab('exchanges')} className={`px-4 py-2 rounded-xl text-xs font-bold ${tab === 'exchanges' ? 'bg-brand-navy text-white' : 'bg-white text-text-body border border-gray-100'}`}>
              تبادل المهارات
            </button>
          </div>

          {message && <p className="text-sm text-green-700 mb-4">{message}</p>}
          {error && <p className="text-sm text-red-600 mb-4">{error}</p>}

          {tab === 'exchanges' ? (
            <div className="bg-white rounded-3xl p-5 border border-gray-100 overflow-x-auto">
              {exchanges.length === 0 ? (
                <p className="text-sm text-text-muted">مفيش تبادلات مهارات لسه.</p>
              ) : (
                <table className="w-full text-sm min-w-[640px]">
                  <thead>
                    <tr className="text-start text-text-muted">
                      <th className="text-start py-2">الطالب (بيتعلم)</th>
                      <th className="text-start py-2">المدرّس الزميل</th>
                      <th className="text-start py-2">المهارة</th>
                      <th className="text-start py-2">الحالة</th>
                      <th className="text-start py-2">الدرجة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {exchanges.map((x) => (
                      <tr key={x.id} className="border-t border-gray-100">
                        <td className="py-2">{x.learner.name} · {x.learner.college}</td>
                        <td className="py-2">{x.teacher.name}</td>
                        <td className="py-2">{x.skill}</td>
                        <td className="py-2">{STATUS_LABEL[x.status] || x.status}</td>
                        <td className="py-2">{x.score !== null ? `${x.score}%` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
              <div className="space-y-6">
                <form onSubmit={createTask} className="bg-white rounded-3xl p-5 border border-gray-100 space-y-3">
                  <h2 className="font-extrabold text-text-primary">مهمة جديدة</h2>
                  <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="عنوان المهمة" required minLength={3} maxLength={150} className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm" />
                  <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="وصف مختصر (اختياري)" rows={3} className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm" />
                  <select value={kind} onChange={(e) => setKind(e.target.value as Kind)} className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm">
                    {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
                      <option key={k} value={k}>{KIND_LABEL[k]}</option>
                    ))}
                  </select>
                  {kind !== 'SKILL_EXCHANGE' && (
                    <select value={projectId} onChange={(e) => setProjectId(e.target.value)} required className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm">
                      <option value="">اختار المشروع</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>{p.title}</option>
                      ))}
                    </select>
                  )}
                  <select value={college} onChange={(e) => setCollege(e.target.value)} className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm">
                    <option value="">كل الكليات</option>
                    {DEPARTMENTS.map((d) => (
                      <option key={d.key} value={d.label}>{d.labelAr}</option>
                    ))}
                  </select>
                  <label className="block text-xs text-text-muted">تاريخ التسليم (اختياري)
                    <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm" />
                  </label>
                  <button type="submit" disabled={busy} className="w-full rounded-xl bg-brand-orange text-white py-2 text-sm font-bold disabled:opacity-60">
                    افتح المهمة
                  </button>
                </form>

                <div className="bg-white rounded-3xl p-5 border border-gray-100">
                  <h2 className="font-extrabold text-text-primary mb-3">مهامك</h2>
                  {tasks.length === 0 ? (
                    <p className="text-sm text-text-muted">لسه مفيش مهام.</p>
                  ) : (
                    <ul className="space-y-2">
                      {tasks.map((t) => (
                        <li key={t.id}>
                          <button onClick={() => setSelected(t.id)} className={`w-full text-start rounded-xl px-3 py-2 text-sm ${selected === t.id ? 'bg-brand-navy text-white' : 'bg-bg-cream text-text-body'}`}>
                            <span className="font-bold block">{t.title}</span>
                            <span className="text-xs opacity-80">{KIND_LABEL[t.kind]} · اتقيّم {t.gradedCount}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-3xl p-5 border border-gray-100 overflow-x-auto">
                {!selectedTask ? (
                  <p className="text-sm text-text-muted">اختار مهمة من القائمة عشان تقيّم.</p>
                ) : !detail ? (
                  <p className="text-sm text-text-muted">جاري التحميل...</p>
                ) : detail.students.length === 0 ? (
                  <p className="text-sm text-text-muted">مفيش طلبة ضمن المهمة دي.</p>
                ) : (
                  <table className="w-full text-sm min-w-[720px]">
                    <thead>
                      <tr className="text-start text-text-muted">
                        <th className="text-start py-2">الطالب</th>
                        <th className="text-start py-2">الشغل</th>
                        <th className="text-start py-2">الحالة</th>
                        <th className="text-start py-2">الدرجة (من 100)</th>
                        <th className="text-start py-2">ملاحظة</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {detail.students.map((s) => {
                        const draft = drafts[s.id];
                        const gradeValue = draft?.grade ?? (s.grade !== null ? String(s.grade) : '');
                        const feedbackValue = draft?.feedback ?? s.feedback ?? '';
                        return (
                          <tr key={s.id} className="border-t border-gray-100 align-top">
                            <td className="py-2">
                              <span className="font-bold">{s.fullName || s.name}</span>
                              <span className="block text-xs text-text-muted">{s.college}</span>
                            </td>
                            <td className="py-2 text-xs">{s.work?.label || '—'}</td>
                            <td className="py-2 text-xs">{s.work ? STATUS_LABEL[s.work.status] || s.work.status : 'لم يسلّم'}</td>
                            <td className="py-2">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={gradeValue}
                                onChange={(e) => setDrafts((p) => ({ ...p, [s.id]: { grade: e.target.value, feedback: feedbackValue } }))}
                                className="w-24 rounded-lg border border-gray-200 px-2 py-1"
                              />
                            </td>
                            <td className="py-2">
                              <input
                                value={feedbackValue}
                                onChange={(e) => setDrafts((p) => ({ ...p, [s.id]: { grade: gradeValue, feedback: e.target.value } }))}
                                maxLength={2000}
                                className="w-full rounded-lg border border-gray-200 px-2 py-1"
                              />
                            </td>
                            <td className="py-2">
                              <button onClick={() => saveGrade(s.id)} disabled={busy || !draft} className="rounded-lg bg-brand-navy text-white px-3 py-1 text-xs font-bold disabled:opacity-40">
                                احفظ
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
