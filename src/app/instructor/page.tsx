'use client';
// src/app/instructor/page.tsx
// لوحة الدكتور الرئيسية: أرقام سريعة، آخر التسليمات، وإجراءات سريعة. كل الأرقام من الداتا الحقيقية.
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowLeftRight, CheckCircle2, Clock, Users } from 'lucide-react';
import { DoctorShell } from '@/components/doctor/DoctorShell';
import { Avatar, Card, NoticeBar, Pill, studentName, useDoctorGate, type Student } from '@/components/doctor/gradingShared';
import { useAuth } from '@/lib/context/AuthContext';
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
  navy: 'bg-brand-navy text-white',
  orange: 'bg-brand-orange text-white',
  blue: 'bg-brand-blue text-white',
  green: 'bg-emerald-500 text-white',
} as const;

async function getJson(url: string) {
  const res = await fetch(url, { credentials: 'include', cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'تعذر تحميل البيانات');
  return data;
}

export default function DoctorDashboardPage() {
  const { user } = useAuth();
  const { isAuthenticated, isDoctor, gate } = useDoctorGate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [studentCount, setStudentCount] = useState(0);
  const [rows, setRows] = useState<WorkRow[]>([]);
  const [swapCount, setSwapCount] = useState(0);

  useEffect(() => {
    if (!isAuthenticated || !isDoctor) return;
    setLoading(true);
    Promise.all([
      getJson('/api/instructor/students'),
      getJson('/api/instructor/projects?type=SOLO'),
      getJson('/api/instructor/projects?type=TEAM'),
      getJson('/api/instructor/skill-exchanges'),
    ])
      .then(([students, solo, team, swaps]) => {
        setStudentCount(students.students?.length ?? 0);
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
    { label: 'الطلبة', value: studentCount, href: '/instructor/students', icon: Users, tone: 'navy' as const },
    { label: 'بانتظار التقييم', value: pending, href: '/instructor/grading/projects', icon: Clock, tone: 'orange' as const },
    { label: 'تبادلات مقبولة', value: swapCount, href: '/instructor/grading/skills', icon: ArrowLeftRight, tone: 'blue' as const },
    { label: 'متقيّمين', value: graded, href: '/instructor/grading/projects', icon: CheckCircle2, tone: 'green' as const },
  ];

  return (
    <DoctorShell>
      {gate ?? (
        <div className="flex flex-col gap-6">
          <section className="relative overflow-hidden rounded-3xl bg-brand-navy p-6 text-white md:p-8">
            <div aria-hidden="true" className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-brand-orange/30 blur-3xl" />
            <div className="relative">
              <p className="text-sm font-semibold text-brand-orange">لوحة الدكتور</p>
              <h1 className="mt-1 text-2xl font-extrabold md:text-3xl">أهلاً يا دكتور {user?.name}!</h1>
              <p className="mt-2 max-w-xl text-sm text-slate-300">ده ملخص شغلك في أعمال السنة وتبادل المهارات.</p>
            </div>
          </section>

          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {stats.map((s) => {
              const Icon = s.icon;
              return (
                <Link key={s.label} href={s.href} className="group block focus-visible:outline-none">
                  <Card className="flex items-center gap-4 p-5 transition group-hover:-translate-y-0.5 group-hover:shadow-md group-focus-visible:ring-2 group-focus-visible:ring-brand-orange">
                    <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${ICON_TONE[s.tone]}`}>
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-2xl font-extrabold tabular-nums text-brand-navy">{s.value}</p>
                      <p className="text-xs font-semibold text-slate-500">{s.label}</p>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>

          {error && <NoticeBar notice={{ type: 'err', text: error }} />}

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-brand-navy">آخر التسليمات</h2>
                <Link href="/instructor/grading/projects" className="flex items-center gap-1 text-sm font-semibold text-brand-orange hover:underline">
                  عرض الكل <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              {loading && <p className="py-6 text-sm text-slate-500">بيتحمل...</p>}
              {!loading && recent.length === 0 && (
                <p className="py-8 text-center text-sm text-slate-500">مفيش تسليمات لسه.</p>
              )}

              <ul className="divide-y divide-slate-100">
                {recent.map((r) => {
                  const time = formatArabicTimeAgo(r.work.submittedAt);
                  return (
                    <li key={r.key} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={studentName(r.student)} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-text-primary">{studentName(r.student)}</p>
                          <p className="truncate text-xs text-slate-500">
                            {r.project.title} · {r.mode === 'TEAM' ? 'جماعي' : 'فردي'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {r.grade ? <Pill tone="green">متقيّم</Pill> : <Pill tone="amber">بانتظار التقييم</Pill>}
                        <span className="text-xs text-slate-500">{time.relative}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>

            <Card>
              <h2 className="text-lg font-extrabold text-brand-navy">إجراءات سريعة</h2>
              <div className="mt-4 flex flex-col gap-3">
                <Link
                  href="/instructor/grading/projects"
                  className="flex items-center justify-between rounded-xl bg-brand-navy px-4 py-3 text-sm font-bold text-white transition hover:opacity-90"
                >
                  تقييم المشاريع العملية <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/instructor/grading/skills"
                  className="flex items-center justify-between rounded-xl bg-brand-orange px-4 py-3 text-sm font-bold text-white transition hover:bg-brand-orange-dark"
                >
                  تقييم تبادل المهارات <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/instructor/students"
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-brand-navy transition hover:bg-slate-50"
                >
                  عرض الطلبة <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </Card>
          </div>
        </div>
      )}
    </DoctorShell>
  );
}
