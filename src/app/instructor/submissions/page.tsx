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
import { formatArabicTimeAgo } from '@/lib/utils/timeAgo';
import { YEAR_NAMES } from '@/lib/doctorFilters';

type SubmissionItem = {
  id: string;
  mode: 'SOLO' | 'TEAM';
  projectName: string;
  projectId: string;
  projectSlug: string;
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
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-black text-brand-navy md:text-3xl">التسليمات الميدانية</h1>
              <p className="mt-1 text-sm text-slate-500">
                متابعة مخرجات مشاريع الطلاب، فحص الملفات المرفقة، وتوثيق توقيتات التسليم.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="rounded-xl bg-brand-orange/10 px-3.5 py-1.5 text-xs font-bold text-brand-orange">
                {stats.pending} بانتظار المراجعة
              </span>
              <span className="rounded-xl bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-700 border border-emerald-200">
                {stats.approved} تم تقييمها
              </span>
            </div>
          </div>

          {/* Filters Bar */}
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1">
              <Search className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="ابحث باسم الطالب، المشروع، الفريق، أو اسم الملف..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-10 pl-4 text-sm text-slate-800 placeholder-slate-400 outline-none transition focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Status filter */}
              <div className="flex rounded-xl bg-slate-200/80 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setStatusFilter('ALL')}
                  className={`rounded-lg px-3 py-1.5 transition ${statusFilter === 'ALL' ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-600'}`}
                >
                  الكل
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('PENDING')}
                  className={`rounded-lg px-3 py-1.5 transition ${statusFilter === 'PENDING' ? 'bg-white text-brand-orange shadow-sm' : 'text-slate-600'}`}
                >
                  قيد المراجعة
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('APPROVED')}
                  className={`rounded-lg px-3 py-1.5 transition ${statusFilter === 'APPROVED' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'}`}
                >
                  مكتمل التقييم
                </button>
              </div>

              {/* Mode filter */}
              <div className="flex rounded-xl bg-slate-200/80 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setModeFilter('ALL')}
                  className={`rounded-lg px-3 py-1.5 transition ${modeFilter === 'ALL' ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-600'}`}
                >
                  كل الأنواع
                </button>
                <button
                  type="button"
                  onClick={() => setModeFilter('SOLO')}
                  className={`rounded-lg px-3 py-1.5 transition ${modeFilter === 'SOLO' ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-600'}`}
                >
                  فردي
                </button>
                <button
                  type="button"
                  onClick={() => setModeFilter('TEAM')}
                  className={`rounded-lg px-3 py-1.5 transition ${modeFilter === 'TEAM' ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-600'}`}
                >
                  جماعي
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
              title="لا توجد تسليمات مسجلة"
              description={
                searchTerm || statusFilter !== 'ALL' || modeFilter !== 'ALL'
                  ? 'لا توجد نتائج تطابق معايير التصفية الحالية.'
                  : 'لم يقم الطلاب برفع تسليمات على المشاريع التابعة لمقرراتك حتى الآن.'
              }
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 text-xs font-bold text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3.5">الطالب / الفريق</th>
                    <th className="px-5 py-3.5">المشروع العملي</th>
                    <th className="px-5 py-3.5">الملف المرفوع</th>
                    <th className="px-5 py-3.5">توقيت التسليم</th>
                    <th className="px-5 py-3.5">الحالة الأكاديمية</th>
                    <th className="px-5 py-3.5 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                  {filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition">
                      {/* Student / Team */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2.5">
                          <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-bold ${item.mode === 'TEAM' ? 'bg-indigo-100 text-indigo-700' : 'bg-brand-navy/10 text-brand-navy'}`}>
                            {item.mode === 'TEAM' ? <Users className="h-4 w-4" /> : <User className="h-4 w-4" />}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-extrabold text-brand-navy">{item.studentName}</p>
                            <p className="text-xs text-slate-400">
                              {item.mode === 'TEAM' && item.teamName ? `فريق: ${item.teamName}` : 'تسليم فردي'}
                              {item.academicYear ? ` · ${YEAR_NAMES[item.academicYear] || `فرقة ${item.academicYear}`}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Project */}
                      <td className="px-5 py-4">
                        <p className="font-bold text-brand-navy">{item.projectName}</p>
                        <span className="inline-block mt-0.5 rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-500">
                          {item.mode === 'TEAM' ? 'مشروع فرق' : 'حالة عملية'}
                        </span>
                      </td>

                      {/* File */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-brand-orange shrink-0" />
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
                          <span title={new Date(item.submittedAt).toLocaleString('ar-EG')}>
                            {formatArabicTimeAgo(item.submittedAt).relative}
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4">
                        {item.status === 'APPROVED' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            تم التقييم {item.grade !== null ? `(${item.grade}/20)` : ''}
                          </span>
                        ) : item.status === 'REJECTED' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 border border-rose-200">
                            <XCircle className="h-3.5 w-3.5" />
                            مرفوض
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 border border-amber-200">
                            <Clock className="h-3.5 w-3.5" />
                            قيد المراجعة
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
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-navy transition"
                              title="معاينة الملف المرفق بأمان"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          )}
                          <Link
                            href="/instructor/grading/projects"
                            className="inline-flex items-center gap-1 rounded-lg bg-brand-navy px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-brand-orange"
                          >
                            تقييم
                            <ArrowUpRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </DoctorShell>
  );
}
