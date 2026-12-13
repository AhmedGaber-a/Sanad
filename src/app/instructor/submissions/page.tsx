'use client';
// src/app/instructor/submissions/page.tsx
// Submissions Management Workspace (Section 11.6).
// Review student project deliverables, timestamps, file attachments, and evaluation status.
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  FileCheck,
  Search,
  Filter,
  ExternalLink,
  Clock,
  CheckCircle2,
  XCircle,
  FileText,
  Users,
  User,
  ArrowUpRight,
} from 'lucide-react';
import { DoctorShell } from '@/components/doctor/DoctorShell';
import { Card, EmptyState, Pill, useDoctorGate } from '@/components/doctor/gradingShared';
import { useLanguage } from '@/lib/context/LanguageContext';
import { formatArabicTimeAgo } from '@/lib/utils/timeAgo';
import { YEAR_NAMES } from '@/lib/doctorFilters';

type SubmissionItem = {
  id: string;
  mode: 'SOLO' | 'TEAM';
  projectName: string;
  projectId: string;
  projectSlug: string;
  courseCode?: string | null;
  courseName?: string | null;
  teamName: string | null;
  teamId: string | null;
  studentName: string;
  studentId: string;
  college: string;
  academicYear: number | null;
  fileName: string;
  fileSize: string;
  fileType: string;
  fileUrl: string | null;
  notes: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  grade: number | null;
  feedback: string | null;
  reviewedAt: string | null;
  submittedAt: string;
};

export default function InstructorSubmissionsPage() {
  const { isAuthenticated, isDoctor, gate } = useDoctorGate();
  const { t, lang } = useLanguage();
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [modeFilter, setModeFilter] = useState<'ALL' | 'SOLO' | 'TEAM'>('ALL');

  useEffect(() => {
    if (!isAuthenticated || !isDoctor) return;
    setLoading(true);
    fetch('/api/instructor/submissions')
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'تعذر تحميل التسليمات');
        setSubmissions(data.submissions || []);
        setError('');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [isAuthenticated, isDoctor]);

  const filtered = useMemo(() => {
    return submissions.filter((s) => {
      const matchSearch =
        s.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.projectName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (s.teamName && s.teamName.toLowerCase().includes(searchTerm.toLowerCase())) ||
        s.fileName.toLowerCase().includes(searchTerm.toLowerCase());
      const matchStatus = statusFilter === 'ALL' || s.status === statusFilter;
      const matchMode = modeFilter === 'ALL' || s.mode === modeFilter;
      return matchSearch && matchStatus && matchMode;
    });
  }, [submissions, searchTerm, statusFilter, modeFilter]);

  const stats = useMemo(() => {
    return {
      total: submissions.length,
      pending: submissions.filter((s) => s.status === 'PENDING').length,
      approved: submissions.filter((s) => s.status === 'APPROVED').length,
    };
  }, [submissions]);

  return (
    <DoctorShell>
      {gate ?? (
        <div className="flex flex-col gap-6">
          {/* Header & Stats */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between min-w-0">
            <div className="min-w-0">
              <h1 className="heading-page">{t('instr.submissions.title')}</h1>
              <p className="mt-1 text-sm text-slate-500">
                {t('instr.submissions.subtitle')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-xl bg-sanad-blue-soft px-3.5 py-1.5 text-xs font-bold text-sanad-orange">
                {stats.pending} {t('instr.submissions.pendingCount')}
              </span>
              <span className="rounded-xl bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-700 border border-emerald-200">
                {stats.approved} {t('instr.submissions.reviewedCount')}
              </span>
            </div>
          </div>

          {/* Filters Bar */}
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1">
              <Search className="absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder={t('instr.submissions.searchPh')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-xl border border-sanad-silver bg-white py-2.5 ps-10 pe-4 text-sm text-slate-800 placeholder-slate-400 outline-none transition focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Status filter */}
              <div className="flex flex-wrap rounded-xl bg-slate-200/80 p-1 text-xs font-bold max-w-full">
                <button
                  type="button"
                  onClick={() => setStatusFilter('ALL')}
                  className={`rounded-lg px-3 py-1.5 transition ${statusFilter === 'ALL' ? 'bg-white text-sanad-navy shadow-sm' : 'text-slate-600'}`}
                >
                  {t('common.all')}
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('PENDING')}
                  className={`rounded-lg px-3 py-1.5 transition ${statusFilter === 'PENDING' ? 'bg-white text-sanad-orange shadow-sm' : 'text-slate-600'}`}
                >
                  {t('instr.submissions.pendingStatus')}
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('APPROVED')}
                  className={`rounded-lg px-3 py-1.5 transition ${statusFilter === 'APPROVED' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'}`}
                >
                  {t('instr.submissions.approvedStatus')}
                </button>
              </div>

              {/* Mode filter */}
              <div className="flex flex-wrap rounded-xl bg-slate-200/80 p-1 text-xs font-bold max-w-full">
                <button
                  type="button"
                  onClick={() => setModeFilter('ALL')}
                  className={`rounded-lg px-3 py-1.5 transition ${modeFilter === 'ALL' ? 'bg-white text-sanad-navy shadow-sm' : 'text-slate-600'}`}
                >
                  {t('instr.submissions.allTypes')}
                </button>
                <button
                  type="button"
                  onClick={() => setModeFilter('SOLO')}
                  className={`rounded-lg px-3 py-1.5 transition ${modeFilter === 'SOLO' ? 'bg-white text-sanad-navy shadow-sm' : 'text-slate-600'}`}
                >
                  {t('instr.submissions.soloType')}
                </button>
                <button
                  type="button"
                  onClick={() => setModeFilter('TEAM')}
                  className={`rounded-lg px-3 py-1.5 transition ${modeFilter === 'TEAM' ? 'bg-white text-sanad-navy shadow-sm' : 'text-slate-600'}`}
                >
                  {t('instr.submissions.teamType')}
                </button>
              </div>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-600">
              {error}
            </div>
          )}

          {/* Submissions List */}
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Card key={i} className="animate-pulse p-5">
                  <div className="h-5 w-1/3 rounded bg-slate-200" />
                  <div className="mt-3 h-4 w-1/2 rounded bg-slate-200" />
                </Card>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={FileCheck}
              title={t('instr.submissions.noSubs')}
              description={t('instr.submissions.noSubs')}
            />
          ) : (
            <>
            {/* Mobile & Tablet Cards View (also prevents table overflow at 1024px alongside sidebar) */}
            <div className="xl:hidden grid gap-3 md:grid-cols-2">
              {filtered.map((item) => (
                <Card key={`mob-${item.id}`} className="p-4 ring-1 ring-slate-200/80 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-extrabold text-sanad-navy text-sm truncate">{item.studentName}</p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {item.courseCode ? `[${item.courseCode}] ` : ''}{item.projectName}
                      </p>
                    </div>
                    {item.status === 'APPROVED' ? (
                      <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                        {t('instr.submissions.approvedStatus')}
                      </span>
                    ) : item.status === 'REJECTED' ? (
                      <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700 border border-rose-200">
                        {t('instr.submissions.rejectedStatus')}
                      </span>
                    ) : (
                      <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 border border-amber-200">
                        {t('instr.submissions.pendingStatus')}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="truncate min-w-0 flex-1">{item.fileName}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      {item.fileUrl && (
                        <a
                          href={item.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-sanad-navy"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                      <Link
                        href="/instructor/grading/projects"
                        className="inline-flex items-center gap-1 rounded-lg bg-sanad-navy px-2.5 py-1 text-xs font-bold text-white"
                      >
                        {t('instr.projects.gradeLink')}
                      </Link>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            {/* Desktop Wide Table */}
            <div className="hidden xl:block overflow-x-auto rounded-2xl border border-sanad-silver bg-white shadow-sm">
              <table className="w-full min-w-[720px] text-start text-sm">
                <thead className="bg-slate-50 text-xs font-bold text-slate-500 border-b border-sanad-silver">
                  <tr>
                    <th className="px-5 py-3.5">{t('instr.submissions.colStudent')}</th>
                    <th className="px-5 py-3.5">{t('instr.submissions.colProject')}</th>
                    <th className="px-5 py-3.5">{t('instr.submissions.colFile')}</th>
                    <th className="px-5 py-3.5">{t('instr.submissions.colSubmittedAt')}</th>
                    <th className="px-5 py-3.5">{t('instr.submissions.colStatus')}</th>
                    <th className="px-5 py-3.5 text-center">{t('instr.submissions.colActions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                  {filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition">
                      {/* Student / Team */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2.5">
                          <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-bold ${item.mode === 'TEAM' ? 'bg-indigo-100 text-indigo-700' : 'bg-sanad-navy/10 text-sanad-navy'}`}>
                            {item.mode === 'TEAM' ? <Users className="h-4 w-4" /> : <User className="h-4 w-4" />}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-extrabold text-sanad-navy">{item.studentName}</p>
                            <p className="text-xs text-slate-400">
                              {item.mode === 'TEAM' && item.teamName ? `${t('instr.submissions.teamLabel')} ${item.teamName}` : t('instr.submissions.soloType')}
                              {item.academicYear ? ` · ${lang === 'ar' ? (YEAR_NAMES[item.academicYear] || `فرقة ${item.academicYear}`) : `${t('instr.students.yearPrefix')} ${item.academicYear}`}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Project */}
                      <td className="px-5 py-4">
                        <p className="font-bold text-sanad-navy">{item.projectName}</p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          {item.courseCode && (
                            <span dir="ltr" className="rounded bg-sanad-navy/10 px-1.5 py-0.5 font-mono text-[11px] font-bold text-sanad-navy">
                              {item.courseCode}
                            </span>
                          )}
                          <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-500">
                            {item.mode === 'TEAM' ? t('instr.submissions.teamProjectBadge') : t('instr.submissions.soloCaseBadge')}
                          </span>
                        </div>
                      </td>

                      {/* File */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-sanad-orange shrink-0" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-700 max-w-[150px]">{item.fileName}</p>
                            <span className="text-[10px] text-slate-400 tabular-nums">{item.fileSize}</span>
                          </div>
                        </div>
                      </td>

                      {/* Timestamp */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5 text-xs text-slate-600">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          <span title={new Date(item.submittedAt).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')}>
                            {formatArabicTimeAgo(item.submittedAt).relative}
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4">
                        {item.status === 'APPROVED' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {t('instr.submissions.approvedStatus')} {item.grade !== null ? `(${item.grade}/20)` : ''}
                          </span>
                        ) : item.status === 'REJECTED' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 border border-rose-200">
                            <XCircle className="h-3.5 w-3.5" />
                            {t('instr.submissions.rejectedStatus')}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 border border-amber-200">
                            <Clock className="h-3.5 w-3.5" />
                            {t('instr.submissions.pendingStatus')}
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          {item.fileUrl && (
                            <a
                              href={item.fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-sanad-navy transition"
                              title={t('instr.submissions.viewFileTooltip')}
                            >
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          )}
                          <Link
                            href="/instructor/grading/projects"
                            className="inline-flex items-center gap-1 rounded-lg bg-sanad-navy px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-sanad-blue"
                          >
                            {t('instr.projects.gradeLink')}
                            <ArrowUpRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      )}
    </DoctorShell>
  );
}
