'use client';
// src/components/doctor/StudentFilters.tsx
// Department chips + academic-year chips for the doctor's pages.
import React from 'react';
import {
  YEARS,
  YEAR_NAMES,
  departmentOptions,
  type StudentFilter,
  type StudentLike,
} from '@/lib/doctorFilters';

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3 py-1 text-xs font-semibold ${
        active ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-gray-300 bg-white text-gray-700'
      }`}
    >
      {children}
    </button>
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
    <div className="mb-4 flex flex-col gap-2 rounded-2xl border border-gray-200 bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-gray-600">القسم:</span>
        <Chip active={value.dept === ''} onClick={() => onChange({ ...value, dept: '' })}>
          الكل
        </Chip>
        {depts.map((d) => (
          <Chip key={d.key} active={value.dept === d.key} onClick={() => onChange({ ...value, dept: d.key })}>
            {d.label}
          </Chip>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-gray-600">الفرقة:</span>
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
      </div>
    </div>
  );
}
