// src/components/home/HeroSection.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  LayoutDashboard,
  Users,
  Building2,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

/**
 * Calm editorial two-column hero with clean typography, soft tones,
 * and tasteful institutional photography of Future Academy (zero 3D).
 */
export function HeroSection() {
  const { isAuthenticated, user } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight

  return (
    <section className="relative bg-gradient-to-b from-[#EEF3F8] via-[#F7F8FA] to-white border-b border-sanad-silver overflow-hidden">
      {/* Subtle minimalist editorial background tint */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 end-0 w-full lg:w-[46%] bg-[#E6F4F1]/55"
      />

      <div className="section-container relative z-10 py-12 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Editorial Text Column */}
          <div className="lg:col-span-6 space-y-6 animate-fade-up min-w-0">
            <div className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-2xl sm:rounded-full bg-white border border-sanad-silver px-3.5 py-1.5 text-xs font-semibold text-sanad-navy shadow-sanad">
              <Building2 size={14} className="text-sanad-orange shrink-0" />
              <span className="break-words">
                {isAr
                  ? 'معهد المستقبل العالي للدراسات التكنولوجيا المتخصصة'
                  : 'Future Higher Institute for Specialized Tech Studies'}
              </span>
            </div>

            {isAuthenticated && user && (
              <div>
                <p className="inline-flex items-center gap-2 rounded-xl bg-sanad-orange-soft border border-sanad-orange/30 px-3.5 py-1.5 text-xs font-semibold text-[#9B4C1D]">
                  {isAr
                    ? `أهلاً بعودتك، ${user.fullName || user.name}`
                    : `Welcome back, ${user.fullName || user.name}`}
                </p>
              </div>
            )}

            <h1 className="font-kufi text-[1.95rem] leading-[1.7] sm:text-[2.25rem] sm:leading-[1.68] lg:text-[2.5rem] lg:leading-[1.65] font-bold text-sanad-navy">
              {isAr ? (
                <>
                  من المعرفة إلى{' '}
                  <span className="text-sanad-orange bg-[#F5E5DA]/70 px-2 py-0.5 rounded-xl">التطبيق،</span>{' '}
                  ومن الدراسة إلى{' '}
                  <span className="text-[#0F766E] underline decoration-[#0F766E]/40 decoration-4 underline-offset-8">المستقبل.</span>
                </>
              ) : (
                <>
                  From Knowledge to{' '}
                  <span className="text-sanad-orange">Practice,</span>{' '}
                  and From Study to the Future.
                </>
              )}
            </h1>

            <p className="text-text-body text-base sm:text-lg leading-[1.9] max-w-xl">
              {isAr
                ? 'سند تربط ما يتعلمه الطلاب داخل الجامعة بتجارب عملية حقيقية، وتمنحهم مساحة للتطبيق والتعاون وبناء المهارات.'
                : 'Sanad connects what students learn at university with authentic practical experiences, providing dedicated room to apply, collaborate, and build career-ready skills.'}
            </p>

            {/* Primary & Secondary CTAs connected to existing routes */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/practical">
                <Button variant="accent" size="lg">
                  <span>{isAr ? 'استكشف المشاريع العملية' : 'Explore Practical Projects'}</span>
                  <ArrowIcon size={17} />
                </Button>
              </Link>

              {isAuthenticated ? (
                <Link href="/dashboard">
                  <Button variant="ghost" size="lg">
                    <LayoutDashboard size={17} className="text-sanad-navy" />
                    <span>{isAr ? 'لوحة الطالب' : 'Student Dashboard'}</span>
                  </Button>
                </Link>
              ) : (
                <>
                  <Link href="/onboarding/register">
                    <Button variant="ghost" size="lg">
                      <Users size={17} className="text-sanad-navy" />
                      <span>{isAr ? 'انضم إلى سند' : 'Join Sanad'}</span>
                    </Button>
                  </Link>
                  <Link
                    href="/auth/login"
                    className="text-sm font-semibold text-sanad-navy hover:text-sanad-blue px-2.5 py-2 transition-colors"
                  >
                    {isAr ? 'تسجيل الدخول' : 'Sign In'}
                  </Link>
                </>
              )}
            </div>

            {/* Quiet structural clarity strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-sanad-silver">
              {[
                {
                  icon: BookOpen,
                  label: isAr ? 'مربوطة بالمقررات الدراسية' : 'Course-Aligned Cases',
                },
                {
                  icon: Briefcase,
                  label: isAr ? 'تطبيق فردي وجماعي' : 'Solo & Team Execution',
                },
                {
                  icon: Users,
                  label: isAr ? 'تبادل مهارات بين الطلاب' : 'Peer Skill Exchange',
                },
              ].map((item) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.label}
                    className="flex items-center gap-2.5 text-xs font-semibold text-text-body"
                  >
                    <span className="w-7 h-7 rounded-lg bg-white border border-sanad-silver flex items-center justify-center text-sanad-navy shrink-0">
                      <Icon size={14} />
                    </span>
                    <span>{item.label}</span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Editorial Institutional Photography Composition (No 3D) */}
          <div className="lg:col-span-6">
            <div className="relative rounded-2xl bg-white border border-sanad-silver p-3 shadow-sanad-lg">
              <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-sanad-blue-soft">
                <Image
                  src="/assets/sanad-campus.jpg"
                  alt={
                    isAr
                      ? 'مبنى معهد المستقبل العالي للدراسات التكنولوجيا المتخصصة'
                      : 'Future Higher Institute Campus'
                  }
                  fill
                  priority
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  className="object-cover object-center"
                />
                {/* Soft editorial overlay along bottom edge only */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#23364D]/65 via-[#23364D]/20 to-transparent" />
                <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2 text-white">
                  <span className="text-xs font-semibold bg-[#23364D]/80 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-white/15">
                    {isAr
                      ? 'جسر بين الدراسة الأكاديمية والواقع العملي'
                      : 'Bridging Study & Real-World Practice'}
                  </span>
                </div>
              </div>

              {/* Clean bottom 2D editorial summary row inside photo frame */}
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-sanad-blue-soft/80 border border-sanad-silver px-3.5 py-2.5">
                  <p className="text-[11px] font-semibold text-text-muted">
                    {isAr ? 'التعلم الأكاديمي' : 'Academic Study'}
                  </p>
                  <p className="text-xs font-bold text-sanad-navy mt-0.5">
                    {isAr ? 'مقررات ومعارف تأسيسية' : 'Enrolled Courses & Theory'}
                  </p>
                </div>
                <div className="rounded-xl bg-sanad-beige border border-[#EAE2D8] px-3.5 py-2.5">
                  <p className="text-[11px] font-semibold text-[#A95724]">
                    {isAr ? 'التجربة التطبيقية' : 'Practical Experience'}
                  </p>
                  <p className="text-xs font-bold text-sanad-navy mt-0.5">
                    {isAr ? 'حالات عملية ومهارات مشتركة' : 'Business Cases & Peer Skills'}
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
