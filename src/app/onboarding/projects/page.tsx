'use client'
import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Briefcase, Plus, Trash2, ArrowLeft, ArrowRight } from 'lucide-react'
import { OnboardingShell } from '@/components/onboarding/OnboardingShell'
import { Input, Textarea } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useOnboarding } from '@/lib/context/OnboardingContext'
import { useLanguage } from '@/lib/context/LanguageContext'
import { cn } from '@/lib/utils/cn'

export default function OnboardingProjectsPage() {
  const router = useRouter()
  const { state, updateState } = useOnboarding()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const NextArrow = isAr ? ArrowLeft : ArrowRight
  const PrevArrow = isAr ? ArrowRight : ArrowLeft

  const [projects, setProjects] = useState(state.projects || [])
  const [hasProjects, setHasProjects] = useState<boolean | null>(
    state.projects && state.projects.length > 0 ? true : null
  )

  const handleAddProject = () => {
    setHasProjects(true)
    setProjects([...projects, { title: '', description: '', filename: '' }])
  }

  const handleUpdateProject = (index: number, field: string, value: string) => {
    const next = [...projects]
    next[index] = { ...next[index], [field]: value }
    setProjects(next)
  }

  const handleRemoveProject = (index: number) => {
    const next = projects.filter((_, i) => i !== index)
    setProjects(next)
    if (next.length === 0) setHasProjects(null)
  }

  const handleContinue = () => {
    updateState({
      projects: hasProjects ? projects.filter((p) => p.title.trim() || (p.filename || '').trim()) : [],
    })
    router.push('/onboarding/cv')
  }

  return (
    <OnboardingShell
      step={3}
      title={isAr ? 'مشروعاتك وأعمالك السابقة' : 'Prior Projects & Experience'}
      subtitle={
        isAr
          ? 'إن كنت قد نفّذت مشروعات جامعية أو تطبيقية سابقة، أضفها لتعزيز ملفك أمام زملائك في الفرق (اختياري).'
          : 'Showcase any academic or applied projects you have already worked on (optional).'
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setHasProjects(true)
              if (projects.length === 0) {
                setProjects([{ title: '', description: '', filename: '' }])
              }
            }}
            className={cn(
              'rounded-2xl border p-4 text-start transition-all',
              hasProjects === true
                ? 'border-sanad-blue bg-sanad-blue-soft text-sanad-navy ring-2 ring-sanad-blue/20'
                : 'border-sanad-silver bg-white text-sanad-navy hover:border-sanad-blue/40'
            )}
          >
            <p className="font-kufi text-sm font-bold">
              {isAr ? 'نعم، لدي مشروعات سابقة' : 'Yes, add prior projects'}
            </p>
            <p className="text-xs text-text-muted mt-1">
              {isAr ? 'أضف عنوان المشروع ووصفًا مختصرًا' : 'Add titles and short summaries'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setHasProjects(false)}
            className={cn(
              'rounded-2xl border p-4 text-start transition-all',
              hasProjects === false
                ? 'border-sanad-blue bg-sanad-blue-soft text-sanad-navy ring-2 ring-sanad-blue/20'
                : 'border-sanad-silver bg-white text-sanad-navy hover:border-sanad-blue/40'
            )}
          >
            <p className="font-kufi text-sm font-bold">
              {isAr ? 'سأبدأ أولى مشروعاتي في سند' : 'I will start my first project here'}
            </p>
            <p className="text-xs text-text-muted mt-1">
              {isAr ? 'تخطي هذه الخطوة للمتابعة سريعًا' : 'Skip and continue onboarding'}
            </p>
          </button>
        </div>

        {hasProjects && (
          <div className="space-y-4">
            {projects.map((p, idx) => (
              <Card key={idx} variant="subtle" padding="md" className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold text-sanad-navy">
                    <Briefcase size={16} className="text-sanad-blue" />
                    <span>{isAr ? `مشروع #${idx + 1}` : `Project #${idx + 1}`}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveProject(idx)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
                  >
                    <Trash2 size={14} />
                    <span>{isAr ? 'حذف' : 'Remove'}</span>
                  </button>
                </div>

                <Input
                  label={isAr ? 'اسم المشروع' : 'Project Title'}
                  placeholder={isAr ? 'مثال: نظام إدارة مبيعات لمتجر إلكتروني' : 'Project title'}
                  value={p.title}
                  onChange={(e) => handleUpdateProject(idx, 'title', e.target.value)}
                />

                <Textarea
                  label={isAr ? 'وصف مختصر للدور والنتيجة' : 'Short Summary'}
                  placeholder={isAr ? 'اذكر الهدف والدور الذي قمت به...' : 'Briefly describe your role...'}
                  value={p.description}
                  onChange={(e) => handleUpdateProject(idx, 'description', e.target.value)}
                />

                <Input
                  dir="ltr"
                  label={isAr ? 'رابط المشروع أو المستودع (اختياري)' : 'Project / Repo URL (Optional)'}
                  placeholder="https://github.com/..."
                  value={p.filename}
                  onChange={(e) => handleUpdateProject(idx, 'filename', e.target.value)}
                />
              </Card>
            ))}

            <Button variant="secondary" size="sm" onClick={handleAddProject}>
              <Plus size={15} />
              <span>{isAr ? 'إضافة مشروع آخر' : 'Add Another Project'}</span>
            </Button>
          </div>
        )}

        <div className="pt-4 border-t border-sanad-silver/70 flex flex-wrap items-center justify-between gap-3">
          <Button variant="ghost" onClick={() => router.push('/onboarding/skills')}>
            <PrevArrow size={16} />
            <span>{isAr ? 'السابق' : 'Back'}</span>
          </Button>
          <Button
            variant={hasProjects === false ? 'secondary' : 'primary'}
            onClick={handleContinue}
          >
            <span>
              {hasProjects === false
                ? isAr
                  ? 'تخطي ومتابعة'
                  : 'Skip & Continue'
                : isAr
                  ? 'التالي: السيرة الذاتية'
                  : 'Next: Resume / CV'}
            </span>
            <NextArrow size={16} />
          </Button>
        </div>
      </div>
    </OnboardingShell>
  )
}
