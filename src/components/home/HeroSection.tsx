// src/components/home/HeroSection.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import dynamic from 'next/dynamic'
import {
  ArrowLeft,
  Compass,
  Layers,
  Sparkles,
  LayoutDashboard,
  ShieldCheck,
  Users,
  Briefcase,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { SanadLogo } from '@/components/brand/SanadLogo'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

const SanadEcosystem3D = dynamic(() => import('./SanadEcosystem3D'), {
  ssr: false,
  loading: () => (
    <div className="rounded-3xl p-2.5 bg-white/10 border border-white/20 shadow-2xl">
      <div className="h-[430px] rounded-2xl bg-[#0B162C]/80 flex flex-col items-center justify-center gap-3 text-slate-300">
        <div className="w-14 h-14 rounded-2xl bg-white/10 animate-pulse" />
        <span className="text-xs font-medium">جاري تهيئة العرض ثلاثي الأبعاد...</span>
      </div>
    </div>
  ),
})

export function HeroSection() {
  const { isAuthenticated, user } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  const proofItems = [
    {
      icon: Briefcase,
      label: isAr ? 'مشروعات مرتبطة بالمقررات' : 'Course-Linked Practice',
    },
    {
      icon: Users,
      label: isAr ? 'فرق طلابية متعددة الأقسام' : 'Cross-Dept Peer Teams',
    },
    {
      icon: ShieldCheck,
      label: isAr ? 'تقييم مهني مستقل عن الأكاديمي' : 'Separate Professional Track',
    },
  ]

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
          className="object-cover object-center opacity-25 scale-[1.02]"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-gradient-to-l from-sanad-navy via-sanad-navy/95 to-sanad-blue/80" />
        <div className="absolute inset-0 bg-gradient-to-t from-sanad-navy via-transparent to-sanad-navy/60" />
        <div className="absolute inset-0 sanad-geo-grid-dark opacity-60 pointer-events-none" />
      </div>

      {/* Subtle ambient geometric glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -start-24 w-96 h-96 rounded-full bg-sanad-blue/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 end-10 w-80 h-80 rounded-full bg-sanad-orange/20 blur-3xl"
      />

      <div className="section-container relative z-10 pt-10 pb-16 sm:pt-14 sm:pb-20 lg:pt-16 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Primary Editorial Content Column */}
          <div className="lg:col-span-6 space-y-6 animate-fade-up">
            <div className="flex flex-wrap items-center gap-3">
              <SanadLogo variant="dark" size="sm" priority />
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 backdrop-blur-md border border-white/15 px-3.5 py-1.5 text-xs font-semibold text-slate-100">
                <Sparkles size={13} className="text-sanad-orange" />
                {isAr
                  ? 'معهد المستقبل العالي للدراسات التكنولوجيا المتخصصة'
                  : 'Future Higher Institute for Specialized Tech Studies'}
              </span>
            </div>

            {isAuthenticated && user && (
              <p className="inline-flex items-center gap-2 rounded-xl bg-sanad-orange/15 border border-sanad-orange/30 px-3.5 py-1.5 text-xs font-bold text-orange-200">
                {isAr
                  ? `أهلاً بعودتك، ${user.fullName || user.name}`
                  : `Welcome back, ${user.fullName || user.name}`}
              </p>
            )}

            <h1 className="font-kufi text-3xl sm:text-4xl lg:text-[2.85rem] xl:text-[3.15rem] font-extrabold text-white leading-[1.38] text-balance">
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

            <p className="text-slate-200 text-base sm:text-lg leading-[1.9] max-w-2xl">
              {isAr
                ? 'منصة تربط التعليم الأكاديمي بالتطبيق العملي، وتمنحك فرصة تنفيذ مشروعات واقعية، وتبادل المهارات، والتعاون مع زملائك لبناء مستقبل مهني أقوى.'
                : 'A platform bridging academic study with hands-on practice, empowering you to build real-world projects, exchange skills, and collaborate with peers toward a stronger career.'}
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link href="/practical">
                <Button variant="accent" size="lg" className="rounded-xl shadow-lg shadow-orange-500/20">
                  <Layers size={18} />
                  <span>{isAr ? 'استكشف العملي' : 'Explore Practical'}</span>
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

            {/* Institutional Trust Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-white/10">
              {proofItems.map((item) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.label}
                    className="flex items-center gap-2.5 rounded-2xl bg-white/5 border border-white/10 px-3 py-2.5 text-xs text-slate-200"
                  >
                    <Icon size={15} className="text-sanad-orange shrink-0" />
                    <span className="leading-snug">{item.label}</span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Interactive 3D Ecosystem Stage */}
          <div className="lg:col-span-6">
            <SanadEcosystem3D />
          </div>
        </div>
      </div>

      {/* Smooth transition into Soft Background #F4F7FC */}
      <div className="h-6 bg-gradient-to-b from-transparent to-sanad-bg relative z-10" />
    </section>
  )
}
