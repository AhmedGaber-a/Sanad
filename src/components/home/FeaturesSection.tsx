// src/components/home/FeaturesSection.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import { Briefcase, ArrowLeftRight, Users, Award, ArrowLeft, CheckCircle2 } from 'lucide-react'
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
      span: 'lg:col-span-7',
      featured: true,
      title: isAr ? 'العملي والمشاريع الواقعية' : 'Practical Projects & Cases',
      tag: isAr ? 'فردي وجماعي' : 'Solo & Team',
      description: isAr
        ? 'طبّق ما تتعلمه من خلال مشروعات وحالات عملية مرتبطة بمقرراتك الدراسية، مع مساحات تسليم منظمة ومراجعة دقيقة.'
        : 'Apply what you learn through practical projects and real cases linked to your academic courses with structured review workflows.',
      bullets: isAr
        ? ['ربط مباشر بالمقررات والشعب', 'مساعد ذكي لتخطيط مراحل العمل']
        : ['Linked to enrolled offerings', 'Smart milestone breakdown'],
      icon: Briefcase,
      href: '/practical',
      accent: 'bg-sanad-blue-soft text-sanad-blue border-sanad-blue/15',
      barColor: 'bg-sanad-blue',
    },
    {
      num: '02',
      span: 'lg:col-span-5',
      featured: false,
      title: isAr ? 'تبادل المهارات' : 'Skill Exchange',
      tag: isAr ? 'تعلّم وتعليم' : 'Peer-to-Peer',
      description: isAr
        ? 'شارك مهاراتك التقنية والعملية مع زملائك، وتعلّم مهارات جديدة من طلاب التخصصات الأخرى.'
        : 'Share your skills with others, and learn new practical capabilities directly from fellow students.',
      bullets: isAr
        ? ['جلسات تعليم ثنائية مباشرة', 'توثيق المهارات المكتسبة']
        : ['Direct peer sessions', 'Verified skill tracking'],
      icon: ArrowLeftRight,
      href: '/learning',
      accent: 'bg-orange-50 text-sanad-orange border-sanad-orange/20',
      barColor: 'bg-sanad-orange',
    },
    {
      num: '03',
      span: 'lg:col-span-5',
      featured: false,
      title: isAr ? 'التعاون بين الطلاب' : 'Student Collaboration',
      tag: isAr ? 'عبر الأقسام' : 'Cross-Dept',
      description: isAr
        ? 'تعاون مع زملائك من جميع الأقسام والتخصصات في غرف نقاش ومشروعات مشتركة لإنجاز الحلول المتكاملة.'
        : 'Collaborate with fellow students across all departments and majors to share knowledge and complete projects.',
      bullets: isAr
        ? ['تكامل البرمجة والإدارة والنظم', 'تواصل فوري داخل الفريق']
        : ['Engineering & Business synergy', 'In-team collaboration space'],
      icon: Users,
      href: '/peers',
      accent: 'bg-sanad-blue-soft text-sanad-navy border-sanad-navy/15',
      barColor: 'bg-sanad-navy',
    },
    {
      num: '04',
      span: 'lg:col-span-7',
      featured: true,
      title: isAr ? 'التقييم الأكاديمي والمهني المنفصل' : 'Independent Academic & Professional Evaluation',
      tag: isAr ? 'مساران مستقلان' : 'Dual Track',
      description: isAr
        ? 'احصل على تقييم أكاديمي من أستاذ المقرر لتطبيقك العلمي، وتقييم مهني مستقل من الشركات الشريكة بنسبة مئوية وملاحظات مكتوبة دون أي دمج.'
        : 'Receive an academic evaluation from your course instructor and an independent professional review from partner companies without merging grades.',
      bullets: isAr
        ? ['الملاحظات المهنية تسبق النسبة المئوية', 'حفظ كامل لاستقلالية الدرجات الأكاديمية']
        : ['Written notes before percentage score', 'Strict separation from GPA'],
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

        <div className="mt-12 md:mt-14 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {CARDS.map((card) => {
            const Icon = card.icon
            const targetHref = isAuthenticated ? card.href : '/auth/login'
            return (
              <Link
                key={card.num}
                href={targetHref}
                className={`${card.span} group relative bg-white rounded-3xl p-6 sm:p-8 border border-sanad-silver/80 shadow-sanad hover:shadow-sanad-lg hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden`}
              >
                <div
                  className={`absolute top-0 inset-x-0 h-1.5 ${card.barColor} opacity-85 group-hover:opacity-100 transition-opacity`}
                />

                <div>
                  <div className="flex items-center justify-between gap-3 mb-5">
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-12 h-12 rounded-2xl border flex items-center justify-center transition-transform duration-300 group-hover:scale-105 ${card.accent}`}
                      >
                        <Icon size={22} aria-hidden="true" />
                      </span>
                      <span className="rounded-full bg-sanad-bg border border-sanad-silver/70 px-3 py-1 text-[11px] font-bold text-text-body">
                        {card.tag}
                      </span>
                    </div>
                    <span className="font-kufi text-2xl font-extrabold text-sanad-silver group-hover:text-sanad-blue/40 transition-colors tabular-nums">
                      {card.num}
                    </span>
                  </div>

                  <h3 className="font-kufi text-lg sm:text-xl font-bold text-sanad-navy mb-2.5 group-hover:text-sanad-blue transition-colors">
                    {card.title}
                  </h3>

                  <p className="text-sm text-text-body leading-[1.85] mb-5">
                    {card.description}
                  </p>

                  <ul className="space-y-2 mb-6">
                    {card.bullets.map((bullet) => (
                      <li
                        key={bullet}
                        className="flex items-center gap-2 text-xs font-medium text-text-body"
                      >
                        <CheckCircle2 size={14} className="text-sanad-blue shrink-0" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-sanad-silver/60 flex items-center justify-between text-xs font-bold text-sanad-blue">
                  <span>
                    {isAuthenticated
                      ? isAr
                        ? 'افتح القسم'
                        : 'Open Section'
                      : isAr
                        ? 'سجّل الدخول للاستكشاف'
                        : 'Sign in to explore'}
                  </span>
                  <ArrowLeft
                    size={15}
                    className="ltr:rotate-180 transition-transform duration-300 group-hover:-translate-x-1 ltr:group-hover:translate-x-1"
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
