// src/components/layout/Footer.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import { Globe, ArrowUpLeft } from 'lucide-react'
import { useLanguage } from '@/lib/context/LanguageContext'
import { SanadLogo } from '@/components/brand/SanadLogo'

export function Footer() {
  const { t, lang } = useLanguage()
  const isAr = lang === 'ar'

  return (
    <footer className="bg-sanad-navy text-white border-t border-white/10">
      <div className="section-container py-12 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-white/10">
          {/* Brand Column */}
          <div className="md:col-span-5 space-y-4">
            <Link href="/" className="inline-block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sanad-orange rounded-2xl">
              <SanadLogo variant="dark" size="md" />
            </Link>
            <p className="text-sm text-slate-300 leading-relaxed max-w-md">
              {t('footer.tagline')}
            </p>
            <a
              href="https://futureacademyegypt.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 px-3.5 py-2 rounded-xl transition-colors"
            >
              <Globe size={15} className="text-sanad-orange" />
              <span>{t('footer.academy')}</span>
              <ArrowUpLeft size={13} className="opacity-70" />
            </a>
          </div>

          {/* Platform Links */}
          <div className="md:col-span-4 space-y-3">
            <h3 className="font-kufi text-sm font-bold text-white">
              {isAr ? 'أقسام المنصة' : 'Platform'}
            </h3>
            <ul className="grid grid-cols-2 gap-2.5 text-sm text-slate-300">
              <li>
                <Link href="/" className="hover:text-white transition-colors">
                  {t('nav.home')}
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-white transition-colors">
                  {t('nav.about')}
                </Link>
              </li>
              <li>
                <Link href="/practical" className="hover:text-white transition-colors">
                  {t('nav.practical')}
                </Link>
              </li>
              <li>
                <Link href="/courses" className="hover:text-white transition-colors">
                  {t('nav.courses')}
                </Link>
              </li>
              <li>
                <Link href="/learning" className="hover:text-white transition-colors">
                  {t('nav.learning')}
                </Link>
              </li>
              <li>
                <Link href="/community" className="hover:text-white transition-colors">
                  {t('nav.community')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal & Access */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="font-kufi text-sm font-bold text-white">
              {isAr ? 'السياسات والوصول' : 'Access & Policies'}
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <Link href="/auth/login" className="hover:text-white transition-colors">
                  {t('nav.signIn')}
                </Link>
              </li>
              <li>
                <Link href="/onboarding/register" className="hover:text-white transition-colors">
                  {t('nav.joinFree')}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white transition-colors">
                  {t('footer.privacy')}
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white transition-colors">
                  {t('footer.terms')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-slate-400">
          <p>
            © {new Date().getFullYear()} {isAr ? 'سند (Sanad)' : 'Sanad'}. {t('footer.rights')}
          </p>
          <p className="text-slate-400">
            {isAr ? 'من المعرفة الأكاديمية إلى الخبرة العملية' : 'From Academic Knowledge to Practical Experience'}
          </p>
        </div>
      </div>
    </footer>
  )
}
