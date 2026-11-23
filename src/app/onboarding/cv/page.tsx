'use client'
import React, { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, ArrowLeft, Upload, FileText, CheckCircle, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useOnboarding } from '@/lib/context/OnboardingContext'
import { useLanguage } from '@/lib/context/LanguageContext'

export default function CVPage() {
  const router = useRouter()
  const { t } = useLanguage()
  const { state, updateState } = useOnboarding()
  const [cvFile, setCvFile] = useState<string | null>(state.cvFilename)
  const [error, setError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('')
    const file = e.target.files?.[0]
    if (file) {
      const validTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
      const isValidExt = /\.(pdf|doc|docx)$/i.test(file.name)
      if (!validTypes.includes(file.type) && !isValidExt) {
        setError(t('onb.validDocErr'))
        return
      }
      if (file.size > 5 * 1024 * 1024) {
        setError(t('onb.sizeErr'))
        return
      }
      setCvFile(file.name)
    }
  }

  const handleNext = () => {
    updateState({ cvFilename: cvFile })
    router.push('/onboarding/review')
  }

  return (
    <div className="min-h-screen bg-bg-cream flex flex-col items-center px-4 py-12">
      <div className="w-full max-w-xl">
        <div className="mb-8">
          <p className="text-text-muted text-sm font-semibold uppercase tracking-wider mb-2">{t('onb.step4Of5')}</p>
          <h1 className="text-3xl md:text-5xl font-extrabold text-text-primary mb-4">{t('onb.cvTitle')}</h1>
          <p className="text-text-body">{t('onb.cvSub')}</p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-xl text-sm mb-6 border border-red-100 text-center">
            {error}
          </div>
        )}

        <div className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm mb-8 text-center">
          {cvFile ? (
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 bg-green-50 text-green-500 rounded-full flex items-center justify-center mb-4">
                <CheckCircle size={32} />
              </div>
              <h3 className="font-bold text-text-primary text-lg mb-1">{cvFile}</h3>
              <p className="text-xs text-text-muted mb-6">{t('onb.cvReady')}</p>
              <button 
                onClick={() => setCvFile(null)} 
                className="text-xs text-red-500 hover:underline flex items-center gap-1 font-semibold"
              >
                <X size={14} /> {t('onb.cvRemove')}
              </button>
            </div>
          ) : (
            <div>
              <div className="w-16 h-16 bg-orange-50 text-brand-orange rounded-full flex items-center justify-center mx-auto mb-4">
                <FileText size={32} />
              </div>
              <h3 className="font-bold text-text-primary text-lg mb-2">{t('onb.cvUploadTitle')}</h3>
              <p className="text-sm text-text-body mb-6 max-w-sm mx-auto">
                {t('onb.cvUploadSub')}
              </p>

              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                accept=".pdf,.doc,.docx" 
                className="hidden" 
              />
              <Button 
                variant="outline" 
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 mx-auto"
              >
                <Upload size={16} /> {t('onb.chooseFile')}
              </Button>
            </div>
          )}
        </div>

        {/* Navigation */}
        <div className="flex justify-between items-center border-t border-gray-200 pt-6">
          <Button variant="ghost" onClick={() => router.push('/onboarding/projects')}>
            <ArrowLeft size={16} className="me-2 rtl:rotate-180" /> {t('common.back')}
          </Button>
          <Button 
            variant={cvFile ? 'primary' : 'outline'} 
            onClick={handleNext}
          >
            {cvFile ? t('onboarding.continue') : t('onboarding.skip')} <ArrowRight size={16} className="ms-2 rtl:rotate-180" />
          </Button>
        </div>
      </div>
    </div>
  )
}
