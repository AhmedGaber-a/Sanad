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
    <footer className="bg-white text-text-primary border-t border-sanad-silver">
      <div className="section-container py-12 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-sanad-silver">
          {/* Official Brand Column */}
          <div className="md:col-span-5 space-y-4">
            <Link
              href="/"
              className="inline-block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sanad-navy rounded-xl"
            >
              <SanadLogo variant="light" size="md" />
            </Link>
            <p className="text-sm text-text-body leading-relaxed max-w-md">
              {isAr
                ? 'سند تربط ما يتعلمه الطلاب داخل الجامعة بتجارب عملية حقيقية، وتمنحهم مساحة للتطبيق والتعاون وبناء المهارات.'
                : t('footer.tagline')}
            </p>
            <a
              href="https://futureacademyegypt.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-xs font-semibold text-sanad-navy bg-sanad-bg hover:bg-sanad-blue-soft border border-sanad-silver px-3.5 py-2 rounded-xl transition-colors"
            >
              <Globe size={15} className="text-sanad-orange" />
              <span>{t('footer.academy')}</span>
              <ArrowUpLeft size={13} className="opacity-70" />
            </a>
          </div>

          {/* Platform Navigation */}
          <div className="md:col-span-4 space-y-3">
            <h3 className="font-kufi text-sm font-bold text-sanad-navy">
              {isAr ? 'أقسام المنصة' : 'Platform'}
            </h3>
            <ul className="grid grid-cols-2 gap-2.5 text-sm text-text-body">
              <li>
                <Link href="/" className="hover:text-sanad-navy transition-colors">
                  {t('nav.home')}
                </Link>
              </li>
              <li>
                <Link href="/practical" className="hover:text-sanad-navy transition-colors">
                  {isAr ? 'العملي' : 'Practical'}
                </Link>
              </li>
              <li>
                <Link href="/peers" className="hover:text-sanad-navy transition-colors">
                  {isAr ? 'التعاون الطلابي' : 'Peers'}
                </Link>
              </li>
              <li>
                <Link href="/learning" className="hover:text-sanad-navy transition-colors">
                  {isAr ? 'تبادل المهارات' : 'Skill Exchange'}
                </Link>
              </li>
              <li>
                <Link href="/community" className="hover:text-sanad-navy transition-colors">
                  {isAr ? 'المجتمع الطلابي' : 'Community'}
                </Link>
              </li>
              <li>
                <Link href="/learning-list" className="hover:text-sanad-navy transition-colors">
                  {isAr ? 'قائمة التعلم' : 'Learning List'}
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-sanad-navy transition-colors">
                  {t('nav.about')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Access & Policies */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="font-kufi text-sm font-bold text-sanad-navy">
              {isAr ? 'الوصول والسياسات' : 'Access & Policies'}
            </h3>
            <ul className="space-y-2.5 text-sm text-text-body">
              <li>
                <Link href="/auth/login" className="hover:text-sanad-navy transition-colors">
                  {t('nav.signIn')}
                </Link>
              </li>
              <li>
                <Link href="/onboarding/register" className="hover:text-sanad-navy transition-colors">
                  {isAr ? 'انضم إلى سند' : 'Join Sanad'}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-sanad-navy transition-colors">
                  {t('footer.privacy')}
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-sanad-navy transition-colors">
                  {t('footer.terms')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-text-muted">
          <p>
            © {new Date().getFullYear()} {isAr ? 'سند (Sanad)' : 'Sanad'}. {t('footer.rights')}
          </p>
          <p>
            {isAr
              ? 'من المعرفة إلى التطبيق، ومن الدراسة إلى المستقبل.'
              : 'From Academic Knowledge to Practical Experience.'}
          </p>
        </div>
      </div>
    </footer>
  )
}
