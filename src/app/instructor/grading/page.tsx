'use client';
// src/app/instructor/grading/page.tsx
// لوحة الدكتور: تقييم أعمال السنة. الصفحة دي بس بتوجّه لصفحتين منفصلتين:
// المشاريع العملية، وتبادل المهارات.
import React from 'react';
import Link from 'next/link';
import { DoctorShell } from '@/components/doctor/DoctorShell';
import { useDoctorGate } from '@/components/doctor/gradingShared';

const SECTIONS = [
  {
    href: '/instructor/grading/projects',
    title: 'المشاريع العملية',
    desc: 'تقييم المشاريع الفردية والجماعية. الدرجة من 20 لكل طالب.',
  },
  {
    href: '/instructor/grading/skills',
    title: 'تبادل المهارات',
    desc: 'تقييم الطلبة اللي تبادلوا مهارات. الدرجة من 10، مع بونص امتحان الـ AI وفحص المسار.',
  },
] as const;

export default function DoctorGradingHomePage() {
  const { gate } = useDoctorGate();

  return (
    <DoctorShell>
      <div dir="rtl" className="min-h-screen bg-bg-cream pb-12">
        <div className="section-container py-8">
          <h1 className="mb-1 text-2xl font-extrabold">لوحة الدكتور: تقييم أعمال السنة</h1>
          <p className="mb-6 text-sm text-gray-600">اختاري الجزء اللي عايزة تقيّميه. كل جزء في صفحة لوحده.</p>

          {gate ?? (
            <div className="grid gap-4 md:grid-cols-2">
              {SECTIONS.map((s) => (
                <Link
                  key={s.href}
                  href={s.href}
                  className="rounded-2xl border border-gray-200 bg-white p-6 hover:border-indigo-400"
                >
                  <p className="mb-2 text-lg font-bold">{s.title}</p>
                  <p className="text-sm text-gray-600">{s.desc}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </DoctorShell>
  );
}
