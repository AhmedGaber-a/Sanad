'use client';
// src/app/instructor/students/page.tsx
// Instructor Student Roster (Section 11.5).
// Scoped strictly to students enrolled in the instructor's assigned course offerings and sections.
import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Users,
  Search,
  BookOpen,
  Award,
  FolderKanban,
  CheckCircle2,
  GraduationCap,
  Layers,
} from 'lucide-react';
import { DoctorShell } from '@/components/doctor/DoctorShell';
import { Avatar, Card, EmptyState, Pill, useDoctorGate } from '@/components/doctor/gradingShared';
import { useLanguage } from '@/lib/context/LanguageContext';
import { YEAR_NAMES } from '@/lib/doctorFilters';

type Project = { id: string; title: string; domain: string; grade: string; completedDate: string };
type Case = { id: string; caseTitle: string; fileName: string; grade: number | null; reviewedAt: string | null };

type Student = {
  id: string;
  name: string;
  fullName: string;
  universityId: string | null;
  college: string;
  academicYear: number | null;
  specialty: string;
  points: number;
  projects?: Project[];
  platformProjects?: Project[];
  approvedCases?: Case[];
  soloSubmissions?: Case[];
};

function StudentListContent() {
  const { isAuthenticated, isDoctor, gate } = useDoctorGate();
  const { t, lang } = useLanguage();
  const searchParams = useSearchParams();
  const yearQuery = searchParams.get('year');
  const initialYear = yearQuery && !isNaN(Number(yearQuery)) ? Number(yearQuery) : 'ALL';

  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedYear, setSelectedYear] = useState<number | 'ALL'>(initialYear);

  useEffect(() => {
    if (yearQuery && !isNaN(Number(yearQuery))) {
      setSelectedYear(Number(yearQuery));
    }
  }, [yearQuery]);

  useEffect(() => {
    if (!isAuthenticated || !isDoctor) return;
    setLoading(true);
    fetch('/api/instructor/students', { credentials: 'include', cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'تعذر تحميل قائمة الطلاب');
        setStudents(data.students || []);
        setError('');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [isAuthenticated, isDoctor]);

  const filtered = useMemo(() => {
    return students.filter((s) => {
      const displayName = s.fullName || s.name || '';
      const matchSearch =
        displayName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (s.universityId ?? '').includes(searchTerm.trim()) ||
        s.college.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.specialty.toLowerCase().includes(searchTerm.toLowerCase());
      const matchYear = selectedYear === 'ALL' || s.academicYear === selectedYear;
      return matchSearch && matchYear;
    });
  }, [students, searchTerm, selectedYear]);

  return (
    <DoctorShell>
      {gate ?? (
        <div className="flex flex-col gap-6">
          {/* Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="font-kufi text-2xl font-black text-sanad-navy md:text-3xl">{t('instr.students.title')}</h1>
              <p className="mt-1 text-sm text-slate-500">
                {t('instr.students.subtitle')}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="rounded-xl bg-sanad-navy/10 px-3.5 py-1.5 text-xs font-bold text-sanad-navy">
                {t('instr.students.totalBadge')} {students.length}
              </span>
            </div>
          </div>

          {/* Search & Year Filters */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder={t('instr.students.searchPh')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-xl border border-sanad-silver bg-white py-2.5 ps-10 pe-4 text-sm text-slate-800 placeholder-slate-400 outline-none transition focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/20"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              <button
                type="button"
                onClick={() => setSelectedYear('ALL')}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  selectedYear === 'ALL'
                    ? 'bg-sanad-navy text-white shadow-sm'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                {t('instr.students.allYears')}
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
                  {lang === 'ar' ? (YEAR_NAMES[year] || `فرقة ${year}`) : `${t('instr.students.yearPrefix')} ${year}`}
                </button>
              ))}
            </div>
          </div>

          {/* Error Notice */}
          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-600">
              {error}
            </div>
          )}

          {/* Student Cards Grid */}
          {loading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <Card key={i} className="animate-pulse p-6">
                  <div className="h-6 w-1/2 rounded bg-slate-200" />
                  <div className="mt-3 h-4 w-1/3 rounded bg-slate-200" />
                </Card>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Users}
              title={searchTerm || selectedYear !== 'ALL' ? t('instr.students.noMatches') : t('instr.students.noStudents')}
              description={
                searchTerm || selectedYear !== 'ALL'
                  ? t('instr.students.noMatches')
                  : t('instr.students.noStudents')
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filtered.map((s) => {
                const displayName = s.fullName || s.name;
                const completedProjectsCount = (s.projects || s.platformProjects)?.length ?? 0;
                const approvedCasesCount = (s.approvedCases || s.soloSubmissions)?.length ?? 0;

                return (
                  <Card key={s.id} className="flex flex-col justify-between p-5 ring-1 ring-slate-200/80 hover:shadow-md transition">
                    <div>
                      {/* Top Row: Avatar & Basic Info */}
                      <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar name={displayName} size="md" />
                          <div className="min-w-0">
                            <p className="truncate font-extrabold text-sanad-navy text-base">{displayName}</p>
                            <p className="truncate text-xs font-semibold text-slate-500">
                              {s.college}
                              {s.academicYear ? ` · ${lang === 'ar' ? (YEAR_NAMES[s.academicYear] || `الفرقة ${s.academicYear}`) : `${t('instr.students.yearPrefix')} ${s.academicYear}`}` : ''}
                            </p>
                          </div>
                        </div>
                        <Pill tone="blue">
                          {s.points} {t('common.points')}
                        </Pill>
                      </div>

                      {/* Student number (رقم الطالب) */}
                      <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-sanad-navy/15 bg-sanad-navy/5 px-3 py-2">
                        <span className="text-xs font-bold text-slate-500">{t('instr.students.studentId')}</span>
                        {s.universityId ? (
                          <span className="font-mono text-sm font-black tracking-wider text-sanad-navy tabular-nums select-all" dir="ltr">
                            {s.universityId}
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-amber-600">{t('instr.students.unregistered')}</span>
                        )}
                      </div>

                      {/* Academic Specialty */}
                      <div className="mt-3 text-xs text-slate-600 flex items-center gap-1.5">
                        <GraduationCap className="h-3.5 w-3.5 text-sanad-orange shrink-0" />
                        <span className="truncate">{s.specialty}</span>
                      </div>

                      {/* Performance Summary */}
                      <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-center text-xs">
                        <div>
                          <span className="block font-black text-sanad-navy tabular-nums text-sm">
                            {completedProjectsCount}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">{t('instr.students.completedProjects')}</span>
                        </div>
                        <div>
                          <span className="block font-black text-emerald-700 tabular-nums text-sm">
                            {approvedCasesCount}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">{t('instr.students.approvedCases')}</span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Action */}
                    <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end">
                      <span className="text-[11px] font-bold text-slate-400">
                        {t('instr.students.verifiedStudent')}
                      </span>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}
    </DoctorShell>
  );
}

export default function InstructorStudentsPage() {
  return (
    <Suspense
      fallback={
        <DoctorShell>
          <div className="p-6">
            <div className="h-8 w-1/3 animate-pulse rounded bg-slate-200" />
          </div>
        </DoctorShell>
      }
    >
      <StudentListContent />
    </Suspense>
  );
}
