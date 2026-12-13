// src/components/home/PracticalProjectsSection.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import { Users, User, ArrowLeft, ArrowRight, BookOpen } from 'lucide-react'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

/**
 * Section 4: Explains how practical cases connect to academic courses
 * (without dumping live student assignments onto the public landing page).
 */
export function PracticalProjectsSection() {
  const { isAuthenticated } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight

  const workflowFormats = isAr
    ? [
        {
          icon: User,
          badge: 'تنفيذ فردي (SOLO)',
          badgeVariant: 'blue' as const,
          topBorder: 'border-t-[#3B5BDB]',
          iconBg: 'bg-[#EEF2FF] text-[#3B5BDB] border-[#C7D2FE]',
          title: 'مسار الحالات الفردية',
          courseNote: 'مرتبطة بالمقررات المسجلة أو المتاحة للجميع',
          description:
            'يعمل الطالب بمفرده على متطلبات الحالة العملية ويرفع مخرجاته ليتلقى المراجعة والتقييم المستقل.',
          href: '/practical',
        },
        {
          icon: Users,
          badge: 'تنفيذ جماعي (TEAM)',
          badgeVariant: 'orange' as const,
          topBorder: 'border-t-[#E8894D]',
          iconBg: 'bg-[#F5E5DA] text-[#C25E22] border-[#E8894D]/40',
          title: 'مسار المشاريع الجماعية',
          courseNote: 'فرق طلابية وتوزيع أدوار متكامل',
          description:
            'يتعاون فريق من الطلاب على حل تحدٍ عملي مشترك، مع مساحة فريق وتوثيق لمساهمات الأعضاء.',
          href: '/practical',
        },
        {
          icon: BookOpen,
          badge: 'ربط أكاديمي برقم المعرف',
          badgeVariant: 'green' as const,
          topBorder: 'border-t-[#0F766E]',
          iconBg: 'bg-[#E6F4F1] text-[#0F766E] border-[#BFE3DC]',
          title: 'تكامل مباشر مع المقرر الدراسي',
          courseNote: 'وصول منضبط حسب تسجيل الطالب',
          description:
            'تُعرض الحالات المرتبطة بالمادة للطلاب المسجلين فيها فقط لضمان مواءمة التطبيق مع المنهج.',
          href: '/practical',
        },
      ]
    : [
        {
          icon: User,
          badge: 'SOLO Execution',
          badgeVariant: 'blue' as const,
          topBorder: 'border-t-[#3B5BDB]',
          iconBg: 'bg-[#EEF2FF] text-[#3B5BDB] border-[#C7D2FE]',
          title: 'Individual Practical Cases',
          courseNote: 'Linked to enrolled courses or open to all',
          description:
            'Work independently on structured case requirements, submit deliverables, and receive separate evaluations.',
          href: '/practical',
        },
        {
          icon: Users,
          badge: 'TEAM Execution',
          badgeVariant: 'orange' as const,
          topBorder: 'border-t-[#E8894D]',
          iconBg: 'bg-[#F5E5DA] text-[#C25E22] border-[#E8894D]/40',
          title: 'Team-Based Challenges',
          courseNote: 'Cross-department student squads',
          description:
            'Collaborate in organized teams with shared workspaces, role clarity, and documented contributions.',
          href: '/practical',
        },
        {
          icon: BookOpen,
          badge: 'Course-Code Linked',
          badgeVariant: 'green' as const,
          topBorder: 'border-t-[#0F766E]',
          iconBg: 'bg-[#E6F4F1] text-[#0F766E] border-[#BFE3DC]',
          title: 'Direct Course Alignment',
          courseNote: 'Scoped by student enrollment',
          description:
            'Course-linked cases appear exclusively to enrolled students, keeping practical work aligned with coursework.',
          href: '/practical',
        },
      ]

  return (
    <section className="py-16 md:py-20 bg-[#EFF7F5]/65 border-y border-[#D4EAE4]">
      <div className="section-container space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <SectionHeader
            align="right"
            className="mx-0 text-start"
            label={isAr ? 'المشاريع العملية' : 'Practical Projects'}
            title={
              isAr
                ? 'تحديات واقعية مرتبطة بمقرراتك الأكاديمية'
                : 'Real-World Challenges Linked to Your Courses'
            }
            subtitle={
              isAr
                ? 'تُطرح الحالات العملية الفردية والجماعية وترتبط بالمقررات برقم المعرف ليطبّق الطالب ما يدرسه بصورة منظمة.'
                : 'Practical cases are structured for solo or team execution and linked directly to academic courses.'
            }
          />
          <Link href={isAuthenticated ? '/practical' : '/auth/login'} className="shrink-0">
            <Button variant="accent" size="md">
              <span>{isAr ? 'استكشف المشاريع العملية' : 'Explore Practical Projects'}</span>
              <ArrowIcon size={16} />
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {workflowFormats.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.title}
                href={isAuthenticated ? item.href : '/auth/login'}
                className={`group bg-white rounded-2xl border border-sanad-silver border-t-4 ${item.topBorder} p-6 shadow-sanad hover:shadow-sanad-lg transition-all duration-200 flex flex-col justify-between min-w-0`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
                    <Badge variant={item.badgeVariant}>{item.badge}</Badge>
                    <span className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${item.iconBg}`}>
                      <Icon size={18} />
                    </span>
                  </div>
                  <h3 className="font-kufi text-base font-bold text-sanad-navy">
                    {item.title}
                  </h3>
                  <p className="text-xs font-semibold text-[#0F766E] mt-1">{item.courseNote}</p>
                  <p className="text-sm text-text-body leading-[1.85] mt-2.5">{item.description}</p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-sanad-navy group-hover:text-sanad-orange-dark transition-colors">
                  <span>{isAr ? 'عرض مسار التنفيذ' : 'View Track'}</span>
                  <ArrowIcon size={14} />
                </span>
              </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}
