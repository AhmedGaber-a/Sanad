'use client';
// src/app/instructor/courses/page.tsx
// المقررات الدراسية حسب القسم والفرقة. كل فرقة فيها الترم الأول والترم الثاني جنب بعض.
import React, { useState } from 'react';
import { DoctorShell } from '@/components/doctor/DoctorShell';
import { Card, EmptyState, PageHeader, Segmented, useDoctorGate } from '@/components/doctor/gradingShared';
import { COURSES, type Course, type CourseTerm } from '@/lib/data/courses';
import { DEPARTMENTS } from '@/lib/departments';
import { YEAR_NAMES } from '@/lib/doctorFilters';

const DEPT_OPTIONS: readonly (readonly [string, string])[] = DEPARTMENTS.map((d) => [d.key, d.labelAr] as const);
const YEAR_OPTIONS: readonly (readonly [string, string])[] = [1, 2, 3, 4, 5].map(
  (y) => [String(y), YEAR_NAMES[y]] as const
);

const TERM_LABEL: Record<CourseTerm, string> = { 1: 'الترم الأول', 2: 'الترم الثاني' };

function TermList({ term, courses }: { term: CourseTerm; courses: Course[] }) {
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
            <li key={c.nameAr} className="flex items-center gap-3 py-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-navy text-xs font-bold text-white">
                {i + 1}
              </span>
              <span className="font-semibold text-text-primary">{c.nameAr}</span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

export default function DoctorCoursesPage() {
  const { gate } = useDoctorGate();
  const [dept, setDept] = useState<string>('BIS');
  const [year, setYear] = useState<string>('1');

  const inYear = COURSES.filter((c) => c.dept === dept && String(c.year) === year);
  const term1 = inYear.filter((c) => c.term === 1);
  const term2 = inYear.filter((c) => c.term === 2);
  const deptLabel = DEPARTMENTS.find((d) => d.key === dept)?.labelAr ?? '';

  return (
    <DoctorShell>
      <PageHeader
        title="المقررات الدراسية"
        subtitle="خطة المقررات حسب القسم والفرقة والترم."
        actions={
          <div className="flex max-w-full flex-col gap-2 overflow-x-auto">
            <Segmented label="القسم" value={dept} options={DEPT_OPTIONS} onChange={setDept} />
            <Segmented label="الفرقة" value={year} options={YEAR_OPTIONS} onChange={setYear} />
          </div>
        }
      />

      {gate ?? (
        inYear.length === 0 ? (
          <EmptyState>
            المقررات دي لسه ماتضافتش لـ{deptLabel} · {YEAR_NAMES[Number(year)]}.
          </EmptyState>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            <TermList term={1} courses={term1} />
            <TermList term={2} courses={term2} />
          </div>
        )
      )}
    </DoctorShell>
  );
}
