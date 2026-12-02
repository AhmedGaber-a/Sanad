// src/app/not-found.tsx
'use client';

import Link from 'next/link';
import { useLanguage } from '@/lib/context/LanguageContext';
import { Home, Compass, ArrowLeft } from 'lucide-react';
import { SanadLogo } from '@/components/brand/SanadLogo';
import { Button } from '@/components/ui/Button';

export default function NotFound() {
  const { t } = useLanguage();
  return (
    <div className="min-h-screen bg-sanad-bg sanad-geo-grid flex items-center justify-center px-4 py-16">
      <div className="max-w-lg w-full bg-white rounded-3xl p-8 sm:p-10 border border-sanad-silver shadow-sanad-lg text-center space-y-6">
        <div className="flex justify-center">
          <SanadLogo variant="light" size="sm" />
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sanad-blue-soft border border-sanad-blue/20 text-sanad-blue text-xs font-bold">
          <span className="w-2 h-2 rounded-full bg-sanad-orange animate-pulse" />
          <span>{t('nf.code')}</span>
        </div>

        <div className="mx-auto w-20 h-20 rounded-2xl bg-gradient-to-br from-sanad-navy to-sanad-blue flex items-center justify-center text-white shadow-md">
          <Compass className="w-10 h-10 stroke-[1.75]" />
        </div>

        <div className="space-y-2">
          <h1 className="font-kufi text-2xl sm:text-3xl font-extrabold text-sanad-navy">
            {t('nf.title')}
          </h1>
          <p className="text-sm text-text-body max-w-md mx-auto leading-relaxed">{t('nf.desc')}</p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link href="/" className="w-full sm:w-auto">
            <Button variant="primary" fullWidth>
              <Home className="w-4 h-4" />
              <span>{t('nf.home')}</span>
            </Button>
          </Link>

          <Link href="/practical" className="w-full sm:w-auto">
            <Button variant="ghost" fullWidth>
              <span>{t('nf.projects')}</span>
              <ArrowLeft className="w-4 h-4 ltr:rotate-180" />
            </Button>
          </Link>
        </div>

        <div className="pt-4 border-t border-sanad-silver/60 text-xs text-text-muted font-semibold">
          {t('nf.brand')}
        </div>
      </div>
    </div>
  );
}
