// src/components/home/CTABanner.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import { ArrowLeft, UserPlus, LogIn } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useLanguage } from '@/lib/context/LanguageContext'

export function CTABanner() {
  const { t, lang } = useLanguage()
  const isAr = lang === 'ar'

  return (
    <section className="py-16 md:py-20 bg-sanad-navy text-white relative overflow-hidden">
      <div className="absolute inset-0 sanad-geo-grid-dark opacity-50 pointer-events-none" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 start-1/4 w-96 h-96 rounded-full bg-sanad-blue/35 blur-3xl"
      />
      <div className="section-container relative z-10 text-center max-w-3xl mx-auto">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-4 py-1.5 text-xs font-bold text-orange-300 mb-5">
          {isAr ? 'انضم إلى تجربة التعلم العملي' : 'Join Practical Learning'}
        </span>
        <h2 className="font-kufi text-2xl sm:text-3xl md:text-4xl font-extrabold mb-4 leading-[1.4] text-balance">
          {t('home.ctaTitle')}
        </h2>
        <p className="text-slate-300 text-sm sm:text-base mb-8 max-w-xl mx-auto leading-relaxed">
          {t('home.ctaSubtitle')}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3.5">
          <Link href="/onboarding/register">
            <Button variant="accent" size="lg" className="rounded-xl shadow-lg shadow-orange-500/20">
              <UserPlus size={18} />
              <span>{t('home.joinNow')}</span>
              <ArrowLeft size={16} className="ltr:rotate-180" />
            </Button>
          </Link>
          <Link href="/auth/login">
            <Button
              variant="ghost"
              size="lg"
              className="rounded-xl bg-white/10 text-white border-white/25 hover:bg-white hover:text-sanad-navy"
            >
              <LogIn size={18} />
              <span>{t('nav.signIn')}</span>
            </Button>
          </Link>
        </div>
      </div>
    </section>
  )
}
