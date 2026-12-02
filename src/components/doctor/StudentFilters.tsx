'use client'
import React from 'react'
import {
  departmentOptions,
  matchesFilter,
  type StudentFilter,
  type StudentLike,
  YEAR_NAMES,
  YEARS,
} from '@/lib/doctorFilters'
import { useLanguage } from '@/lib/context/LanguageContext'
import { cn } from '@/lib/utils/cn'

export function StudentFilters({
  students,
  value,
  onChange,
}: {
  students: StudentLike[]
  value: StudentFilter
  onChange: (next: StudentFilter) => void
}) {
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const depts = departmentOptions(students)
  const hasUnknownYear = students.some((s) => !s.academicYear)

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white border border-sanad-silver/80 p-3.5 shadow-sanad">
      {/* Department Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange({ ...value, dept: '' })}
          className={cn(
            'rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors',
            value.dept === ''
              ? 'bg-sanad-navy text-white'
              : 'bg-sanad-bg text-sanad-navy hover:bg-sanad-blue-soft'
          )}
        >
          {isAr ? 'كل الأقسام' : 'All Depts'}
        </button>
        {depts.map((d) => (
          <button
            key={d.key}
            type="button"
            onClick={() => onChange({ ...value, dept: d.key })}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors',
              value.dept === d.key
                ? 'bg-sanad-blue text-white'
                : 'bg-sanad-bg text-sanad-navy hover:bg-sanad-blue-soft'
            )}
          >
            {d.label}
          </button>
        ))}
      </div>

      {/* Academic Year Selector */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange({ ...value, year: 0 })}
          className={cn(
            'rounded-xl px-3 py-1.5 text-xs font-bold transition-colors',
            value.year === 0
              ? 'bg-sanad-navy text-white'
              : 'bg-sanad-bg text-sanad-navy hover:bg-sanad-blue-soft'
          )}
        >
          {isAr ? 'كل الفرق' : 'All Years'}
        </button>
        {YEARS.filter((yr) => students.some((s) => matchesFilter(s, { dept: value.dept, year: yr }))).map((yr) => (
          <button
            key={yr}
            type="button"
            onClick={() => onChange({ ...value, year: yr })}
            className={cn(
              'rounded-xl px-3 py-1.5 text-xs font-bold transition-colors',
              value.year === yr
                ? 'bg-sanad-blue text-white'
                : 'bg-sanad-bg text-sanad-navy hover:bg-sanad-blue-soft'
            )}
          >
            {isAr ? `الفرقة ${YEAR_NAMES[yr]}` : `Year ${yr}`}
          </button>
        ))}
        {hasUnknownYear && (
          <button
            type="button"
            onClick={() => onChange({ ...value, year: -1 })}
            className={cn(
              'rounded-xl px-3 py-1.5 text-xs font-bold transition-colors',
              value.year === -1
                ? 'bg-sanad-orange text-white'
                : 'bg-sanad-bg text-text-muted hover:bg-sanad-blue-soft'
            )}
          >
            {isAr ? 'غير محدد' : 'Unassigned'}
          </button>
        )}
      </div>
    </div>
  )
}
