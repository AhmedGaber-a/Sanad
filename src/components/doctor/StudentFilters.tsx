'use client';
// src/components/doctor/StudentFilters.tsx
// Department and academic-year filters for the doctor's pages, shown as one toolbar card.
import React from 'react';
import { YEARS, YEAR_NAMES, departmentOptions, type StudentFilter, type StudentLike } from '@/lib/doctorFilters';

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full px-3 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange ${
        active
          ? 'bg-brand-navy text-white'
          : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:text-brand-navy'
      }`}
    >
      {children}
    </button>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-14 shrink-0 text-xs font-bold text-slate-500">{label}</span>
      {children}
    </div>
  );
}

export function StudentFilters({
  students,
  value,
  onChange,
}: {
  students: StudentLike[]; // used to add faculties beyond the four main departments
  value: StudentFilter;
  onChange: (next: StudentFilter) => void;
}) {
  const depts = departmentOptions(students);
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
      <Row label="القسم">
        <Chip active={value.dept === ''} onClick={() => onChange({ ...value, dept: '' })}>
          الكل
        </Chip>
        {depts.map((d) => (
          <Chip key={d.key} active={value.dept === d.key} onClick={() => onChange({ ...value, dept: d.key })}>
            {d.label}
          </Chip>
        ))}
      </Row>
      <Row label="الفرقة">
        <Chip active={value.year === 0} onClick={() => onChange({ ...value, year: 0 })}>
          الكل
        </Chip>
        {YEARS.map((y) => (
          <Chip key={y} active={value.year === y} onClick={() => onChange({ ...value, year: y })}>
            {YEAR_NAMES[y]}
          </Chip>
        ))}
        <Chip active={value.year === -1} onClick={() => onChange({ ...value, year: -1 })}>
          بدون فرقة
        </Chip>
      </Row>
    </div>
  );
}
