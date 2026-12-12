'use client'
import React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, ArrowRight, Globe, ShieldCheck } from 'lucide-react'
import { SanadLogo } from '@/components/brand/SanadLogo'
import { useLanguage } from '@/lib/context/LanguageContext'

interface AuthSplitShellProps {
  title: string
  subtitle?: string
  asideTitle?: string
  asideDescription?: string
  children: React.ReactNode
}

/**
 * Shared split-screen layout for Sanad authentication flows.
 * Pairs a clean light form surface with a deep navy architectural brand panel.
 */
export function AuthSplitShell({
  title,
  subtitle,
  asideTitle,
  asideDescription,
  children,
}: AuthSplitShellProps) {
  const { lang, toggleLang } = useLanguage()
  const isAr = lang === 'ar'
  const BackArrow = isAr ? ArrowRight : ArrowLeft

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-sanad-bg">
      {/* Form Column */}
      <div className="flex-1 flex flex-col justify-between px-4 sm:px-8 lg:px-14 py-6 sm:py-10">
        {/* Top Utility Bar */}
        <div className="flex items-center justify-between gap-4 max-w-md w-full mx-auto">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-sanad-navy hover:text-sanad-blue transition-colors"
          >
            <BackArrow size={16} />
            <span>{isAr ? 'العودة إلى الرئيسية' : 'Back to Home'}</span>
          </Link>
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex items-center gap-1.5 rounded-full border border-sanad-silver bg-white px-3 py-1.5 text-xs font-semibold text-sanad-navy hover:border-sanad-blue hover:text-sanad-blue transition-colors"
          >
            <Globe size={14} />
            <span>{isAr ? 'EN' : 'عربي'}</span>
          </button>
        </div>

        {/* Center Card */}
        <div className="w-full max-w-md mx-auto my-8">
          <div className="lg:hidden mb-6 flex justify-center">
            <SanadLogo variant="light" size="lg" priority />
          </div>

          <div className="bg-white rounded-3xl border border-sanad-silver/90 shadow-sanad p-6 sm:p-8">
            <div className="mb-6">
              <h1 className="font-kufi text-2xl font-extrabold text-sanad-navy leading-snug">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-2 text-sm text-text-muted leading-relaxed">{subtitle}</p>
              )}
            </div>
            {children}
          </div>
        </div>

        {/* Subtle Legal Links */}
        <div className="max-w-md w-full mx-auto flex items-center justify-between text-xs text-text-muted">
          <span>سند | Sanad © {new Date().getFullYear()}</span>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-sanad-navy transition-colors">
              {isAr ? 'الخصوصية' : 'Privacy'}
            </Link>
            <Link href="/terms" className="hover:text-sanad-navy transition-colors">
              {isAr ? 'الشروط' : 'Terms'}
            </Link>
          </div>
        </div>
      </div>

      {/* Calm Editorial Campus Panel (Desktop) */}
      <aside className="hidden lg:flex w-[44%] xl:w-[46%] relative bg-sanad-blue-soft border-s border-sanad-silver text-text-primary flex-col justify-between p-12 overflow-hidden">
        <div className="relative z-10">
          <SanadLogo variant="light" size="lg" priority />
        </div>

        <div className="relative z-10 space-y-6 my-auto">
          <div className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden border border-sanad-silver bg-white shadow-sanad">
            <Image
              src="/assets/sanad-campus.jpg"
              alt={isAr ? 'مبنى معهد المستقبل العالي' : 'Academic Campus'}
              fill
              className="object-cover object-center"
              priority
            />
          </div>

          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-white border border-sanad-silver px-3.5 py-1.5 text-xs font-semibold text-sanad-navy">
              <ShieldCheck size={15} className="text-sanad-orange" />
              <span>{isAr ? 'بيئة تعليمية وتطبيقية موثقة' : 'Verified Applied Learning Space'}</span>
            </div>
            <h2 className="font-kufi text-2xl xl:text-[1.75rem] font-extrabold text-sanad-navy leading-[1.45]">
              {asideTitle ||
                (isAr
                  ? 'من المعرفة الأكاديمية إلى الخبرة العملية'
                  : 'From Academic Knowledge to Practical Experience')}
            </h2>
            <p className="text-sm text-text-body leading-[1.9]">
              {asideDescription ||
                (isAr
                  ? 'اعمل على مشروعات مرتبطة بمقرراتك، تبادل المهارات مع زملائك، وابنِ خبرة عملية حقيقية تحت إشراف أكاديمي.'
                  : 'Work on course-aligned projects, exchange practical skills with peers, and build applied capability under faculty guidance.')}
            </p>
          </div>
        </div>

        <div className="relative z-10 text-xs text-text-muted border-t border-sanad-silver pt-5 flex items-center justify-between">
          <span>{isAr ? 'سند — الجسر بين الجامعة وسوق العمل' : 'Sanad — Bridging Campus & Practice'}</span>
          <span className="font-mono font-semibold text-sanad-navy">SANAD</span>
        </div>
      </aside>
    </div>
  )
}
