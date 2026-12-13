// src/components/home/CTABanner.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, UserPlus, LogIn } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useLanguage } from '@/lib/context/LanguageContext'

/**
 * Section 8: Calm light editorial closing CTA (no heavy dark walls).
 */
export function CTABanner() {
  const { t, lang } = useLanguage()
  const isAr = lang === 'ar'
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight

  return (
    <section className="py-16 md:py-20 bg-gradient-to-br from-[#EEF3F8] via-[#F8F5F1] to-[#E6F4F1] border-t border-sanad-silver">
      <div className="section-container text-center max-w-3xl mx-auto">
        <span className="inline-flex items-center gap-2 rounded-full bg-white border border-[#0F766E]/30 px-4 py-1.5 text-xs font-semibold text-[#0F766E] mb-5 shadow-sanad">
          {isAr ? 'منصة التعلّم التطبيقي' : 'Applied Learning Workspace'}
        </span>
        <h2 className="font-kufi text-[1.55rem] leading-[1.6] sm:text-[1.85rem] sm:leading-[1.58] font-bold text-sanad-navy mb-3.5 text-balance">
          {isAr ? 'ابدأ رحلتك من المعرفة إلى الخبرة.' : 'Start Your Journey from Knowledge to Experience.'}
        </h2>
        <p className="text-text-body text-sm sm:text-base mb-8 max-w-xl mx-auto leading-relaxed">
          {t('home.ctaSubtitle')}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3.5">
          <Link href="/onboarding/register">
            <Button variant="accent" size="lg">
              <UserPlus size={18} />
              <span>{isAr ? 'انضم إلى سند' : 'Join Sanad'}</span>
              <ArrowIcon size={16} />
            </Button>
          </Link>
          <Link href="/auth/login">
            <Button variant="ghost" size="lg">
              <LogIn size={18} />
              <span>{t('nav.signIn')}</span>
            </Button>
          </Link>
        </div>
      </div>
    </section>
  )
}
