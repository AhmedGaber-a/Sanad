// src/components/home/BrandShowcaseSection.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import { ArrowLeft, Compass, Layers, Sparkles, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { SanadLogo } from '@/components/brand/SanadLogo'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

export function BrandShowcaseSection() {
  const { isAuthenticated } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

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
      <div className="section-container">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-sanad-navy via-sanad-navy to-sanad-blue text-white p-8 sm:p-12 lg:p-14 shadow-sanad-lg">
          {/* Geometric Kufic Pattern Overlay */}
          <div className="absolute inset-0 sanad-geo-grid-dark opacity-50 pointer-events-none" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -end-24 w-80 h-80 rounded-full bg-sanad-orange/15 blur-3xl"
          />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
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

            {/* Geometric Brand Composition Card */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="w-full max-w-sm rounded-3xl bg-white/10 backdrop-blur-md border border-white/15 p-8 text-center space-y-5 relative">
                <div className="mx-auto inline-flex">
                  <SanadLogo variant="dark" size="lg" />
                </div>

                <div className="space-y-2">
                  <p className="font-kufi text-lg font-bold text-white">
                    {isAr ? 'جسر بين القاعة الدراسية وسوق العمل' : 'Bridging Classroom & Practice'}
                  </p>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {isAr
                      ? 'مشروعات تطبيقية حقيقية، تعاون طلابي مشترك، وإشراف أكاديمي ومهني مستقل.'
                      : 'Real practical projects, cross-department peer teamwork, and independent evaluations.'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-2 text-xs">
                  <div className="rounded-2xl bg-white/10 border border-white/10 px-3 py-2.5 font-semibold text-white">
                    {isAr ? 'تطبيق عملي' : 'Hands-On'}
                  </div>
                  <div className="rounded-2xl bg-white/10 border border-white/10 px-3 py-2.5 font-semibold text-white">
                    {isAr ? 'تبادل خبرات' : 'Skill Swap'}
                  </div>
                  <div className="rounded-2xl bg-white/10 border border-white/10 px-3 py-2.5 font-semibold text-white">
                    {isAr ? 'تعاون طلابي' : 'Peer Teams'}
                  </div>
                  <div className="rounded-2xl bg-sanad-orange/20 border border-sanad-orange/40 px-3 py-2.5 font-bold text-orange-200">
                    {isAr ? 'تقييم مزدوج' : 'Dual Eval'}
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
