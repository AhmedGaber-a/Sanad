'use client';
// src/app/instructor/students/page.tsx
// قائمة الطلبة: مشاريعهم المكتملة والحالات المعتمدة، ويتفلتروا حسب القسم.
import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/lib/context/LanguageContext';
import { DoctorShell } from '@/components/doctor/DoctorShell';
import { Avatar, Card, EmptyState, NoticeBar, PageHeader, Pill, Segmented, useDoctorGate } from '@/components/doctor/gradingShared';
import { DEPARTMENTS } from '@/lib/departments';

type Project = { id: string; title: string; domain: string; grade: string; completedDate: string };
type Case = { id: string; caseTitle: string; fileName: string; grade: number | null; reviewedAt: string | null };
type Student = {
  id: string;
  name: string;
  fullName: string;
  college: string;
  academicYear: number | null;
  specialty: string;
  points: number;
  projects: Project[];
  approvedCases: Case[];
};

const DEPT_OPTIONS = [
  ['', 'الكل'],
  ...DEPARTMENTS.map((d) => [d.label, d.labelAr] as const),
] as const;

export default function InstructorStudentsPage() {
  const { t } = useLanguage();
  const { isAuthenticated, isDoctor, gate } = useDoctorGate();
  const [department, setDepartment] = useState<string>('');
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !isDoctor) return;
    setLoading(true);
    const params = department ? `?college=${encodeURIComponent(department)}` : '';
    fetch(`/api/instructor/students${params}`, { credentials: 'include', cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || t('instr.loadFail'));
          setStudents([]);
          return;
        }
        setError('');
        setStudents(data.students || []);
      })
      .catch(() => setError(t('instr.serverErr')))
      .finally(() => setLoading(false));
  }, [department, isAuthenticated, isDoctor, t]);

  return (
    <DoctorShell>
      <PageHeader
        title={t('instr.title')}
        subtitle={t('instr.sub')}
        actions={
          <div className="max-w-full overflow-x-auto">
            <Segmented label="القسم" value={department} options={DEPT_OPTIONS} onChange={setDepartment} />
          </div>
        }
      />

      {gate ?? (
        <div className="flex flex-col gap-4">
          {error && <NoticeBar notice={{ type: 'err', text: error }} />}

          {loading ? (
            <p className="text-sm text-slate-500">{t('common.loading')}</p>
          ) : students.length === 0 ? (
            <EmptyState>{t('instr.noData')}</EmptyState>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {students.map((s) => {
                const name = s.fullName || s.name;
                return (
                  <Card key={s.id} className="flex flex-col gap-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={name} />
                        <div className="min-w-0">
                          <p className="truncate font-bold text-brand-navy">{name}</p>
                          <p className="truncate text-xs text-slate-500">
                            {s.college}
                            {s.academicYear ? ` · ${t('instr.yearWord')} ${s.academicYear}` : ''}
                          </p>
                        </div>
                      </div>
                      <Pill tone="blue">
                        {s.points} {t('instr.points')}
                      </Pill>
                    </div>

                    <div>
                      <p className="mb-2 text-xs font-bold text-slate-500">
                        {t('instr.doneProjects')} ({s.projects.length})
                      </p>
                      {s.projects.length === 0 ? (
                        <p className="text-xs text-slate-400">{t('instr.none')}</p>
                      ) : (
                        <ul className="space-y-1.5 text-sm">
                          {s.projects.map((p) => (
                            <li key={p.id} className="flex items-center justify-between gap-3">
                              <span className="truncate text-text-primary">{p.title}</span>
                              <span className="shrink-0 text-xs text-slate-500">
                                {p.domain} · {p.grade}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div>
                      <p className="mb-2 text-xs font-bold text-slate-500">
                        {t('instr.approvedCases')} ({s.approvedCases.length})
                      </p>
                      {s.approvedCases.length === 0 ? (
                        <p className="text-xs text-slate-400">{t('instr.none')}</p>
                      ) : (
                        <ul className="space-y-1.5 text-sm">
                          {s.approvedCases.map((c) => (
                            <li key={c.id} className="flex items-center justify-between gap-3">
                              <span className="truncate text-text-primary">{c.caseTitle || c.fileName}</span>
                              {c.grade !== null && (
                                <span className="shrink-0 text-xs font-semibold text-brand-navy">{c.grade}/100</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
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
