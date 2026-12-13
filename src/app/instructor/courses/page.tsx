'use client';
// src/app/instructor/courses/page.tsx
// Polished Course Management Workspace (Section 11.4).
// Displays assigned course offerings, enrolled student counts, associated projects, and pending submissions.
// Self-assignment is prohibited; curriculum view is informational only.
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Users,
  FolderKanban,
  FileCheck,
  Search,
  GraduationCap,
  Sparkles,
  Info,
  Calendar,
  Layers,
} from 'lucide-react';
import { DoctorShell } from '@/components/doctor/DoctorShell';
import { Card, EmptyState, Pill, useDoctorGate } from '@/components/doctor/gradingShared';
import { useLanguage } from '@/lib/context/LanguageContext';
import { COURSES, type Course } from '@/lib/data/courses';
import { YEAR_NAMES } from '@/lib/doctorFilters';

type AssignedCourse = {
  id: string;
  courseId: string;
  courseName: string;
  courseNameEn: string | null;
  courseCode: string | null;
  faculty: string;
  department: string;
  academicYear: number;
  term: number;
  groupName: string;
  yearCalendar: string;
  isOfficial: boolean;
  sourceSystem: string;
  enrolledCount: number;
  projectsCount: number;
  pendingSubmissions: number;
  status: string;
};

export default function InstructorCoursesPage() {
  const { isAuthenticated, isDoctor, gate } = useDoctorGate();
  const { t, lang } = useLanguage();
  const [activeTab, setActiveTab] = useState<'assigned' | 'catalog'>('assigned');
  const [courses, setCourses] = useState<AssignedCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedYear, setSelectedYear] = useState<number | 'ALL'>('ALL');

  useEffect(() => {
    if (!isAuthenticated || !isDoctor) return;
    setLoading(true);
    fetch('/api/instructor/courses')
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'تعذر تحميل المقررات');
        setCourses(data.courses || []);
        setError('');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [isAuthenticated, isDoctor]);

  const filteredAssigned = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return courses.filter((c) => {
      const matchSearch =
        !q ||
        c.courseName.toLowerCase().includes(q) ||
        (c.courseNameEn && c.courseNameEn.toLowerCase().includes(q)) ||
        (c.courseCode && c.courseCode.toLowerCase().includes(q)) ||
        c.groupName.toLowerCase().includes(q);
      const matchYear = selectedYear === 'ALL' || c.academicYear === selectedYear;
      return matchSearch && matchYear;
    });
  }, [courses, searchTerm, selectedYear]);

  const filteredCatalog = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return COURSES.filter((c: Course) => {
      const matchSearch =
        !q ||
        c.nameAr.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (c.nameEn && c.nameEn.toLowerCase().includes(q));
      const matchYear = selectedYear === 'ALL' || c.year === selectedYear;
      return matchSearch && matchYear;
    });
  }, [searchTerm, selectedYear]);

  return (
    <DoctorShell>
      {gate ?? (
        <div className="flex flex-col gap-6">
          {/* Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between min-w-0">
            <div className="min-w-0">
              <h1 className="heading-page">{t('instr.courses.title')}</h1>
              <p className="mt-1 text-sm text-slate-500">
                {t('instr.courses.subtitle')}
              </p>
            </div>

            {/* Tab switch */}
            <div className="flex flex-wrap rounded-xl bg-slate-200/80 p-1 text-xs font-bold max-w-full">
              <button
                type="button"
                onClick={() => setActiveTab('assigned')}
                className={`rounded-lg px-4 py-2 transition ${
                  activeTab === 'assigned'
                    ? 'bg-white text-sanad-navy shadow-sm'
                    : 'text-slate-600 hover:text-sanad-navy'
                }`}
              >
                {t('instr.courses.tabAssigned')} ({courses.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('catalog')}
                className={`rounded-lg px-4 py-2 transition ${
                  activeTab === 'catalog'
                    ? 'bg-white text-sanad-navy shadow-sm'
                    : 'text-slate-600 hover:text-sanad-navy'
                }`}
              >
                {t('instr.courses.tabCatalog')}
              </button>
            </div>
          </div>

          {/* Search and Year Filters */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder={t('instr.courses.searchPh')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-xl border border-sanad-silver bg-white py-2.5 ps-10 pe-4 text-sm text-slate-800 placeholder-slate-400 outline-none transition focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedYear('ALL')}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  selectedYear === 'ALL'
                    ? 'bg-sanad-navy text-white shadow-sm'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                {t('instr.courses.allYears')}
              </button>
              {[1, 2, 3, 4].map((year) => (
                <button
                  key={year}
                  type="button"
                  onClick={() => setSelectedYear(year)}
                  className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    selectedYear === year
                      ? 'bg-sanad-navy text-white shadow-sm'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {lang === 'ar' ? (YEAR_NAMES[year] || `فرقة ${year}`) : `${t('instr.courses.yearLabel')} ${year}`}
                </button>
              ))}
            </div>
          </div>

          {/* Error notice */}
          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-600">
              {error}
            </div>
          )}

          {/* Tab 1: Assigned Courses */}
          {activeTab === 'assigned' && (
            <div>
              {loading ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {[1, 2].map((i) => (
                    <Card key={i} className="animate-pulse p-6">
                      <div className="h-5 w-3/4 rounded bg-slate-200" />
                      <div className="mt-4 h-4 w-1/2 rounded bg-slate-200" />
                      <div className="mt-6 flex gap-4">
                        <div className="h-8 w-1/3 rounded bg-slate-200" />
                        <div className="h-8 w-1/3 rounded bg-slate-200" />
                      </div>
                    </Card>
                  ))}
                </div>
              ) : filteredAssigned.length === 0 ? (
                <EmptyState
                  icon={BookOpen}
                  title={searchTerm || selectedYear !== 'ALL' ? t('instr.courses.noMatches') : t('instr.courses.noData')}
                  description={
                    searchTerm || selectedYear !== 'ALL'
                      ? t('instr.courses.noMatches')
                      : t('instr.courses.noData')
                  }
                />
              ) : (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {filteredAssigned.map((course) => (
                    <Card
                      key={course.id}
                      className="group flex flex-col justify-between p-6 transition duration-150 hover:shadow-lg ring-1 ring-slate-200/80"
                    >
                      <div>
                        {/* Badges */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                          <span className="flex items-center gap-1.5 rounded-lg bg-sanad-navy/5 px-2.5 py-1 text-xs font-bold text-sanad-navy">
                            <Layers className="h-3.5 w-3.5 text-sanad-orange" />
                            {lang === 'ar' ? (YEAR_NAMES[course.academicYear] || `الفرقة ${course.academicYear}`) : `${t('instr.courses.yearLabel')} ${course.academicYear}`} · {t('instr.courses.termLabel')} {course.term}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {course.courseCode && (
                              <span
                                dir="ltr"
                                className="rounded-md bg-sanad-navy px-2 py-0.5 font-mono text-xs font-bold text-white"
                              >
                                {course.courseCode}
                              </span>
                            )}
                            <Pill tone={course.isOfficial ? 'green' : 'amber'}>
                              {course.isOfficial ? t('instr.courses.officialBadge') : t('instr.courses.draftBadge')}
                            </Pill>
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                              {course.groupName}
                            </span>
                          </div>
                        </div>

                        {/* Title */}
                        <div className="mt-4 min-w-0">
                          <h3 className="font-kufi text-lg sm:text-xl leading-[1.55] font-extrabold text-sanad-navy group-hover:text-sanad-orange transition break-words">
                            {lang === 'ar' ? course.courseName : (course.courseNameEn || course.courseName)}
                          </h3>
                          {course.courseNameEn && lang === 'ar' && (
                            <p className="mt-0.5 text-xs font-medium text-slate-400">
                              {course.courseNameEn}
                            </p>
                          )}
                          <p className="mt-2 text-xs font-semibold text-slate-500">
                            {course.faculty} · {t('instr.courses.yearLabel')} {course.yearCalendar}
                          </p>
                        </div>

                        {/* Metrics */}
                        <div className="mt-6 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                          <div>
                            <span className="block text-lg font-black text-sanad-navy tabular-nums">
                              {course.enrolledCount}
                            </span>
                            <span className="text-xs font-semibold text-slate-500">{t('instr.courses.studentsLabel')}</span>
                          </div>
                          <div>
                            <span className="block text-lg font-black text-sanad-navy tabular-nums">
                              {course.projectsCount}
                            </span>
                            <span className="text-xs font-semibold text-slate-500">{t('instr.courses.projectsLabel')}</span>
                          </div>
                          <div>
                            <span className={`block text-lg font-black tabular-nums ${course.pendingSubmissions > 0 ? 'text-sanad-orange' : 'text-emerald-600'}`}>
                              {course.pendingSubmissions}
                            </span>
                            <span className="text-xs font-semibold text-slate-500">{t('instr.courses.pendingLabel')}</span>
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="mt-6 flex flex-wrap items-center gap-2 pt-4 border-t border-slate-100">
                        <Link
                          href={`/instructor/students?year=${course.academicYear}`}
                          className="min-w-[130px] flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-sanad-navy px-3 py-2 text-xs font-bold text-white transition hover:bg-sanad-navy/90"
                        >
                          <Users className="h-3.5 w-3.5 shrink-0" />
                          <span>{t('instr.courses.studentList')}</span>
                        </Link>
                        <Link
                          href="/instructor/grading/projects"
                          className="min-w-[130px] flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-sanad-navy ring-1 ring-slate-200 transition hover:bg-slate-50"
                        >
                          <FileCheck className="h-3.5 w-3.5 text-sanad-orange shrink-0" />
                          <span>{t('instr.courses.grades')}</span>
                        </Link>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Curriculum Catalog (Informational) */}
          {activeTab === 'catalog' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-2xl bg-amber-50/80 border border-amber-200 p-4 text-xs font-semibold text-amber-900">
                <Info className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
                <div>
                  <p className="font-bold">{t('instr.courses.catalogPolicy')}</p>
                  <p className="mt-1 text-amber-800 leading-relaxed">
                    {t('instr.courses.catalogBody')}
                  </p>
                </div>
              </div>

              {/* Mobile catalog cards */}
              <div className="md:hidden grid grid-cols-1 gap-3">
                {filteredCatalog.map((c) => (
                  <Card key={c.code} className="p-4 ring-1 ring-slate-200/80">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span dir="ltr" className="rounded-md bg-sanad-navy px-2 py-0.5 font-mono text-xs font-bold text-white">
                        {c.code}
                      </span>
                      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                        {t('instr.courses.approved')}
                      </span>
                    </div>
                    <p className="font-bold text-sanad-navy text-sm break-words">
                      {lang === 'ar' ? c.nameAr : c.nameEn || c.nameAr}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {c.dept} · {lang === 'ar' ? (YEAR_NAMES[c.year] || `فرقة ${c.year}`) : `${t('instr.courses.yearLabel')} ${c.year}`} · {t('instr.courses.termLabel')} {c.term}
                    </p>
                  </Card>
                ))}
              </div>

              {/* Desktop / Tablet scrollable catalog table */}
              <div className="hidden md:block overflow-x-auto rounded-2xl border border-sanad-silver bg-white shadow-sm">
                <table className="w-full min-w-[680px] text-start text-sm">
                  <thead className="bg-slate-50 text-xs font-bold text-slate-500 border-b border-sanad-silver">
                    <tr>
                      <th className="px-4 py-3.5">#</th>
                      <th className="px-4 py-3.5">{lang === 'ar' ? 'المعرف' : 'Code'}</th>
                      <th className="px-4 py-3.5">{t('instr.courses.colName')}</th>
                      <th className="px-4 py-3.5">{t('instr.courses.colDept')}</th>
                      <th className="px-4 py-3.5">{t('instr.courses.colYear')}</th>
                      <th className="px-4 py-3.5">{t('instr.courses.colTerm')}</th>
                      <th className="px-4 py-3.5">{t('instr.courses.colStatus')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                    {filteredCatalog.map((c, idx) => (
                      <tr key={c.code} className="hover:bg-slate-50/80 transition">
                        <td className="px-4 py-3 text-xs text-slate-400 tabular-nums">{idx + 1}</td>
                        <td className="px-4 py-3">
                          <span dir="ltr" className="rounded-md bg-sanad-navy/10 px-2 py-0.5 font-mono text-xs font-bold text-sanad-navy">
                            {c.code}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-bold text-sanad-navy">{lang === 'ar' ? c.nameAr : c.nameEn || c.nameAr}</td>
                        <td className="px-4 py-3 text-xs">{c.dept}</td>
                        <td className="px-4 py-3 text-xs">{lang === 'ar' ? (YEAR_NAMES[c.year] || `فرقة ${c.year}`) : `${t('instr.courses.yearLabel')} ${c.year}`}</td>
                        <td className="px-4 py-3 text-xs">{t('instr.courses.termLabel')} {c.term}</td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-200">
                            {t('instr.courses.approved')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </DoctorShell>
  );
}
