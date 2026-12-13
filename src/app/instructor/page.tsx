'use client';
// src/app/instructor/page.tsx
// Instructor Dashboard Overview (Section 11.3).
// Aggregates assigned courses, enrolled students, active submissions, and evaluation status from real backend endpoints.
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Users,
  BookOpen,
  FileCheck,
  FolderKanban,
  GraduationCap,
} from 'lucide-react';
import { DoctorShell } from '@/components/doctor/DoctorShell';
import { Avatar, Card, NoticeBar, Pill, studentName, useDoctorGate, type Student } from '@/components/doctor/gradingShared';
import { useAuth } from '@/lib/context/AuthContext';
import { useLanguage } from '@/lib/context/LanguageContext';
import { formatArabicTimeAgo } from '@/lib/utils/timeAgo';

type WorkRow = {
  key: string;
  mode: 'SOLO' | 'TEAM';
  project: { id: string; title: string };
  student: Student;
  work: { submittedAt: string | null };
  grade: { grade: number } | null;
};

const ICON_TONE = {
  navy: 'bg-sanad-blue-soft text-sanad-navy border border-sanad-silver',
  orange: 'bg-sanad-orange-soft text-[#A95724] border border-sanad-orange/25',
  blue: 'bg-sanad-blue-soft text-sanad-blue border border-sanad-silver',
  green: 'bg-[#EDF5F1] text-[#3F6C57] border border-sanad-success/25',
} as const;

async function getJson(url: string) {
  const res = await fetch(url, { credentials: 'include', cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'تعذر تحميل البيانات');
  return data;
}

export default function DoctorDashboardPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { isAuthenticated, isDoctor, gate } = useDoctorGate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [studentCount, setStudentCount] = useState(0);
  const [coursesCount, setCoursesCount] = useState(0);
  const [rows, setRows] = useState<WorkRow[]>([]);
  const [swapCount, setSwapCount] = useState(0);

  useEffect(() => {
    if (!isAuthenticated || !isDoctor) return;
    setLoading(true);
    Promise.all([
      getJson('/api/instructor/students'),
      getJson('/api/instructor/courses'),
      getJson('/api/instructor/projects?type=SOLO'),
      getJson('/api/instructor/projects?type=TEAM'),
      getJson('/api/instructor/skill-exchanges'),
    ])
      .then(([students, courses, solo, team, swaps]) => {
        setStudentCount(students.students?.length ?? 0);
        setCoursesCount(courses.courses?.length ?? 0);
        setRows([...(solo.rows ?? []), ...(team.rows ?? [])]);
        setSwapCount(swaps.swaps?.length ?? 0);
        setError('');
      })
      .catch((e) => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, [isAuthenticated, isDoctor]);

  const pending = rows.filter((r) => !r.grade).length;
  const graded = rows.length - pending;
  const recent = rows
    .filter((r) => r.work.submittedAt)
    .sort((a, b) => new Date(b.work.submittedAt!).getTime() - new Date(a.work.submittedAt!).getTime())
    .slice(0, 5);

  const stats = [
    { label: t('instr.dash.statCourses'), value: coursesCount, href: '/instructor/courses', icon: BookOpen, tone: 'navy' as const },
    { label: t('instr.dash.statStudents'), value: studentCount, href: '/instructor/students', icon: Users, tone: 'blue' as const },
    { label: t('instr.dash.statPending'), value: pending, href: '/instructor/grading/projects', icon: Clock, tone: 'orange' as const },
    { label: t('instr.dash.statGraded'), value: graded, href: '/instructor/grading/projects', icon: CheckCircle2, tone: 'green' as const },
  ];

  return (
    <DoctorShell>
      {gate ?? (
        <div className="flex flex-col gap-6">
          {/* Calm Welcome Banner */}
          <section className="rounded-2xl bg-white border border-sanad-silver p-6 md:p-8 shadow-sanad">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1.5 rounded-full bg-sanad-blue-soft border border-sanad-silver px-3 py-1 text-xs font-semibold text-sanad-navy">
                    <GraduationCap className="h-3.5 w-3.5 text-sanad-orange" />
                    {t('instr.dash.badgeLabel')}
                  </span>
                </div>
                <h1 className="heading-page mt-2.5">
                  {t('instr.dash.welcome')} {user?.name || ''}!
                </h1>
                <p className="mt-1.5 max-w-xl text-xs md:text-sm text-text-body leading-relaxed">
                  {t('instr.dash.subtitle')}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href="/instructor/grading/projects"
                  className="rounded-xl bg-sanad-orange px-4 py-2.5 text-xs font-bold text-white shadow-sanad transition hover:bg-sanad-orange-dark"
                >
                  {t('instr.courses.grades')}
                </Link>
              </div>
            </div>
          </section>

          {/* Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 xl:grid-cols-4">
            {stats.map((s) => {
              const Icon = s.icon;
              return (
                <Link key={s.label} href={s.href} className="group block focus-visible:outline-none min-w-0">
                  <Card className="flex items-center gap-3.5 sm:gap-4 p-4 sm:p-5 transition group-hover:-translate-y-0.5 group-hover:shadow-md group-focus-visible:ring-2 group-focus-visible:ring-brand-orange">
                    <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${ICON_TONE[s.tone]} shadow-sm`}>
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-2xl font-black tabular-nums text-sanad-navy">{s.value}</p>
                      <p className="text-xs font-bold text-slate-500 truncate">{s.label}</p>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>

          {error && <NoticeBar notice={{ type: 'err', text: error }} />}

          {/* Recent Submissions & Quick Actions */}
          <div className="grid gap-6 lg:grid-cols-3 min-w-0">
            {/* Recent Deliverables */}
            <Card className="lg:col-span-2 p-4 sm:p-6 min-w-0">
              <div className="mb-4 flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h2 className="font-kufi text-base font-extrabold text-sanad-navy">{t('instr.dash.recentTitle')}</h2>
                  <p className="text-xs text-slate-400">{t('instr.submissions.subtitle')}</p>
                </div>
                <Link
                  href="/instructor/submissions"
                  className="flex items-center gap-1 text-xs font-bold text-sanad-orange hover:underline"
                >
                  {t('instr.projects.submissions')} <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                </Link>
              </div>

              {loading && (
                <div className="py-8 text-center text-xs text-slate-400">{t('common.loading')}</div>
              )}

              {!loading && recent.length === 0 && (
                <div className="py-10 text-center">
                  <FileCheck className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-600">{t('instr.dash.noRecent')}</p>
                </div>
              )}

              <ul className="divide-y divide-slate-100">
                {recent.map((r) => {
                  const time = formatArabicTimeAgo(r.work.submittedAt);
                  return (
                    <li key={r.key} className="flex flex-wrap items-center justify-between gap-3 py-3 hover:bg-slate-50/50 px-2 rounded-xl transition">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={studentName(r.student)} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate font-extrabold text-sm text-text-primary">{studentName(r.student)}</p>
                          <p className="truncate text-xs text-slate-500">
                            {r.project.title} · <span className="text-sanad-navy font-semibold">{r.mode === 'TEAM' ? t('instr.dash.teamMode') : t('instr.dash.soloMode')}</span>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {r.grade ? (
                          <Pill tone="green">{t('instr.grading.graded')} ({r.grade.grade}/20)</Pill>
                        ) : (
                          <Pill tone="amber">{t('instr.dash.pendingReview')}</Pill>
                        )}
                        <span className="text-[11px] text-slate-400 tabular-nums">{time.relative}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>

            {/* Quick Actions Panel */}
            <Card className="p-4 sm:p-6 flex flex-col justify-between min-w-0">
              <div>
                <h2 className="font-kufi text-base font-extrabold text-sanad-navy pb-3 border-b border-slate-100">
                  {t('instr.dash.quickActionsTitle')}
                </h2>
                <div className="mt-4 flex flex-col gap-2.5">
                  <Link
                    href="/instructor/grading/projects"
                    className="flex items-center justify-between gap-2 rounded-xl bg-sanad-navy p-3 text-xs font-bold text-white transition hover:bg-sanad-navy/90 shadow-sm min-w-0"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <FolderKanban className="h-4 w-4 text-sanad-orange shrink-0" />
                      <span className="truncate">{t('instr.dash.gradeProjects')}</span>
                    </span>
                    <ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" />
                  </Link>

                  <Link
                    href="/instructor/submissions"
                    className="flex items-center justify-between gap-2 rounded-xl border border-sanad-silver bg-white p-3 text-xs font-bold text-sanad-navy transition hover:bg-slate-50 min-w-0"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <FileCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span className="truncate">{t('instr.dash.reviewSubmissions')}</span>
                    </span>
                    <ArrowLeft className="h-3.5 w-3.5 text-slate-400 shrink-0 rtl:rotate-180" />
                  </Link>

                  <Link
                    href="/instructor/grading/skills"
                    className="flex items-center justify-between gap-2 rounded-xl border border-sanad-silver bg-white p-3 text-xs font-bold text-sanad-navy transition hover:bg-slate-50 min-w-0"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <ArrowLeftRight className="h-4 w-4 text-blue-600 shrink-0" />
                      <span className="truncate">{t('instr.dash.gradeSkills')}</span>
                    </span>
                    <ArrowLeft className="h-3.5 w-3.5 text-slate-400 shrink-0 rtl:rotate-180" />
                  </Link>

                  <Link
                    href="/instructor/courses"
                    className="flex items-center justify-between gap-2 rounded-xl border border-sanad-silver bg-white p-3 text-xs font-bold text-sanad-navy transition hover:bg-slate-50 min-w-0"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <BookOpen className="h-4 w-4 text-slate-600 shrink-0" />
                      <span className="truncate">{t('instr.dash.myCourses')}</span>
                    </span>
                    <ArrowLeft className="h-3.5 w-3.5 text-slate-400 shrink-0 rtl:rotate-180" />
                  </Link>

                  <Link
                    href="/instructor/students"
                    className="flex items-center justify-between gap-2 rounded-xl border border-sanad-silver bg-white p-3 text-xs font-bold text-sanad-navy transition hover:bg-slate-50 min-w-0"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Users className="h-4 w-4 text-slate-600 shrink-0" />
                      <span className="truncate">{t('instr.dash.studentRoster')}</span>
                    </span>
                    <ArrowLeft className="h-3.5 w-3.5 text-slate-400 shrink-0 rtl:rotate-180" />
                  </Link>
                </div>
              </div>

              <div className="mt-6 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-500 border border-sanad-silver/60 leading-relaxed">
                <p className="font-bold text-slate-700 mb-0.5">{t('instr.dash.integrityTitle')}</p>
                {t('instr.dash.integrityBody')}
              </div>
            </Card>
          </div>
        </div>
      )}
    </DoctorShell>
  );
}
