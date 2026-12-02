'use client';
import { useLanguage } from '@/lib/context/LanguageContext';
import { SanadLogo } from '@/components/brand/SanadLogo';

export default function GlobalLoading() {
  const { t } = useLanguage();
  return (
    <div
      role="status"
      aria-label={t('common.loadingPage')}
      className="min-h-screen bg-sanad-bg flex flex-col transition-opacity duration-300"
    >
      <div className="h-1 w-full bg-sanad-silver/50 overflow-hidden sticky top-0 z-50">
        <div className="h-full bg-gradient-to-r from-sanad-blue via-sanad-orange to-sanad-navy w-1/3 animate-[shimmer_1.5s_infinite_linear]" />
      </div>

      <main className="max-w-6xl w-full mx-auto px-4 py-10 flex-1 space-y-8 animate-pulse">
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-sanad-silver shadow-sanad flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-3 w-full md:w-2/3">
            <div className="h-7 w-52 bg-slate-200 rounded-xl" />
            <div className="h-4 w-3/4 bg-slate-100 rounded-lg" />
            <div className="h-4 w-1/2 bg-slate-100 rounded-lg" />
          </div>

          <div className="flex flex-col items-center justify-center gap-2 shrink-0">
            <SanadLogo variant="light" size="sm" />
            <span className="text-xs font-semibold text-text-muted">{t('common.loading')}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-4">
            {[1, 2].map((item) => (
              <div
                key={item}
                className="bg-white rounded-3xl p-6 border border-sanad-silver/80 shadow-sm space-y-4"
              >
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-slate-200 shrink-0" />
                  <div className="space-y-2 flex-1">
                    <div className="h-4 w-36 bg-slate-200 rounded" />
                    <div className="h-3 w-24 bg-slate-100 rounded" />
                  </div>
                </div>
                <div className="space-y-2 pt-2">
                  <div className="h-3.5 w-full bg-slate-100 rounded" />
                  <div className="h-3.5 w-5/6 bg-slate-100 rounded" />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-4">
            <div className="bg-white rounded-3xl p-6 border border-sanad-silver/80 shadow-sm space-y-3">
              <div className="h-5 w-32 bg-slate-200 rounded" />
              <div className="h-24 w-full bg-slate-100 rounded-2xl" />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
