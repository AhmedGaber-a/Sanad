// src/components/home/ProblemGapSection.tsx
'use client'
import React from 'react'
import { BookOpen, Briefcase, ArrowLeftRight } from 'lucide-react'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { useLanguage } from '@/lib/context/LanguageContext'

/**
 * Section 2: Explains how practical application complements academic study
 * without criticizing universities or faculty members.
 */
export function ProblemGapSection() {
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  const academicPoints = isAr
    ? [
        'المقررات الدراسية والتخصصية',
        'المحاضرات والمراجع العلمية',
        'المفاهيم النظرية والتأسيسية',
        'المعرفة الأكاديمية الرصينة',
      ]
    : [
        'Academic courses and disciplines',
        'Structured lectures and references',
        'Core theoretical frameworks',
        'Foundational academic knowledge',
      ]

  const practicalPoints = isAr
    ? [
        'حالات عملية مستمدة من الواقع',
        'تحديات أعمال ومتطلبات تطبيقية',
        'مشروعات فردية وجماعية موثّقة',
        'مهارات مهنية وجاهزية للعمل',
      ]
    : [
        'Real-world practical cases',
        'Authentic business challenges',
        'Solo & team project execution',
        'Career readiness & applied skills',
      ]

  return (
    <section className="py-16 md:py-20 bg-white border-b border-sanad-silver">
      <div className="section-container">
        <SectionHeader
          label={isAr ? 'تكامل المعرفة والتطبيق' : 'Bridging the Gap'}
          title={
            isAr
              ? 'التعلم الحقيقي يبدأ عندما نطبق ما نتعلمه.'
              : 'Meaningful Learning Begins When Theory Meets Practice.'
          }
          subtitle={
            isAr
              ? 'يكمّل التطبيق العملي الدراسة الجامعية؛ فيجمع الطالب بين الفهم العلمي الرصين والخبرة الواقعية المطلوبة.'
              : 'Hands-on experience complements university education so students pair strong academic understanding with applied execution.'
          }
        />

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-11 gap-5 items-stretch">
          {/* Academic Column */}
          <div className="lg:col-span-5 rounded-2xl bg-sanad-blue-soft border border-sanad-silver p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="w-11 h-11 rounded-xl bg-white border border-sanad-silver flex items-center justify-center text-sanad-navy mb-4">
                <BookOpen size={20} strokeWidth={1.8} />
              </div>
              <h3 className="font-kufi text-lg font-bold text-sanad-navy mb-2">
                {isAr ? 'التعلّم الأكاديمي' : 'Academic Learning'}
              </h3>
              <p className="text-sm text-text-body mb-5 leading-relaxed">
                {isAr
                  ? 'القاعدة العلمية التي يكتسبها الطالب داخل المعهد والجامعة عبر مقرراته.'
                  : 'The scientific foundation students build inside university coursework.'}
              </p>
              <ul className="space-y-2.5">
                {academicPoints.map((pt) => (
                  <li key={pt} className="flex items-center gap-2.5 text-sm font-medium text-text-primary">
                    <span className="w-2 h-2 rounded-full bg-sanad-navy shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Connecting Bridge Indicator */}
          <div className="lg:col-span-1 flex items-center justify-center py-2">
            <div className="w-11 h-11 rounded-full bg-sanad-orange-soft border border-sanad-orange/30 text-[#A95724] flex items-center justify-center">
              <ArrowLeftRight size={18} />
            </div>
          </div>

          {/* Practical Column */}
          <div className="lg:col-span-5 rounded-2xl bg-sanad-beige border border-[#EAE2D8] p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="w-11 h-11 rounded-xl bg-white border border-[#EAE2D8] flex items-center justify-center text-[#A95724] mb-4">
                <Briefcase size={20} strokeWidth={1.8} />
              </div>
              <h3 className="font-kufi text-lg font-bold text-sanad-navy mb-2">
                {isAr ? 'التطبيق العملي' : 'Practical Application'}
              </h3>
              <p className="text-sm text-text-body mb-5 leading-relaxed">
                {isAr
                  ? 'ترجمة المعرفة الدراسية إلى حلول وتجارب ملموسة في مشاريع وتحديات واقعية.'
                  : 'Translating coursework concepts into tangible solutions and work artifacts.'}
              </p>
              <ul className="space-y-2.5">
                {practicalPoints.map((pt) => (
                  <li key={pt} className="flex items-center gap-2.5 text-sm font-medium text-text-primary">
                    <span className="w-2 h-2 rounded-full bg-sanad-orange shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
