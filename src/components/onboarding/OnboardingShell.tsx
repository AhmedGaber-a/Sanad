'use client'
import React from 'react'
import Link from 'next/link'
import { Check, Globe, ArrowLeft, ArrowRight } from 'lucide-react'
import { SanadLogo } from '@/components/brand/SanadLogo'
import { Card } from '@/components/ui/Card'
import { useLanguage } from '@/lib/context/LanguageContext'
import { cn } from '@/lib/utils/cn'

interface OnboardingShellProps {
  step: 1 | 2 | 3 | 4 | 5
  title: string
  subtitle: string
  children: React.ReactNode
}

/**
 * Unified 5-step onboarding wizard shell matching Sanad's clean geometric styling.
 */
export function OnboardingShell({ step, title, subtitle, children }: OnboardingShellProps) {
  const { lang, toggleLang } = useLanguage()
  const isAr = lang === 'ar'
  const BackArrow = isAr ? ArrowRight : ArrowLeft

  const steps = isAr
    ? ['الحساب الأساسي', 'المهارات', 'المشروعات السابقة', 'السيرة الذاتية', 'المراجعة']
    : ['Account', 'Skills', 'Projects', 'Resume / CV', 'Review']

  return (
    <div className="min-h-screen bg-sanad-bg flex flex-col">
      {/* Compact Header */}
      <header className="bg-white border-b border-sanad-silver/80 sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link href="/" className="shrink-0">
              <SanadLogo variant="light" size="sm" priority />
            </Link>
            <Link
              href="/auth/login"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-text-muted hover:text-sanad-navy transition-colors"
            >
              <BackArrow size={14} />
              <span>{isAr ? 'لديك حساب؟ سجّل الدخول' : 'Have an account? Sign in'}</span>
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-sanad-blue bg-sanad-blue-soft px-3 py-1 rounded-full">
              {isAr ? `الخطوة ${step} من 5` : `Step ${step} of 5`}
            </span>
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 rounded-full border border-sanad-silver bg-white px-3 py-1.5 text-xs font-semibold text-sanad-navy hover:border-sanad-blue transition-colors"
            >
              <Globe size={14} />
              <span>{isAr ? 'EN' : 'عربي'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Wizard Content */}
      <main className="flex-1 py-8 sm:py-10 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Stepper Indicator */}
          <div className="bg-white rounded-2xl border border-sanad-silver/80 p-4 sm:p-5 shadow-sanad">
            <div className="grid grid-cols-5 gap-2">
              {steps.map((label, idx) => {
                const n = idx + 1
                const done = n < step
                const active = n === step
                return (
                  <div key={label} className="flex flex-col items-center text-center gap-2">
                    <div
                      className={cn(
                        'w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all',
                        done
                          ? 'bg-emerald-600 text-white'
                          : active
                            ? 'bg-sanad-blue text-white ring-4 ring-sanad-blue/15'
                            : 'bg-slate-100 text-slate-500 border border-sanad-silver'
                      )}
                    >
                      {done ? <Check size={14} /> : n}
                    </div>
                    <span
                      className={cn(
                        'text-[11px] sm:text-xs font-semibold leading-tight',
                        active ? 'text-sanad-navy' : done ? 'text-emerald-700' : 'text-text-muted'
                      )}
                    >
                      {label}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          <Card padding="lg">
            <div className="mb-6 pb-5 border-b border-sanad-silver/70">
              <h1 className="font-kufi text-xl sm:text-2xl font-extrabold text-sanad-navy">
                {title}
              </h1>
              <p className="mt-1.5 text-sm text-text-muted leading-relaxed">{subtitle}</p>
            </div>
            {children}
          </Card>
        </div>
      </main>
    </div>
  )
}
