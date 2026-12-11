// src/components/home/BrandShowcaseSection.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  Compass,
  Layers,
  Sparkles,
  CheckCircle2,
  GraduationCap,
  Building2,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

export function BrandShowcaseSection() {
  const { isAuthenticated } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  const journeySteps = isAr
    ? [
        { num: '٠١', title: 'تسجيل المهارات', desc: 'حدّد مهاراتك الحالية وتخصصك الدراسي.' },
        { num: '٠٢', title: 'انضمام لمشروع', desc: 'اختر حالة فردية أو فريقاً متكامل المهارات.' },
        { num: '٠٣', title: 'التنفيذ والتسليم', desc: 'قدّم مخرجات عملية حقيقية بمراجعة فريق العمل.' },
        { num: '٠٤', title: 'تقييم مزدوج', desc: 'اعتماد أكاديمي من أستاذك وتقييم مهني من الشركة.' },
      ]
    : [
        { num: '01', title: 'Map Skills', desc: 'Set your current skills and academic focus.' },
        { num: '02', title: 'Join a Case', desc: 'Pick a solo brief or a multi-disciplinary team.' },
        { num: '03', title: 'Deliver Work', desc: 'Submit real artifacts backed by peer teamwork.' },
        { num: '04', title: 'Dual Review', desc: 'Separate instructor and partner-company feedback.' },
      ]

  const highlights = isAr
    ? [
        'مشروعات وحالات عملية مرتبطة بمقرراتك الدراسية',
        'تعاون بنّاء بين طلاب الأقسام والتخصصات المختلفة',
        'منظومة تبادل مهارات لتعليم وتعلّم الخبرات العملية',
        'تقييم أكاديمي مستقل وتقييم مهني منفصل بدون دمج',
      ]
    : [
        'Practical projects & cases aligned with academic courses',
        'Cross-departmental collaboration among fellow students',
        'Structured peer skill exchange for teaching & learning',
        'Strictly separated academic and professional evaluations',
      ]

  return (
    <section className="py-16 md:py-24 bg-white border-y border-sanad-silver/70">
      <div className="section-container space-y-10">
        {/* 4-Step Practical Workflow Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {journeySteps.map((step) => (
            <div
              key={step.num}
              className="rounded-2xl bg-sanad-bg border border-sanad-silver/80 p-5 flex items-start gap-3.5"
            >
              <span className="font-kufi text-sm font-extrabold text-sanad-blue bg-sanad-blue-soft border border-sanad-blue/15 rounded-xl px-2.5 py-1.5 shrink-0 tabular-nums">
                {step.num}
              </span>
              <div>
                <h3 className="font-kufi text-sm font-bold text-sanad-navy mb-1">
                  {step.title}
                </h3>
                <p className="text-xs text-text-body leading-relaxed">{step.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Architectural Dual Evaluation Showcase Banner */}
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-sanad-navy via-sanad-navy to-sanad-blue text-white p-8 sm:p-12 lg:p-14 shadow-sanad-lg">
          <div className="absolute inset-0 sanad-geo-grid-dark opacity-50 pointer-events-none" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -end-24 w-80 h-80 rounded-full bg-sanad-orange/15 blur-3xl"
          />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-4 py-1.5 text-xs font-bold text-orange-300">
                <Sparkles size={14} />
                <span>{isAr ? 'قيمة المعرفة والتطبيق' : 'Value Through Practice'}</span>
              </div>

              <h2 className="font-kufi text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white leading-[1.45] text-balance">
                {isAr
                  ? 'مع سند... كل مهارة لها قيمة، وكل فكرة لها فرصة.'
                  : 'With Sanad... Every skill has value, and every idea has an opportunity.'}
              </h2>

              <p className="text-slate-200 text-sm sm:text-base leading-[1.9] max-w-2xl">
                {isAr
                  ? 'نؤمن أن التعليم الجامعي يكتمل حين يمتد إلى الممارسة العملية، وحين يجد كل طالب مساحة آمنة لتجربة ما تعلّمه وتطوير مهاراته ضمن فرق متعددة التخصصات.'
                  : 'University learning thrives when theory meets practical application, giving every student a trusted space to execute projects and exchange knowledge across majors.'}
              </p>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-100">
                    <CheckCircle2 size={17} className="text-sanad-orange shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2 flex flex-wrap items-center gap-3.5">
                <Link href={isAuthenticated ? '/practical' : '/onboarding/register'}>
                  <Button variant="accent" size="lg" className="rounded-xl">
                    <Layers size={18} />
                    <span>
                      {isAuthenticated
                        ? isAr
                          ? 'تصفح المشروعات العملية'
                          : 'Browse Practical Projects'
                        : isAr
                          ? 'ابدأ رحلتك الآن'
                          : 'Start Your Journey'}
                    </span>
                    <ArrowLeft size={16} className="ltr:rotate-180" />
                  </Button>
                </Link>
                <Link href="/about">
                  <Button
                    variant="ghost"
                    size="lg"
                    className="rounded-xl bg-white/10 text-white border-white/20 hover:bg-white hover:text-sanad-navy"
                  >
                    <Compass size={17} />
                    <span>{isAr ? 'تعرّف على رسالة سند' : 'Explore Sanad Vision'}</span>
                  </Button>
                </Link>
              </div>
            </div>

            {/* Dual Evaluation Integrity Comparison Panel */}
            <div className="lg:col-span-6 space-y-4">
              <div className="rounded-3xl bg-white/10 backdrop-blur-md border border-white/15 p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-kufi text-sm font-bold text-white">
                    {isAr
                      ? 'فصل المسارين: الأكاديمي مقابل المهني'
                      : 'Strict Dual-Track Separation'}
                  </span>
                  <span className="rounded-full bg-sanad-orange/20 border border-sanad-orange/40 px-3 py-1 text-[11px] font-bold text-orange-200">
                    {isAr ? 'دون دمج درجات' : 'Never Merged'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="rounded-2xl bg-white/10 border border-white/15 p-4 space-y-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-xl bg-sky-400/20 flex items-center justify-center">
                        <GraduationCap size={18} className="text-sky-300" />
                      </span>
                      <p className="font-kufi text-sm font-bold text-white">
                        {isAr ? 'التقييم الأكاديمي' : 'Academic Evaluation'}
                      </p>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {isAr
                        ? 'بإشراف عضو هيئة التدريس داخل المعهد على مشروعات الشعبة والمقررات.'
                        : 'Evaluated by the assigned course instructor inside the academic program.'}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-sanad-orange/15 border border-sanad-orange/35 p-4 space-y-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-xl bg-sanad-orange/25 flex items-center justify-center">
                        <Building2 size={18} className="text-orange-300" />
                      </span>
                      <p className="font-kufi text-sm font-bold text-white">
                        {isAr ? 'التقييم المهني' : 'Professional Evaluation'}
                      </p>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      {isAr
                        ? 'ملاحظات مكتوبة أولاً ثم نسبة مئوية (٠-١٠٠٪) من الشركة عبر نظام الإدارة المستقل.'
                        : 'Written review notes followed by an independent percentage score via the ERP.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
