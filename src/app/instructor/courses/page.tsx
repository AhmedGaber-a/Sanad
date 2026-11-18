'use client';
// src/app/instructor/courses/page.tsx
// المقررات الدراسية حسب القسم والفرقة. الترم الأول والترم الثاني جنب بعض.
// الدكتور بياخد شعبة في المقرر (اسم الشعبة) وبيبقى مسؤول عن طلبة الشعبة دي بس.
import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { DoctorShell } from '@/components/doctor/DoctorShell';
import { Card, EmptyState, PageHeader, Pill, Segmented, useDoctorGate } from '@/components/doctor/gradingShared';
import { COURSES, type Course, type CourseTerm } from '@/lib/data/courses';
import { DEPARTMENTS } from '@/lib/departments';
import { YEAR_NAMES } from '@/lib/doctorFilters';

type MySection = {
  id: string;
  dept: string;
  academicYear: number;
  term: number;
  courseName: string;
  groupName: string;
};

const DEPT_OPTIONS: readonly (readonly [string, string])[] = DEPARTMENTS.map((d) => [d.key, d.labelAr] as const);
const YEAR_OPTIONS: readonly (readonly [string, string])[] = [1, 2, 3, 4, 5].map(
  (y) => [String(y), YEAR_NAMES[y]] as const
);

const TERM_LABEL: Record<CourseTerm, string> = { 1: 'الترم الأول', 2: 'الترم الثاني' };

function sectionsOf(course: Course, sections: MySection[]) {
  return sections.filter(
    (s) =>
      s.dept === course.dept && s.academicYear === course.year && s.term === course.term && s.courseName === course.nameAr
  );
}

function CourseRow({
  index,
  course,
  mine,
  onAdd,
}: {
  index: number;
  course: Course;
  mine: MySection[];
  onAdd: (course: Course, groupName: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const openForm = () => {
    setGroup(`شعبة ${mine.length + 1}`);
    setErr('');
    setOpen(true);
  };

  const submit = async () => {
    setSaving(true);
    setErr('');
    try {
      await onAdd(course, group.trim());
      setOpen(false);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-navy text-xs font-bold text-white">
          {index + 1}
        </span>
        <span className="font-semibold text-text-primary">{course.nameAr}</span>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {mine.map((s) => (
            <Pill key={s.id} tone="blue">
              أنا · {s.groupName}
            </Pill>
          ))}
          {!open && (
            <button
              type="button"
              onClick={openForm}
              aria-label="أخد شعبة في المقرر ده"
              title="أخد شعبة في المقرر ده"
              className="grid h-7 w-7 place-items-center rounded-lg text-brand-orange ring-1 ring-inset ring-brand-orange/40 transition hover:bg-brand-orange/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {open && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            value={group}
            onChange={(e) => setGroup(e.target.value)}
            aria-label="اسم الشعبة"
            className="w-40 rounded-xl border border-slate-300 px-3 py-1.5 text-sm focus:border-brand-orange focus:outline-none focus:ring-2 focus:ring-brand-orange/30"
          />
          <button
            type="button"
            onClick={submit}
            disabled={saving}
            className="rounded-xl bg-brand-navy px-4 py-1.5 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {saving ? 'بيتحفظ...' : 'حفظ'}
          </button>
          <button type="button" onClick={() => setOpen(false)} className="text-sm text-slate-500 hover:text-brand-navy">
            إلغاء
          </button>
          {err && <p className="w-full text-xs text-rose-600">{err}</p>}
        </div>
      )}
    </li>
  );
}

function TermList({
  term,
  courses,
  sections,
  onAdd,
}: {
  term: CourseTerm;
  courses: Course[];
  sections: MySection[];
  onAdd: (course: Course, groupName: string) => Promise<void>;
}) {
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-extrabold text-brand-navy">{TERM_LABEL[term]}</h2>
        <span className="text-xs font-semibold text-slate-500">{courses.length} مقررات</span>
      </div>
      {courses.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">مفيش مقررات متسجلة للترم ده.</p>
      ) : (
        <ol className="divide-y divide-slate-100">
          {courses.map((c, i) => (
            <CourseRow key={c.nameAr} index={i} course={c} mine={sectionsOf(c, sections)} onAdd={onAdd} />
          ))}
        </ol>
      )}
    </Card>
  );
}

export default function DoctorCoursesPage() {
  const { isAuthenticated, isDoctor, gate } = useDoctorGate();
  const [dept, setDept] = useState<string>('BIS');
  const [year, setYear] = useState<string>('1');
  const [sections, setSections] = useState<MySection[]>([]);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !isDoctor) return;
    fetch('/api/instructor/sections', { credentials: 'include', cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'تعذر تحميل الشعب');
        setSections(data.sections ?? []);
        setLoadError('');
      })
      .catch((e) => setLoadError((e as Error).message));
  }, [isAuthenticated, isDoctor]);

  const addSection = async (course: Course, groupName: string) => {
    const res = await fetch('/api/instructor/sections', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dept: course.dept,
        academicYear: course.year,
        term: course.term,
        courseName: course.nameAr,
        groupName,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'حصل خطأ، حاول تاني');
    setSections((prev) => [...prev, data.section]);
  };

  const inYear = COURSES.filter((c) => c.dept === dept && String(c.year) === year);
  const term1 = inYear.filter((c) => c.term === 1);
  const term2 = inYear.filter((c) => c.term === 2);
  const deptLabel = DEPARTMENTS.find((d) => d.key === dept)?.labelAr ?? '';

  return (
    <DoctorShell>
      <PageHeader
        title="المقررات الدراسية"
        subtitle="خطة المقررات حسب القسم والفرقة والترم. خدي شعبة في المقرر اللي بتدرسيه، وهتكوني المسؤولة عن طلبة الشعبة."
        actions={
          <div className="flex max-w-full flex-col gap-2 overflow-x-auto">
            <Segmented label="القسم" value={dept} options={DEPT_OPTIONS} onChange={setDept} />
            <Segmented label="الفرقة" value={year} options={YEAR_OPTIONS} onChange={setYear} />
          </div>
        }
      />

      {gate ?? (
        <div className="flex flex-col gap-4">
          {loadError && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{loadError}</p>}
          {inYear.length === 0 ? (
            <EmptyState>
              المقررات دي لسه ماتضافتش لـ{deptLabel} · {YEAR_NAMES[Number(year)]}.
            </EmptyState>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              <TermList term={1} courses={term1} sections={sections} onAdd={addSection} />
              <TermList term={2} courses={term2} sections={sections} onAdd={addSection} />
            </div>
          )}
        </div>
      )}
    </DoctorShell>
  );
}
