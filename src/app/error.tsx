'use client'

import { useEffect } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { useLanguage } from '@/lib/context/LanguageContext'
import { Button } from '@/components/ui/Button'
import { SanadLogo } from '@/components/brand/SanadLogo'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const { t } = useLanguage()
  useEffect(() => {
    console.error('Unhandled runtime error:', error)
  }, [error])

  return (
    <div className="min-h-[75vh] bg-sanad-bg flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-sanad-silver shadow-sanad text-center space-y-5">
        <div className="flex justify-center">
          <SanadLogo variant="light" size="sm" />
        </div>
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
          <AlertTriangle size={28} />
        </div>
        <h2 className="font-kufi text-xl sm:text-2xl font-bold text-sanad-navy">{t('err.title')}</h2>
        <p className="text-sm text-text-body leading-relaxed">{t('err.desc')}</p>
        <Button variant="primary" onClick={() => reset()} className="w-full sm:w-auto">
          <RotateCcw size={16} />
          <span>{t('err.retry')}</span>
        </Button>
      </div>
    </div>
  )
}
