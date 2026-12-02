'use client'
import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { User, Award, Briefcase, FileText, AlertCircle, CheckCircle2, ArrowLeft, ArrowRight } from 'lucide-react'
import { OnboardingShell } from '@/components/onboarding/OnboardingShell'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useOnboarding } from '@/lib/context/OnboardingContext'
import { useLanguage } from '@/lib/context/LanguageContext'

export default function OnboardingReviewPage() {
  const router = useRouter()
  const { state, reset } = useOnboarding()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const PrevArrow = isAr ? ArrowRight : ArrowLeft

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const allSkills = [...(state.skills || [])]
  if (state.customSkill && !allSkills.includes(state.customSkill)) {
    allSkills.push(state.customSkill)
  }

  const handleConfirm = async () => {
    setError('')
    if (!state.email || !state.password) {
      setError(
        isAr
          ? 'بيانات الحساب الأساسية غير مكتملة، يرجى العودة للخطوة الأولى.'
          : 'Account details are missing. Please go back to step 1.'
      )
      return
    }
    setLoading(true)
    try {
      const payload = {
        name: state.name || state.fullName?.split(' ')[0] || 'Student',
        fullName: state.fullName || 'Student',
        email: state.email,
        password: state.password,
        college: state.college || 'Computer Science',
        academicYear: state.academicYear ?? null,
        specialty: state.specialty || state.college || 'Computer Science & Software Systems',
        avatarType: state.avatarType === 'female' ? 'female' : 'male',
        skills: allSkills,
        languages: state.languages || [],
        bio: state.bio || '',
        resumeUrl: state.cvFilename || null,
        socialLinks: state.socialLinks || {},
        priorProjects: (state.projects || []).map((p) => ({
          title: p.title || 'Project',
          desc: p.description || '',
          skill: allSkills[0] || 'General',
          fileUrl: p.filename && /^https?:\/\//i.test(p.filename.trim()) ? p.filename.trim() : null,
        })),
      }

      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || (isAr ? 'تعذر إتمام إنشاء الحساب.' : 'Registration failed.'))
        return
      }

      const redirectTarget =
        data.redirectUrl || `/auth/verify?email=${encodeURIComponent(state.email)}`
      reset()
      router.replace(redirectTarget)
    } catch {
      setError(isAr ? 'حدث خطأ أثناء الاتصال بالخادم.' : 'Network error.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <OnboardingShell
      step={5}
      title={isAr ? 'مراجعة البيانات وتأكيد التسجيل' : 'Review & Confirm Registration'}
      subtitle={
        isAr
          ? 'تحقق من بياناتك قبل إرسال كود التفعيل إلى بريدك الجامعي.'
          : 'Review your profile summary before receiving your verification code.'
      }
    >
      <div className="space-y-4">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-800"
          >
            <AlertCircle size={18} className="shrink-0 mt-0.5 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Account Info */}
        <Card variant="subtle" padding="md">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-xs font-bold text-sanad-blue">
              <User size={15} />
              <span>{isAr ? 'الحساب الأساسي' : 'Account Details'}</span>
            </div>
            <button
              type="button"
              onClick={() => router.push('/onboarding/register')}
              className="text-xs font-semibold text-sanad-blue hover:underline"
            >
              {isAr ? 'تعديل' : 'Edit'}
            </button>
          </div>
          <p className="font-bold text-sanad-navy">{state.fullName || '—'}</p>
          <p className="text-xs text-text-muted mt-0.5" dir="ltr">
            {state.email || '—'}
          </p>
          <p className="text-xs text-text-body mt-1">
            {state.college || '—'}
            {state.academicYear ? ` • ${isAr ? `الفرقة ${state.academicYear}` : `Year ${state.academicYear}`}` : ''}
          </p>
        </Card>

        {/* Skills */}
        <Card variant="subtle" padding="md">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-sanad-blue">
              <Award size={15} />
              <span>{isAr ? 'المهارات المختارة' : 'Selected Skills'}</span>
            </div>
            <button
              type="button"
              onClick={() => router.push('/onboarding/skills')}
              className="text-xs font-semibold text-sanad-blue hover:underline"
            >
              {isAr ? 'تعديل' : 'Edit'}
            </button>
          </div>
          {allSkills.length === 0 ? (
            <p className="text-xs text-text-muted">{isAr ? 'لم يتم تحديد مهارات بعد.' : 'No skills selected.'}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {allSkills.map((s) => (
                <Badge key={s} variant="blue">
                  {s}
                </Badge>
              ))}
            </div>
          )}
        </Card>

        {/* Prior Projects */}
        <Card variant="subtle" padding="md">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-sanad-blue">
              <Briefcase size={15} />
              <span>{isAr ? 'المشروعات السابقة' : 'Prior Projects'}</span>
            </div>
            <button
              type="button"
              onClick={() => router.push('/onboarding/projects')}
              className="text-xs font-semibold text-sanad-blue hover:underline"
            >
              {isAr ? 'تعديل' : 'Edit'}
            </button>
          </div>
          {!state.projects || state.projects.length === 0 ? (
            <p className="text-xs text-text-muted">
              {isAr ? 'لم تتم إضافة مشروعات سابقة.' : 'No prior projects added.'}
            </p>
          ) : (
            <div className="space-y-2">
              {state.projects.map((p, i) => (
                <div key={i} className="rounded-xl bg-white border border-sanad-silver/80 p-3">
                  <p className="text-sm font-bold text-sanad-navy">{p.title || 'Project'}</p>
                  {p.description && <p className="text-xs text-text-muted mt-0.5">{p.description}</p>}
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* CV & Bio */}
        <Card variant="subtle" padding="md">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-xs font-bold text-sanad-blue">
              <FileText size={15} />
              <span>{isAr ? 'السيرة الذاتية والنبذة' : 'Resume & Bio'}</span>
            </div>
            <button
              type="button"
              onClick={() => router.push('/onboarding/cv')}
              className="text-xs font-semibold text-sanad-blue hover:underline"
            >
              {isAr ? 'تعديل' : 'Edit'}
            </button>
          </div>
          <p className="text-xs text-text-body">
            {state.bio || (isAr ? 'لم تُضف نبذة تعريفية.' : 'No bio provided.')}
          </p>
          {state.cvFilename && (
            <p className="text-xs text-sanad-blue mt-1.5 truncate" dir="ltr">
              {state.cvFilename}
            </p>
          )}
        </Card>

        <div className="pt-4 border-t border-sanad-silver/70 flex flex-wrap items-center justify-between gap-3">
          <Button variant="ghost" onClick={() => router.push('/onboarding/cv')}>
            <PrevArrow size={16} />
            <span>{isAr ? 'السابق' : 'Back'}</span>
          </Button>
          <Button variant="primary" size="lg" isLoading={loading} onClick={handleConfirm}>
            <CheckCircle2 size={18} />
            <span>{isAr ? 'تأكيد التسجيل وإرسال التفعيل' : 'Confirm & Send Verification Code'}</span>
          </Button>
        </div>
      </div>
    </OnboardingShell>
  )
}
