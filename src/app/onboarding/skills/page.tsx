'use client'
import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search, Plus, Check, ArrowLeft, ArrowRight } from 'lucide-react'
import { OnboardingShell } from '@/components/onboarding/OnboardingShell'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { useOnboarding } from '@/lib/context/OnboardingContext'
import { useLanguage } from '@/lib/context/LanguageContext'
import { cn } from '@/lib/utils/cn'

const SKILLS = [
  { id: 'frontend', label: 'Frontend Development', ar: 'تطوير الواجهات الأمامية' },
  { id: 'backend', label: 'Backend & APIs', ar: 'تطوير الخوادم والواجهات البرمجية' },
  { id: 'mobile', label: 'Mobile Apps (Flutter)', ar: 'تطبيقات الجوال' },
  { id: 'uiux', label: 'UI/UX Design', ar: 'تصميم واجهات وتجربة المستخدم' },
  { id: 'data', label: 'Data Analysis & BI', ar: 'تحليل البيانات والذكاء التجاري' },
  { id: 'accounting', label: 'Financial Accounting', ar: 'المحاسبة المالية' },
  { id: 'marketing', label: 'Digital Marketing', ar: 'التسويق الرقمي' },
  { id: 'pm', label: 'Project Management', ar: 'إدارة المشروعات' },
  { id: 'erp', label: 'Business Systems & ERP', ar: 'نظم معلومات الأعمال' },
  { id: 'cyber', label: 'Information Security', ar: 'أمن المعلومات' },
  { id: 'research', label: 'Business & Market Research', ar: 'أبحاث السوق ودراسات الجدوى' },
  { id: 'presentation', label: 'Presentation & Pitching', ar: 'العرض والتقديم المهني' },
]

export default function OnboardingSkillsPage() {
  const router = useRouter()
  const { state, updateState } = useOnboarding()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const NextArrow = isAr ? ArrowLeft : ArrowRight
  const PrevArrow = isAr ? ArrowRight : ArrowLeft

  const [selected, setSelected] = useState<string[]>(state.skills || [])
  const [customSkill, setCustomSkill] = useState(state.customSkill || '')
  const [query, setQuery] = useState('')

  const toggleSkill = (label: string) => {
    setSelected((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    )
  }

  const filtered = SKILLS.filter(
    (s) =>
      s.label.toLowerCase().includes(query.toLowerCase()) ||
      s.ar.includes(query.trim())
  )

  const handleContinue = () => {
    updateState({ skills: selected, customSkill: customSkill.trim() })
    router.push('/onboarding/projects')
  }

  const handleSkip = () => {
    updateState({ skills: [], customSkill: '' })
    router.push('/onboarding/projects')
  }

  return (
    <OnboardingShell
      step={2}
      title={isAr ? 'اختر مهاراتك الحالية' : 'Select Your Current Skills'}
      subtitle={
        isAr
          ? 'تساعدك المهارات في العثور على فرق المشروعات المناسبة وتبادل المعرفة مع زملائك في مختلف التخصصات.'
          : 'Skills help match you with relevant project teams and peer skill exchange partners.'
      }
    >
      <div className="space-y-6">
        <Input
          placeholder={isAr ? 'ابحث عن مهارة...' : 'Search skills...'}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          leftIcon={<Search size={16} />}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filtered.map((skill) => {
            const active = selected.includes(skill.label)
            return (
              <button
                key={skill.id}
                type="button"
                onClick={() => toggleSkill(skill.label)}
                className={cn(
                  'flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-start transition-all',
                  active
                    ? 'border-sanad-blue bg-sanad-blue-soft text-sanad-navy shadow-sm'
                    : 'border-sanad-silver bg-white text-sanad-navy hover:border-sanad-blue/40'
                )}
              >
                <div>
                  <p className="text-sm font-bold">{isAr ? skill.ar : skill.label}</p>
                  <p className="text-xs text-text-muted mt-0.5">{isAr ? skill.label : skill.ar}</p>
                </div>
                <div
                  className={cn(
                    'w-6 h-6 rounded-full flex items-center justify-center shrink-0',
                    active ? 'bg-sanad-blue text-white' : 'bg-slate-100 text-slate-400'
                  )}
                >
                  {active ? <Check size={14} /> : <Plus size={14} />}
                </div>
              </button>
            )
          })}
        </div>

        <Input
          label={isAr ? 'مهارة أخرى غير مدرجة (اختياري)' : 'Additional Custom Skill (Optional)'}
          placeholder={isAr ? 'مثال: التحليل الإحصائي SPSS أو التصميم ثلاثي الأبعاد' : 'e.g. SPSS Analytics'}
          value={customSkill}
          onChange={(e) => setCustomSkill(e.target.value)}
        />

        {(selected.length > 0 || customSkill.trim()) && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-sanad-bg p-3.5 border border-sanad-silver/70">
            <span className="text-xs font-bold text-sanad-navy me-1">
              {isAr ? 'المهارات المحددة:' : 'Selected:'}
            </span>
            {selected.map((s) => (
              <Badge key={s} variant="blue">
                {s}
              </Badge>
            ))}
            {customSkill.trim() && <Badge variant="orange">{customSkill.trim()}</Badge>}
          </div>
        )}

        <div className="pt-4 border-t border-sanad-silver/70 flex flex-wrap items-center justify-between gap-3">
          <Button variant="ghost" onClick={() => router.push('/onboarding/register')}>
            <PrevArrow size={16} />
            <span>{isAr ? 'السابق' : 'Back'}</span>
          </Button>
          <div className="flex items-center gap-3">
            <Button variant="secondary" onClick={handleSkip}>
              {isAr ? 'تخطي الآن' : 'Skip for now'}
            </Button>
            <Button variant="primary" onClick={handleContinue}>
              <span>{isAr ? 'التالي: المشروعات' : 'Next: Projects'}</span>
              <NextArrow size={16} />
            </Button>
          </div>
        </div>
      </div>
    </OnboardingShell>
  )
}
