// src/components/home/CollaborationSection.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import { Users, MessageSquare, UserCheck, Briefcase, ArrowLeft, ArrowRight } from 'lucide-react'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Button } from '@/components/ui/Button'
import { TeamCollaborationVisual } from '@/components/visuals/TeamCollaborationVisual'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

/**
 * Section 6: Student Collaboration across departments (strictly supported platform features).
 */
export function CollaborationSection() {
  const { isAuthenticated } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight

  const capabilities = isAr
    ? [
        {
          icon: Briefcase,
          title: 'مشاريع فردية',
          desc: 'تنفيذ حالات عملية مستقلة مع متابعة واضحة لكل خطوة.',
        },
        {
          icon: Users,
          title: 'مشاريع جماعية',
          desc: 'العمل ضمن فرق منظمة وتكامل الأدوار عبر الأقسام.',
        },
        {
          icon: UserCheck,
          title: 'تعاون عبر التخصصات',
          desc: 'التواصل مع زملاء من أقسام مختلفة للانضمام للفرق.',
        },
        {
          icon: MessageSquare,
          title: 'تواصل وتشارك معرفة',
          desc: 'محادثات ومجتمع طلابي لمناقشة الأفكار والحلول.',
        },
      ]
    : [
        {
          icon: Briefcase,
          title: 'Individual Projects',
          desc: 'Complete focused solo practical tasks at a clear pace.',
        },
        {
          icon: Users,
          title: 'Team Projects',
          desc: 'Form structured groups with shared deliverables.',
        },
        {
          icon: UserCheck,
          title: 'Peer Collaboration',
          desc: 'Connect with peers across multiple departments.',
        },
        {
          icon: MessageSquare,
          title: 'Knowledge Sharing',
          desc: 'Direct chats and student community discussions.',
        },
      ]

  return (
    <section className="py-16 md:py-20 bg-white">
      <div className="section-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 order-2 lg:order-1">
            <div className="rounded-2xl bg-sanad-blue-soft border border-sanad-silver p-6 space-y-5">
              <TeamCollaborationVisual tone="blue" />
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-sanad-silver">
                <div>
                  <p className="text-xs font-bold text-sanad-navy">
                    {isAr ? 'دليل الزملاء والتعاون الطلابي' : 'Student Collaboration Directory'}
                  </p>
                  <p className="text-[11px] text-text-muted mt-0.5">
                    {isAr ? 'ربط مباشر مع زملائك في التخصصات الأخرى' : 'Discover peers across departments'}
                  </p>
                </div>
                <Link href={isAuthenticated ? '/peers' : '/auth/login'}>
                  <Button variant="ghost" size="sm">
                    <span>{isAr ? 'استعرض الزملاء' : 'Browse Peers'}</span>
                    <ArrowIcon size={14} />
                  </Button>
                </Link>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 order-1 lg:order-2 space-y-6">
            <SectionHeader
              align="right"
              className="mx-0 text-start"
              label={isAr ? 'التعاون بين الطلاب' : 'Cross-Department Collaboration'}
              title={
                isAr
                  ? 'عمل جماعي يتجاوز حدود القسم الواحد'
                  : 'Teamwork Beyond a Single Department'
              }
              subtitle={
                isAr
                  ? 'المشروعات الواقعية تجمع مهارات متنوعة؛ لذا تسهل سند العثور على زملاء من تخصصات مكملة والتعاون معهم بوضوح.'
                  : 'Real challenges bring complementary disciplines together—making it straightforward to team up and collaborate across departments.'
              }
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {capabilities.map((item) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.title}
                    className="rounded-xl bg-sanad-bg border border-sanad-silver p-4 flex items-start gap-3"
                  >
                    <div className="w-9 h-9 rounded-lg bg-white border border-sanad-silver flex items-center justify-center text-sanad-navy shrink-0">
                      <Icon size={17} strokeWidth={1.8} />
                    </div>
                    <div>
                      <h3 className="font-kufi text-sm font-bold text-sanad-navy">{item.title}</h3>
                      <p className="text-xs text-text-body mt-1 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
