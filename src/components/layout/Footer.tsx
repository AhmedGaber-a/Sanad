// src/components/layout/Footer.tsx
'use client';
import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Facebook, Globe } from 'lucide-react';
import { useLanguage } from '@/lib/context/LanguageContext';

function XIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function Footer() {
  const { lang, t } = useLanguage();

  return (
    <footer className="bg-bg-dark text-white">
      <div className="section-container py-12">
        <div className="flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="flex flex-col items-center md:items-start gap-3">
            <Link href="/" className="inline-block relative h-10 w-36">
              <Image
                src="/icon.png"
                alt="Elite Synergy Logo"
                width={160}
                height={90}
                unoptimized
                className="object-contain object-left rtl:object-right h-10 w-auto brightness-110"
              />
            </Link>
            <p className="text-gray-400 text-xs md:text-sm max-w-sm text-center md:text-start">
              {lang === 'ar'
                ? 'منصة التعلم التشاركي والتطبيق العملي لطلاب أكاديمية المستقبل.'
                : 'Collaborative student workspace bridging academic theory with industry execution.'}
            </p>
          </div>

          <div className="flex flex-col items-center md:items-end gap-4">
            <div className="flex flex-wrap items-center justify-center gap-5 text-sm text-gray-300">
              <a
                href="https://futureacademyegypt.com"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 hover:text-white transition-colors"
              >
                <Globe size={16} />
                <span>Future Academy</span>
              </a>
              <Link href="/practical" className="hover:text-brand-orange transition-colors">
                {t('nav.practical')}
              </Link>
              <Link href="/peers" className="hover:text-brand-orange transition-colors">
                {t('nav.peers')}
              </Link>
              <Link href="/resources" className="hover:text-brand-orange transition-colors">
                {t('nav.resources')}
              </Link>
              <Link href="/community" className="hover:text-brand-orange transition-colors">
                {t('nav.community')}
              </Link>
              <Link href="/about" className="hover:text-brand-orange transition-colors">
                {lang === 'ar' ? 'عن المنصة' : 'About'}
              </Link>
            </div>

            <div className="flex items-center gap-3">
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-brand-orange hover:text-white transition-all"
                aria-label="Facebook"
              >
                <Facebook size={18} />
              </a>
              <a
                href="https://x.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-brand-orange hover:text-white transition-all"
                aria-label="X (formerly Twitter)"
                title="X (formerly Twitter)"
              >
                <XIcon className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 mt-8 pt-6 text-center text-xs text-gray-400 flex flex-col md:flex-row justify-between items-center gap-4">
          <p>© {new Date().getFullYear()} Elite Synergy. {lang === 'ar' ? 'جميع الحقوق محفوظة.' : 'All rights reserved.'}</p>
          <div className="flex gap-4">
            <Link href="#" className="hover:text-white transition-colors">
              {lang === 'ar' ? 'سياسة الخصوصية' : 'Privacy Policy'}
            </Link>
            <Link href="#" className="hover:text-white transition-colors">
              {lang === 'ar' ? 'شروط الاستخدام' : 'Terms of Service'}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
