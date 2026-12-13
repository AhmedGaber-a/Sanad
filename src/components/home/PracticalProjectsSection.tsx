// src/components/home/PracticalProjectsSection.tsx
'use client'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { Briefcase, Users, User, ArrowLeft, ArrowRight, BookOpen } from 'lucide-react'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

interface LiveProjectPreview {
  id: string
  slug?: string
  title: string
  description: string
  type: string
  domain?: string
  courseCode?: string | null
  courseName?: string | null
  offeringName?: string | null
}

/**
 * Section 4: Explains how practical cases connect to academic courses.
 * Displays real user-authorized projects when authenticated, or clean structural track cards
 * (strictly avoiding fabricated project records or stats).
 */
export function PracticalProjectsSection() {
  const { isAuthenticated, user } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight

  const [projects, setProjects] = useState<LiveProjectPreview[]>([])

  useEffect(() => {
    if (!isAuthenticated || !user || user.userRole === 'INSTRUCTOR') {
      setProjects([])
      return
    }
    let cancelled = false
    fetch('/api/projects', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.projects)) {
          setProjects(data.projects.slice(0, 3))
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, user])

  const workflowFormats = isAr
    ? [
        {
          icon: User,
          badge: 'تنفيذ فردي (SOLO)',
          badgeVariant: 'blue' as const,
          title: 'مسار الحالات الفردية',
          courseNote: 'مرتبطة بالمقررات المسجلة أو المتاحة للجميع',
          description:
            'يعمل الطالب بمفرده على متطلبات الحالة العملية ويرفع مخرجاته ليتلقى المراجعة والتقييم المستقل.',
          href: '/practical/solo',
        },
        {
          icon: Users,
          badge: 'تنفيذ جماعي (TEAM)',
          badgeVariant: 'orange' as const,
          title: 'مسار المشاريع الجماعية',
          courseNote: 'فرق طلابية وتوزيع أدوار متكامل',
          description:
            'يتعاون فريق من الطلاب على حل تحدٍ عملي مشترك، مع مساحة فريق وتوثيق لمساهمات الأعضاء.',
          href: '/practical/team',
        },
        {
          icon: BookOpen,
          badge: 'ربط أكاديمي',
          badgeVariant: 'beige' as const,
          title: 'تكامل مباشر مع المقرر الدراسي',
          courseNote: 'وصول منضبط حسب تسجيل الطالب',
          description:
            'تُعرض الحالات المرتبطة بالشعبة للطلاب المسجلين فيها فقط لضمان مواءمة التطبيق مع المنهج.',
          href: '/practical',
        },
      ]
    : [
        {
          icon: User,
          badge: 'Individual (SOLO)',
          badgeVariant: 'blue' as const,
          title: 'Individual Practical Track',
          courseNote: 'Linked to enrolled offerings or public',
          description:
            'Work independently on structured practical cases, upload deliverables, and receive dedicated reviews.',
          href: '/practical/solo',
        },
        {
          icon: Users,
          badge: 'Collaborative (TEAM)',
          badgeVariant: 'orange' as const,
          title: 'Team Project Execution',
          courseNote: 'Cross-disciplinary teamwork',
          description:
            'Collaborate with fellow students inside team workspaces with milestone tracking and shared submissions.',
          href: '/practical/team',
        },
        {
          icon: BookOpen,
          badge: 'Course-Aligned',
          badgeVariant: 'beige' as const,
          title: 'Direct Course Integration',
          courseNote: 'Scoped by enrollment access',
          description:
            'Course-linked cases stay scoped to authorized students enrolled in the matching offering.',
          href: '/practical',
        },
      ]

  return (
    <section className="py-16 md:py-20 bg-white border-y border-sanad-silver">
      <div className="section-container">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <SectionHeader
            align="right"
            className="mx-0 text-start"
            label={isAr ? 'المشاريع والحالات العملية' : 'Practical Projects'}
            title={
              isAr
                ? 'حالات واقعية مرتبطة بمقرراتك الأكاديمية'
                : 'Real Business Cases Connected to Your Courses'
            }
            subtitle={
              isAr
                ? 'تُطرح الحالات العملية الفردية والجماعية وتُربط بالمقررات والشعب الدراسية ليطبّق الطالب ما يدرسه بصورة منظمة.'
                : 'Structured solo and team challenges aligned with academic courses so theory turns directly into applied output.'
            }
          />
          <Link href="/practical" className="shrink-0">
            <Button variant="ghost" size="md">
              <Briefcase size={16} />
              <span>{isAr ? 'استعرض المشاريع العملية' : 'Browse Practical Cases'}</span>
              <ArrowIcon size={15} />
            </Button>
          </Link>
        </div>

        {/* Live Student Projects when signed in, OR clean system workflow cards for visitors */}
        {projects.length > 0 ? (
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
            {projects.map((p) => {
              const isTeam = p.type.toUpperCase() === 'TEAM'
              return (
                <Link
                  key={p.id}
                  href={`/practical/${p.slug || p.id}`}
                  className="group bg-sanad-bg rounded-2xl border border-sanad-silver p-6 hover:bg-white hover:border-sanad-blue/40 hover:shadow-sanad transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <Badge variant={isTeam ? 'orange' : 'blue'}>
                        {isTeam ? (isAr ? 'جماعي' : 'Team') : isAr ? 'فردي' : 'Solo'}
                      </Badge>
                      {p.domain && (
                        <span className="text-[11px] font-medium text-text-muted truncate">
                          {p.domain}
                        </span>
                      )}
                    </div>
                    <h3 className="font-kufi text-base font-bold text-sanad-navy mb-2 group-hover:text-sanad-blue transition-colors">
                      {p.title}
                    </h3>
                    {(p.courseCode || p.courseName || p.offeringName) && (
                      <div className="flex flex-wrap items-center gap-1.5 mb-2">
                        {p.courseCode && (
                          <Badge variant="navy" size="sm">
                            <span dir="ltr" className="font-mono tracking-wide">{p.courseCode}</span>
                          </Badge>
                        )}
                        {(p.courseName || p.offeringName) && (
                          <span className="text-xs font-semibold text-sanad-blue">
                            {p.courseName || p.offeringName}
                          </span>
                        )}
                      </div>
                    )}
                    <p className="text-sm text-text-body line-clamp-3 leading-relaxed">
                      {p.description}
                    </p>
                  </div>
                  <div className="mt-5 pt-3 border-t border-sanad-silver flex items-center justify-between text-xs font-semibold text-sanad-navy">
                    <span>{isAr ? 'فتح تفاصيل المشروع' : 'Open Case Details'}</span>
                    <ArrowIcon size={15} />
                  </div>
                </Link>
              )
            })}
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
            {workflowFormats.map((card) => {
              const Icon = card.icon
              return (
                <Link
                  key={card.title}
                  href={isAuthenticated ? card.href : '/auth/login'}
                  className="group bg-sanad-bg rounded-2xl border border-sanad-silver p-6 hover:bg-white hover:border-sanad-blue/40 hover:shadow-sanad transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div className="w-10 h-10 rounded-xl bg-white border border-sanad-silver flex items-center justify-center text-sanad-navy">
                        <Icon size={19} strokeWidth={1.8} />
                      </div>
                      <Badge variant={card.badgeVariant}>{card.badge}</Badge>
                    </div>
                    <h3 className="font-kufi text-base font-bold text-sanad-navy mb-1.5">
                      {card.title}
                    </h3>
                    <p className="text-xs font-semibold text-text-muted mb-3">{card.courseNote}</p>
                    <p className="text-sm text-text-body leading-relaxed">{card.description}</p>
                  </div>

                  <div className="mt-5 pt-3 border-t border-sanad-silver flex items-center justify-between text-xs font-semibold text-sanad-navy group-hover:text-sanad-orange-dark transition-colors">
                    <span>{isAr ? 'الانتقال إلى المسار' : 'Open Track'}</span>
                    <ArrowIcon size={15} />
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
