'use client'
import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileText, Link2, CheckCircle2, ArrowLeft, ArrowRight } from 'lucide-react'
import { OnboardingShell } from '@/components/onboarding/OnboardingShell'
import { Input, Textarea } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useOnboarding } from '@/lib/context/OnboardingContext'
import { useLanguage } from '@/lib/context/LanguageContext'

export default function OnboardingCvPage() {
  const router = useRouter()
  const { state, updateState } = useOnboarding()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const NextArrow = isAr ? ArrowLeft : ArrowRight
  const PrevArrow = isAr ? ArrowRight : ArrowLeft

  const [cvLink, setCvLink] = useState(state.cvFilename || '')
  const [bio, setBio] = useState(state.bio || '')

  const handleContinue = () => {
    updateState({
      cvFilename: cvLink.trim() || null,
      bio: bio.trim(),
    })
    router.push('/onboarding/review')
  }

  return (
    <OnboardingShell
      step={4}
      title={isAr ? 'السيرة الذاتية والنبذة التعريفية' : 'Resume Link & Bio'}
      subtitle={
        isAr
          ? 'أضف نبذة مختصرة عن اهتماماتك العملية، ورابط سيرتك الذاتية إن وجد (يمكنك تعديلها لاحقًا من ملفك الشخصي).'
          : 'Share a short academic/career bio and an optional resume URL (editable anytime from your profile).'
      }
    >
      <div className="space-y-5">
        <Textarea
          label={isAr ? 'نبذة تعريفية مختصرة (اختياري)' : 'Short Bio (Optional)'}
          placeholder={
            isAr
              ? 'اكتب نبذة عن تخصصك، المهارات التي تطمح لتطويرها، والمجالات العملية التي تهمك...'
              : 'Briefly describe your specialization and learning goals...'
          }
          value={bio}
          onChange={(e) => setBio(e.target.value)}
        />

        <Input
          type="url"
          dir="ltr"
          label={isAr ? 'رابط السيرة الذاتية (اختياري)' : 'Resume / CV Link (Optional)'}
          placeholder="https://drive.google.com/..."
          hint={
            isAr
              ? 'يفضل رابط Google Drive أو PDF متاح للقراءة فقط (http / https).'
              : 'Provide a readable http(s) link to your PDF resume if available.'
          }
          value={cvLink}
          onChange={(e) => setCvLink(e.target.value)}
          leftIcon={<Link2 size={16} />}
        />

        {cvLink.trim() && (
          <Card variant="subtle" padding="sm" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <FileText size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-sanad-navy">
                {isAr ? 'تم إرفاق الرابط' : 'Link Attached'}
              </p>
              <p className="text-xs text-text-muted truncate" dir="ltr">
                {cvLink.trim()}
              </p>
            </div>
            <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
          </Card>
        )}

        <div className="pt-4 border-t border-sanad-silver/70 flex flex-wrap items-center justify-between gap-3">
          <Button variant="ghost" onClick={() => router.push('/onboarding/projects')}>
            <PrevArrow size={16} />
            <span>{isAr ? 'السابق' : 'Back'}</span>
          </Button>
          <Button variant="primary" onClick={handleContinue}>
            <span>{isAr ? 'التالي: مراجعة البيانات' : 'Next: Review & Submit'}</span>
            <NextArrow size={16} />
          </Button>
        </div>
      </div>
    </OnboardingShell>
  )
}
