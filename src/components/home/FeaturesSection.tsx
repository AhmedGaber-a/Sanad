// src/components/home/FeaturesSection.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import {
  Briefcase,
  Users,
  RefreshCw,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

/**
 * Section 3: How Sanad Helps — four quiet minimalist cards using crisp 2D icons.
 */
export function FeaturesSection() {
  const { isAuthenticated } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight

  const CARDS = [
    {
      icon: Briefcase,
      iconClass: 'bg-sanad-blue-soft text-sanad-navy border-sanad-silver',
      title: isAr ? 'المشاريع العملية' : 'Practical Projects',
      description: isAr
        ? 'حالات وتحديات تطبيقية مرتبطة بمقرراتك الدراسية لتنفيذها فردياً أو ضمن فريق.'
        : 'Course-linked applied projects and real cases designed for solo or team execution.',
      href: '/practical',
      action: isAr ? 'استكشاف المشاريع' : 'Explore Projects',
    },
    {
      icon: Users,
      iconClass: 'bg-sanad-beige text-sanad-navy border-[#EAE2D8]',
      title: isAr ? 'التعاون الطلابي' : 'Peer Collaboration',
      description: isAr
        ? 'تعرّف على زملائك عبر التخصصات والأقسام وشكّل فرق عمل متكاملة لإنجاز المشاريع.'
        : 'Connect across majors and departments to form balanced collaborative project teams.',
      href: '/peers',
      action: isAr ? 'شبكة التعاون' : 'Peer Network',
    },
    {
      icon: RefreshCw,
      iconClass: 'bg-sanad-orange-soft text-[#A95724] border-sanad-orange/25',
      title: isAr ? 'تبادل المهارات' : 'Skill Exchange',
      description: isAr
        ? 'شارك المهارات التي تتقنها مع زملائك الطلاب وتعلّم مهارات جديدة بمرونة.'
        : 'Share your strengths with fellow students and gain practical capabilities together.',
      href: '/learning',
      action: isAr ? 'تبادل المهارات' : 'Skill Exchange',
    },
    {
      icon: ShieldCheck,
      iconClass: 'bg-[#EDF5F1] text-[#3F6C57] border-sanad-success/25',
      title: isAr ? 'تقييم أكاديمي ومهني منفصل' : 'Separate Evaluations',
      description: isAr
        ? 'تقييم أكاديمي مستقل من أستاذ المقرر وتقييم مهني منفصل من الشركة دون دمج الدرجات.'
        : 'Independent instructor academic evaluation alongside separate company quality review.',
      href: '/evaluations',
      action: isAr ? 'عرض التقييمات' : 'View Evaluations',
    },
  ]

  return (
    <section className="py-16 md:py-20 bg-sanad-bg">
      <div className="section-container">
        <SectionHeader
          label={isAr ? 'كيف تساعدك سند؟' : 'How Sanad Helps'}
          title={
            isAr
              ? 'أربعة مسارات مترابطة للتجربة العملية'
              : 'Four Connected Pillars of Practical Growth'
          }
          subtitle={
            isAr
              ? 'بنية منظمة وواضحة تضع احتياجات الطالب والعمل التطبيقي في المقام الأول.'
              : 'A calm, well-structured ecosystem organized around hands-on learning and collaboration.'
          }
        />

        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {CARDS.map((card) => {
            const Icon = card.icon
            const targetHref = isAuthenticated ? card.href : '/auth/login'

            return (
              <Link
                key={card.title}
                href={targetHref}
                className="group bg-white rounded-2xl border border-sanad-silver p-6 shadow-sanad hover:border-sanad-blue/40 hover:shadow-sanad-lg transition-all duration-200 flex flex-col justify-between"
              >
                <div>
                  <div
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center mb-5 ${card.iconClass}`}
                  >
                    <Icon size={20} strokeWidth={1.8} />
                  </div>
                  <h3 className="font-kufi text-base font-bold text-sanad-navy mb-2">
                    {card.title}
                  </h3>
                  <p className="text-sm text-text-body leading-relaxed">{card.description}</p>
                </div>

                <div className="mt-5 pt-4 border-t border-sanad-silver flex items-center justify-between text-xs font-semibold text-sanad-navy group-hover:text-sanad-orange-dark transition-colors">
                  <span>{card.action}</span>
                  <ArrowIcon size={15} />
                </div>
              </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}
