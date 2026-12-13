'use client';
// src/app/instructor/projects/page.tsx
// Instructor Academic Projects Management Workspace (Section 11.2 & 11.6).
// Displays practical projects associated with instructor's assigned courses and offerings,
// team participation, submissions progress, and evaluation links.
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  FolderKanban,
  Search,
  Users,
  FileCheck,
  Award,
  Clock,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowUpRight,
  Sparkles,
} from 'lucide-react';
import { DoctorShell } from '@/components/doctor/DoctorShell';
import { Card, EmptyState, Pill, useDoctorGate } from '@/components/doctor/gradingShared';
import { useLanguage } from '@/lib/context/LanguageContext';
import { formatArabicTimeAgo } from '@/lib/utils/timeAgo';

type ProjectSummary = {
  id: string;
  title: string;
  slug: string;
  domain: string;
  type: string;
  description: string | null;
  completionTime: string | null;
  courseCode?: string | null;
  courseName?: string | null;
  activeStudentsCount: number;
  activeTeamsCount: number;
  submissionsCount: number;
  pendingCount: number;
  approvedCount: number;
};

export default function InstructorProjectsPage() {
  const { isAuthenticated, isDoctor, gate } = useDoctorGate();
  const { t } = useLanguage();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [domainFilter, setDomainFilter] = useState<string>('ALL');

  useEffect(() => {
    if (!isAuthenticated || !isDoctor) return;
    setLoading(true);
    fetch('/api/instructor/projects?view=projects')
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'تعذر تحميل المشاريع الأكاديمية');
        setProjects(data.projects || []);
        setError('');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [isAuthenticated, isDoctor]);

  const domains = useMemo(() => {
    const set = new Set<string>();
    for (const p of projects) {
      if (p.domain) set.add(p.domain);
    }
    return Array.from(set);
  }, [projects]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return projects.filter((p) => {
      const matchSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q)) ||
        (p.courseCode && p.courseCode.toLowerCase().includes(q)) ||
        (p.courseName && p.courseName.toLowerCase().includes(q)) ||
        p.domain.toLowerCase().includes(q);
      const matchDomain = domainFilter === 'ALL' || p.domain === domainFilter;
      return matchSearch && matchDomain;
    });
  }, [projects, searchTerm, domainFilter]);

  const stats = useMemo(() => {
    return {
      total: projects.length,
      activeStudents: projects.reduce((acc, p) => acc + p.activeStudentsCount, 0),
      totalSubmissions: projects.reduce((acc, p) => acc + p.submissionsCount, 0),
      pendingEvaluations: projects.reduce((acc, p) => acc + p.pendingCount, 0),
    };
  }, [projects]);

  return (
    <DoctorShell>
      {gate ?? (
        <div className="flex flex-col gap-6">
          {/* Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between min-w-0">
            <div className="min-w-0">
              <h1 className="heading-page">{t('instr.projects.title')}</h1>
              <p className="mt-1 text-sm text-slate-500">
                {t('instr.projects.subtitle')}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/instructor/grading/projects"
                className="flex items-center gap-1.5 rounded-xl bg-sanad-blue px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-sanad-blue/90"
              >
                <Award className="h-4 w-4" />
                {t('instr.projects.gradeCoursework')}
              </Link>
            </div>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="p-4 ring-1 ring-slate-200/80">
              <span className="text-xs font-semibold text-slate-500">{t('instr.projects.totalProjects')}</span>
              <p className="mt-1 text-2xl font-black text-sanad-navy tabular-nums">{stats.total}</p>
            </Card>
            <Card className="p-4 ring-1 ring-slate-200/80">
              <span className="text-xs font-semibold text-slate-500">{t('instr.projects.enrolledStudents')}</span>
              <p className="mt-1 text-2xl font-black text-sanad-blue tabular-nums">{stats.activeStudents}</p>
            </Card>
            <Card className="p-4 ring-1 ring-slate-200/80">
              <span className="text-xs font-semibold text-slate-500">{t('instr.projects.totalSubs')}</span>
              <p className="mt-1 text-2xl font-black text-slate-800 tabular-nums">{stats.totalSubmissions}</p>
            </Card>
            <Card className="p-4 ring-1 ring-slate-200/80">
              <span className="text-xs font-semibold text-slate-500">{t('instr.projects.pendingEval')}</span>
              <p className={`mt-1 text-2xl font-black tabular-nums ${stats.pendingEvaluations > 0 ? 'text-sanad-orange' : 'text-emerald-600'}`}>
                {stats.pendingEvaluations}
              </p>
            </Card>
          </div>

          {/* Search and Domain Filters */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder={t('instr.projects.searchPh')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-xl border border-sanad-silver bg-white py-2.5 ps-10 pe-4 text-sm text-slate-800 placeholder-slate-400 outline-none transition focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/20"
              />
            </div>

            {domains.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDomainFilter('ALL')}
                  className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    domainFilter === 'ALL'
                      ? 'bg-sanad-navy text-white shadow-sm'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {t('instr.projects.allDomains')}
                </button>
                {domains.map((dom) => (
                  <button
                    key={dom}
                    type="button"
                    onClick={() => setDomainFilter(dom)}
                    className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      domainFilter === dom
                        ? 'bg-sanad-navy text-white shadow-sm'
                        : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {dom}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Error Notice */}
          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-600">
              {error}
            </div>
          )}

          {/* Projects Listing */}
          {loading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <Card key={i} className="animate-pulse p-6">
                  <div className="h-6 w-2/3 rounded bg-slate-200" />
                  <div className="mt-3 h-4 w-1/2 rounded bg-slate-200" />
                  <div className="mt-6 flex gap-3">
                    <div className="h-10 w-1/2 rounded bg-slate-200" />
                    <div className="h-10 w-1/2 rounded bg-slate-200" />
                  </div>
                </Card>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={FolderKanban}
              title={searchTerm || domainFilter !== 'ALL' ? t('instr.projects.noMatches') : t('instr.projects.noProjects')}
              description={
                searchTerm || domainFilter !== 'ALL'
                  ? t('instr.projects.noMatches')
                  : t('instr.projects.noProjects')
              }
            />
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {filtered.map((proj) => (
                <Card
                  key={proj.id}
                  className="group flex flex-col justify-between p-6 transition duration-150 hover:shadow-lg ring-1 ring-slate-200/80"
                >
                  <div>
                    {/* Badges */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        {proj.courseCode && (
                          <span
                            dir="ltr"
                            className="rounded-lg bg-sanad-navy px-2.5 py-1 font-mono text-xs font-bold text-white"
                          >
                            {proj.courseCode}
                          </span>
                        )}
                        <span className="flex items-center gap-1.5 rounded-lg bg-sanad-navy/5 px-2.5 py-1 text-xs font-bold text-sanad-navy">
                          <Layers className="h-3.5 w-3.5 text-sanad-orange shrink-0" />
                          {proj.domain || t('instr.projects.soloType')}
                        </span>
                      </div>
                      <Pill tone={proj.type === 'TEAM' ? 'blue' : 'amber'}>
                        {proj.type === 'TEAM' ? t('instr.projects.teamType') : t('instr.projects.soloType')}
                      </Pill>
                    </div>

                    {/* Title & Description */}
                    <div className="mt-4 min-w-0">
                      {proj.courseName && (
                        <p className="text-xs font-semibold text-sanad-blue mb-1 truncate">
                          {proj.courseName}
                        </p>
                      )}
                      <h3 className="font-kufi text-lg sm:text-xl leading-[1.55] font-extrabold text-sanad-navy group-hover:text-sanad-orange transition break-words">
                        {proj.title}
                      </h3>
                      {proj.description && (
                        <p className="mt-1.5 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                          {proj.description}
                        </p>
                      )}
                    </div>

                    {/* Metrics Grid */}
                    <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                      <div>
                        <span className="block text-base font-black text-sanad-navy tabular-nums">
                          {proj.activeStudentsCount}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500">{t('instr.projects.activeStudents')}</span>
                      </div>
                      <div>
                        <span className="block text-base font-black text-slate-800 tabular-nums">
                          {proj.submissionsCount}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500">{t('instr.projects.submissions')}</span>
                      </div>
                      <div>
                        <span className={`block text-base font-black tabular-nums ${proj.pendingCount > 0 ? 'text-sanad-orange' : 'text-emerald-600'}`}>
                          {proj.pendingCount}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500">{t('instr.projects.pending')}</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-6 flex flex-wrap items-center gap-2 pt-4 border-t border-slate-100">
                    <Link
                      href="/instructor/submissions"
                      className="min-w-[120px] flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-sanad-navy px-3 py-2 text-xs font-bold text-white transition hover:bg-sanad-navy/90"
                    >
                      <FileCheck className="h-3.5 w-3.5 shrink-0" />
                      <span>{t('instr.projects.reviewDeliverables')}</span>
                    </Link>
                    <Link
                      href="/instructor/grading/projects"
                      className="min-w-[120px] flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-sanad-navy ring-1 ring-slate-200 transition hover:bg-slate-50"
                    >
                      <Award className="h-3.5 w-3.5 text-sanad-orange shrink-0" />
                      <span>{t('instr.projects.gradeCoursework')}</span>
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </DoctorShell>
  );
}
