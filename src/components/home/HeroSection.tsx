// src/components/home/HeroSection.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, Compass, Layers, Sparkles, LayoutDashboard } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { SanadLogo } from '@/components/brand/SanadLogo'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

export function HeroSection() {
  const { isAuthenticated, user } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  return (
    <section className="relative overflow-hidden bg-sanad-navy text-white">
      {/* Background: Official Campus Building Photograph with architectural navy scrim */}
      <div className="absolute inset-0">
        <Image
          src="/assets/sanad-campus.jpg"
          alt={
            isAr
              ? 'مبنى المعهد والكلية الرسمي — منصة سند'
              : 'Official College Building — Sanad Platform'
          }
          fill
          priority
          className="object-cover object-center opacity-35 scale-[1.02]"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-gradient-to-l from-sanad-navy via-sanad-navy/90 to-sanad-blue/75" />
        <div className="absolute inset-0 bg-gradient-to-t from-sanad-navy via-transparent to-sanad-navy/50" />
        <div className="absolute inset-0 sanad-geo-grid-dark opacity-60 pointer-events-none" />
      </div>

      {/* Subtle ambient geometric glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -start-24 w-96 h-96 rounded-full bg-sanad-blue/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 end-10 w-80 h-80 rounded-full bg-sanad-orange/15 blur-3xl"
      />

      <div className="section-container relative z-10 pt-10 pb-16 sm:pt-14 sm:pb-20 lg:pt-16 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Primary Content Column */}
          <div className="lg:col-span-7 space-y-6 animate-fade-up">
            {/* Sanad Official Emblem & Tag */}
            <div className="flex flex-wrap items-center gap-3">
              <SanadLogo variant="dark" size="sm" priority />
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 backdrop-blur-md border border-white/15 px-3.5 py-1.5 text-xs font-semibold text-slate-100">
                <Sparkles size={13} className="text-sanad-orange" />
                {isAr
                  ? 'التعلم العملي · المشروعات الواقعية · تبادل المهارات'
                  : 'Practical Learning · Real Projects · Skill Exchange'}
              </span>
            </div>

            {isAuthenticated && user && (
              <p className="text-sm font-bold text-orange-300">
                {isAr
                  ? `أهلاً بعودتك، ${user.fullName || user.name}`
                  : `Welcome back, ${user.fullName || user.name}`}
              </p>
            )}

            {/* Main Modern Kufic Headline */}
            <h1 className="font-kufi text-3xl sm:text-4xl lg:text-5xl xl:text-[3.25rem] font-extrabold text-white leading-[1.38] text-balance">
              {isAr ? (
                <>
                  سند... من المعرفة الأكاديمية إلى{' '}
                  <span className="text-sanad-orange">الخبرة العملية</span>
                </>
              ) : (
                <>
                  Sanad... From Academic Knowledge to{' '}
                  <span className="text-sanad-orange">Practical Experience</span>
                </>
              )}
            </h1>

            {/* Supporting Paragraph */}
            <p className="text-slate-200 text-base sm:text-lg leading-[1.9] max-w-2xl">
              {isAr
                ? 'منصة تربط التعليم الأكاديمي بالتطبيق العملي، وتمنحك فرصة تنفيذ مشروعات واقعية، وتبادل المهارات، والتعاون مع زملائك لبناء مستقبل مهني أقوى.'
                : 'A platform bridging academic study with hands-on practice, empowering you to build real-world projects, exchange skills, and collaborate with peers toward a stronger career.'}
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link href="/practical">
                <Button variant="accent" size="lg" className="rounded-xl shadow-lg shadow-orange-500/20">
                  <Layers size={18} />
                  <span>{isAr ? 'استكشف المشروعات' : 'Explore Projects'}</span>
                  <ArrowLeft size={16} className="ltr:rotate-180" />
                </Button>
              </Link>

              {isAuthenticated ? (
                <Link href="/dashboard">
                  <Button
                    variant="ghost"
                    size="lg"
                    className="rounded-xl bg-white/10 text-white border-white/25 hover:bg-white hover:text-sanad-navy backdrop-blur-md"
                  >
                    <LayoutDashboard size={18} />
                    <span>{isAr ? 'لوحة الطالب' : 'Student Dashboard'}</span>
                  </Button>
                </Link>
              ) : (
                <Link href="/community">
                  <Button
                    variant="ghost"
                    size="lg"
                    className="rounded-xl bg-white/10 text-white border-white/25 hover:bg-white hover:text-sanad-navy backdrop-blur-md"
                  >
                    <Compass size={18} />
                    <span>{isAr ? 'اكتشف مجتمع سند' : 'Discover Sanad Community'}</span>
                  </Button>
                </Link>
              )}
            </div>
          </div>

          {/* Architectural Campus Showcase Frame */}
          <div className="lg:col-span-5">
            <div className="relative rounded-3xl p-2 bg-white/10 backdrop-blur-md border border-white/20 shadow-2xl">
              {/* Geometric Kufic Corner Accent */}
              <div
                aria-hidden="true"
                className="hidden sm:block absolute -top-3 -end-3 w-14 h-14 border-t-2 border-e-2 border-sanad-orange rounded-se-2xl pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="hidden sm:block absolute -bottom-3 -start-3 w-14 h-14 border-b-2 border-s-2 border-white/40 rounded-es-2xl pointer-events-none"
              />

              <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-sanad-navy">
                <Image
                  src="/assets/sanad-campus.jpg"
                  alt={
                    isAr
                      ? 'صورة المبنى الأكاديمي الرسمي لبيئة سند التعليمية'
                      : 'Official Academic Campus Building for Sanad'
                  }
                  fill
                  priority
                  className="object-cover object-center"
                  sizes="(max-width: 1024px) 100vw, 480px"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-sanad-navy/85 via-sanad-navy/20 to-transparent" />

                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold text-orange-300 mb-0.5">
                      {isAr ? 'بيئة تعليمية تطبيقية متكاملة' : 'Integrated Practical Campus'}
                    </p>
                    <p className="font-kufi text-sm sm:text-base font-bold text-white">
                      {isAr
                        ? 'مقررات أكاديمية ومشروعات عملية'
                        : 'Academic Courses & Real Projects'}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-xl bg-white/15 backdrop-blur-md border border-white/20 px-3 py-1.5 text-xs font-bold text-white">
                    {isAr ? 'سند | Sanad' : 'Sanad'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Smooth transition into Soft Background #F4F7FC */}
      <div className="h-6 bg-gradient-to-b from-transparent to-sanad-bg relative z-10" />
    </section>
  )
}
