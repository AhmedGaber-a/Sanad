// src/components/home/FeaturesSection.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import { Briefcase, ArrowLeftRight, Users, Award, ArrowLeft } from 'lucide-react'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

export function FeaturesSection() {
  const { isAuthenticated } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  const CARDS = [
    {
      num: '01',
      title: isAr ? 'المشروعات العملية' : 'Practical Projects',
      description: isAr
        ? 'طبّق ما تتعلمه من خلال مشروعات وحالات عملية مرتبطة بمقرراتك الدراسية.'
        : 'Apply what you learn through practical projects and real cases linked to your academic courses.',
      icon: Briefcase,
      href: '/practical',
      accent: 'bg-sanad-blue-soft text-sanad-blue border-sanad-blue/15',
      barColor: 'bg-sanad-blue',
    },
    {
      num: '02',
      title: isAr ? 'تبادل المهارات' : 'Skill Exchange',
      description: isAr
        ? 'شارك مهاراتك مع الآخرين، وتعلّم مهارات جديدة من زملائك.'
        : 'Share your skills with others, and learn new skills directly from fellow students.',
      icon: ArrowLeftRight,
      href: '/learning',
      accent: 'bg-orange-50 text-sanad-orange border-sanad-orange/20',
      barColor: 'bg-sanad-orange',
    },
    {
      num: '03',
      title: isAr ? 'التعاون بين الطلاب' : 'Student Collaboration',
      description: isAr
        ? 'تعاون مع زملائك من جميع الأقسام والتخصصات لتبادل المعرفة وإنجاز المشروعات.'
        : 'Collaborate with fellow students across all departments and majors to share knowledge and complete projects.',
      icon: Users,
      href: '/peers',
      accent: 'bg-sanad-blue-soft text-sanad-navy border-sanad-navy/15',
      barColor: 'bg-sanad-navy',
    },
    {
      num: '04',
      title: isAr ? 'التقييم الأكاديمي والمهني' : 'Academic & Professional Evaluation',
      description: isAr
        ? 'احصل على تقييم أكاديمي من عضو هيئة التدريس وتقييم مهني مستقل من الجهة المختصة.'
        : 'Receive an academic evaluation from your course instructor and an independent professional evaluation from the authorized review body.',
      icon: Award,
      href: '/evaluations',
      accent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      barColor: 'bg-emerald-600',
    },
  ]

  return (
    <section className="py-16 md:py-24 bg-sanad-bg">
      <div className="section-container">
        <SectionHeader
          label={isAr ? 'مرتكزات المنصة' : 'Core Pillars'}
          title={isAr ? 'تعلم تطبيقي متكامل في أربعة مسارات' : 'Four Pillars of Practical Learning'}
          subtitle={
            isAr
              ? 'صُممت سند لتمنح الطالب تجربة عملية حقيقية تجمع بين المقرر الأكاديمي والتطبيق الجماعي والتقييم المستقل.'
              : 'Sanad brings together academic coursework, collaborative execution, peer skill exchange, and independent evaluation.'
          }
        />

        <div className="mt-12 md:mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {CARDS.map((card) => {
            const Icon = card.icon
            const targetHref = isAuthenticated ? card.href : '/auth/login'
            return (
              <Link
                key={card.num}
                href={targetHref}
                className="group relative bg-white rounded-3xl p-6 sm:p-7 border border-sanad-silver/80 shadow-sanad hover:shadow-sanad-lg hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden"
              >
                {/* Top indicator bar */}
                <div className={`absolute top-0 inset-x-0 h-1 ${card.barColor} opacity-80 group-hover:opacity-100 transition-opacity`} />

                <div>
                  <div className="flex items-center justify-between mb-5">
                    <span
                      className={`w-12 h-12 rounded-2xl border flex items-center justify-center transition-transform duration-300 group-hover:scale-105 ${card.accent}`}
                    >
                      <Icon size={22} aria-hidden="true" />
                    </span>
                    <span className="font-kufi text-xl font-extrabold text-sanad-silver group-hover:text-sanad-blue/40 transition-colors tabular-nums">
                      {card.num}
                    </span>
                  </div>

                  <h3 className="font-kufi text-lg font-bold text-sanad-navy mb-2.5 group-hover:text-sanad-blue transition-colors">
                    {card.title}
                  </h3>
                  <p className="text-sm text-text-body leading-[1.8]">{card.description}</p>
                </div>

                <div className="mt-6 pt-4 border-t border-sanad-silver/60 flex items-center justify-between text-xs font-bold text-sanad-blue group-hover:text-sanad-orange transition-colors">
                  <span>{isAr ? 'استكشف المسار' : 'Explore'}</span>
                  <ArrowLeft
                    size={15}
                    className="ltr:rotate-180 group-hover:-translate-x-1 ltr:group-hover:translate-x-1 transition-transform"
                  />
                </div>
              </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}
