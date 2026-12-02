'use client'
import React, { useEffect, useState } from 'react'
import { GraduationCap, Lock, CheckCircle2, AlertCircle } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'
import { cn } from '@/lib/utils/cn'

const YEAR_OPTIONS = [
  { value: 1, ar: 'الفرقة الأولى', en: 'Year 1' },
  { value: 2, ar: 'الفرقة الثانية', en: 'Year 2' },
  { value: 3, ar: 'الفرقة الثالثة', en: 'Year 3' },
  { value: 4, ar: 'الفرقة الرابعة', en: 'Year 4' },
]

export function AcademicYearCard() {
  const { user, refreshUser } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  const [selectedYear, setSelectedYear] = useState<number>(user?.academicYear || 1)
  const [locked, setLocked] = useState<boolean>(!!user?.academicYear)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    fetch('/api/profile/year', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          if (d.academicYear) setSelectedYear(d.academicYear)
          setLocked(Boolean(d.locked))
        }
      })
      .catch(() => {})
  }, [])

  const handleSave = async () => {
    if (locked) return
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const res = await fetch('/api/profile/year', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ academicYear: selectedYear }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || (isAr ? 'تعذر حفظ الفرقة الدراسية.' : 'Could not update year.'))
        return
      }
      setLocked(true)
      setSuccess(isAr ? 'تم اعتماد الفرقة الدراسية بنجاح.' : 'Academic year saved and locked.')
      await refreshUser().catch(() => {})
    } catch {
      setError(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card id="year" padding="md">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sanad-blue-soft text-sanad-blue flex items-center justify-center shrink-0">
            <GraduationCap size={20} />
          </div>
          <div>
            <h3 className="font-kufi text-base font-bold text-sanad-navy">
              {isAr ? 'الفرقة الدراسية' : 'Academic Year'}
            </h3>
            <p className="text-xs text-text-muted">
              {locked
                ? isAr
                  ? 'مسجلة ومعتمدة لربط مقرراتك ومشروعاتك.'
                  : 'Verified and locked for your enrolled courses.'
                : isAr
                  ? 'حدّد فرقتك الدراسية بدقة (تُحفظ مرة واحدة).'
                  : 'Select your current academic year (locked once saved).'}
            </p>
          </div>
        </div>
        {locked && (
          <Badge variant="emerald">
            <Lock size={12} />
            <span>{isAr ? 'مُعتمد' : 'Locked'}</span>
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
        {YEAR_OPTIONS.map((opt) => {
          const active = selectedYear === opt.value
          return (
            <button
              key={opt.value}
              type="button"
              disabled={locked}
              onClick={() => setSelectedYear(opt.value)}
              className={cn(
                'rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-bold transition-all',
                active
                  ? 'border-sanad-blue bg-sanad-blue text-white shadow-sm'
                  : 'border-sanad-silver bg-white text-sanad-navy hover:border-sanad-blue/50',
                locked && !active && 'opacity-45 cursor-not-allowed'
              )}
            >
              {isAr ? opt.ar : opt.en}
            </button>
          )
        })}
      </div>

      {!locked && (
        <Button variant="primary" size="sm" isLoading={saving} onClick={handleSave}>
          {isAr ? 'اعتماد الفرقة الدراسية' : 'Confirm Academic Year'}
        </Button>
      )}

      {error && (
        <p className="mt-3 text-xs text-rose-600 flex items-center gap-1.5">
          <AlertCircle size={14} />
          <span>{error}</span>
        </p>
      )}
      {success && (
        <p className="mt-3 text-xs text-emerald-700 flex items-center gap-1.5">
          <CheckCircle2 size={14} />
          <span>{success}</span>
        </p>
      )}
    </Card>
  )
}
