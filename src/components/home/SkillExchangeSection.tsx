// src/components/home/SkillExchangeSection.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, CheckCircle2, RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { SkillExchangeVisual } from '@/components/visuals/SkillExchangeVisual'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

/**
 * Section 5: Student-to-Student Skill Exchange showcase.
 */
export function SkillExchangeSection() {
  const { isAuthenticated } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight

  const points = isAr
    ? [
        'تحديد المهارات التي تتقنها وتستطيع مساعدة زملائك فيها',
        'طلب تعلّم مهارات عملية جديدة من طلاب متمكّنين فيها',
        'تنظيم جلسات تبادل معرفي متكافئة بين الطلاب وفق التفرغ',
      ]
    : [
        'Offer practical skills you master to support fellow students',
        'Request peer guidance in skills you want to build next',
        'Coordinate mutual learning sessions matched to your availability',
      ]

  return (
    <section className="py-16 md:py-20 bg-sanad-beige border-b border-[#EAE2D8]">
      <div className="section-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <Badge variant="orange">
              <RefreshCw size={13} />
              <span>{isAr ? 'تبادل المهارات بين الطلاب' : 'Student-to-Student Skill Exchange'}</span>
            </Badge>

            <h2 className="font-kufi text-[1.5rem] leading-[1.62] sm:text-[1.85rem] sm:leading-[1.58] font-bold text-sanad-navy">
              {isAr
                ? 'كل طالب لديه مهارة يمكن أن تفيد غيره.'
                : 'Every Student Has a Skill Someone Else Can Learn From.'}
            </h2>

            <p className="text-sm sm:text-base text-text-body leading-[1.9] max-w-2xl">
              {isAr
                ? 'تتيح مساحة تبادل المهارات للطلاب دعم بعضهم البعض في اكتساب المهارات التقنية والعملية عبر التعاون المباشر بين الأقران، مما يعزّز الفهم المشترك وروح المبادرة.'
                : 'Skill Exchange empowers students to support one another directly—teaching what they know best and gaining hands-on experience through structured peer sessions.'}
            </p>

            <ul className="space-y-2.5 pt-1">
              {points.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm font-medium text-text-primary">
                  <CheckCircle2 size={17} className="text-sanad-orange shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="pt-2">
              <Link href={isAuthenticated ? '/learning' : '/auth/login'}>
                <Button variant="primary" size="md">
                  <span>{isAr ? 'استكشف تبادل المهارات' : 'Open Skill Exchange'}</span>
                  <ArrowIcon size={16} />
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white rounded-2xl border border-[#EAE2D8] p-6 shadow-sanad space-y-4">
              <SkillExchangeVisual tone="beige" />
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-xl bg-sanad-bg border border-sanad-silver px-3 py-2.5">
                  <p className="text-[11px] font-semibold text-text-muted">
                    {isAr ? 'ما تقدمه' : 'What You Share'}
                  </p>
                  <p className="text-xs font-bold text-sanad-navy mt-0.5">
                    {isAr ? 'خبرتك ومهارتك الحالية' : 'Your Active Strength'}
                  </p>
                </div>
                <div className="rounded-xl bg-sanad-orange-soft/60 border border-sanad-orange/25 px-3 py-2.5">
                  <p className="text-[11px] font-semibold text-[#A95724]">
                    {isAr ? 'ما تكتسبه' : 'What You Gain'}
                  </p>
                  <p className="text-xs font-bold text-sanad-navy mt-0.5">
                    {isAr ? 'مهارة عملية من زميلك' : 'Hands-On Peer Guidance'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
