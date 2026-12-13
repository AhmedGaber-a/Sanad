'use client'
import React, { useEffect, useState } from 'react'
import { BookOpen, CheckCircle2, Lock, AlertCircle } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { useLanguage } from '@/lib/context/LanguageContext'
import { cn } from '@/lib/utils/cn'

interface CourseItem {
  id: string
  nameAr: string
  nameEn?: string | null
  courseCode?: string | null
  doctorName?: string | null
  chosen?: boolean
}

interface ElectivesData {
  eligible: boolean
  compulsory: CourseItem[]
  electives: CourseItem[]
  chosenElectiveId: string | null
}

/**
 * Allows eligible BIS Year 4 Term 1 students to pick their course elective
 * while showing mandatory courses in a unified Sanad panel.
 */
export function ElectiveChoice({
  compact = false,
  fallbackCourses = [],
}: {
  compact?: boolean
  /** Shown for students who are not eligible for elective selection (their enrolled courses). */
  fallbackCourses?: Array<{ id: string; courseName: string; courseCode?: string | null }>
}) {
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const [data, setData] = useState<ElectivesData | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)

  const load = async () => {
    try {
      const res = await fetch('/api/student/electives', { credentials: 'include', cache: 'no-store' })
      if (!res.ok) return
      const json: ElectivesData = await res.json()
      setData(json)
    } catch {
      // silent if unavailable
    }
  }

  useEffect(() => {
    load()
  }, [])

  if (!data) return null

  if (!data.eligible) {
    if (fallbackCourses.length === 0) return null
    return (
      <Card padding={compact ? 'md' : 'lg'} className="border-sanad-silver/70">
        <h3 className="font-kufi text-sm font-bold text-sanad-navy flex items-center gap-2 mb-3">
          <BookOpen size={16} className="text-sanad-blue" />
          <span>{isAr ? 'المقررات' : 'Courses'}</span>
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {fallbackCourses.map((c) => (
            <span key={c.id} className="inline-flex items-center gap-1.5 rounded-full bg-sanad-bg border border-sanad-silver/70 px-2.5 py-1 text-[11px] font-bold text-sanad-navy">
              {c.courseCode && (
                <span dir="ltr" className="font-mono text-[10px] text-sanad-blue">{c.courseCode}</span>
              )}
              <span>{c.courseName}</span>
            </span>
          ))}
        </div>
      </Card>
    )
  }

  // Once an elective is chosen it is locked. Changes go through support.
  const locked = Boolean(data.chosenElectiveId)

  const choose = async (offeringId: string) => {
    if (locked) return
    setBusyId(offeringId)
    setMessage('')
    setIsError(false)
    try {
      const res = await fetch('/api/student/electives', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ offeringId }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setIsError(true)
        setMessage(json.error || (isAr ? 'تعذر حفظ المادة الاختيارية.' : 'Failed to save elective.'))
        return
      }
      setMessage(isAr ? 'تم تسجيل اختيارك بنجاح.' : 'Elective saved.')
      await load()
    } catch {
      setIsError(true)
      setMessage(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      setBusyId(null)
    }
  }

  const title = isAr ? 'المقررات' : 'Courses'
  const compulsory = data.compulsory
  const electives = data.electives

  return (
    <Card padding={compact ? 'md' : 'lg'} className="border-sanad-silver/70">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h3 className="font-kufi text-sm font-bold text-sanad-navy flex items-center gap-2">
          <BookOpen size={16} className="text-sanad-blue" />
          <span>{title}</span>
        </h3>
        {locked && (
          <span className="text-[11px] text-text-muted inline-flex items-center gap-1">
            <Lock size={12} />
            <span>{isAr ? 'مقفل' : 'Locked'}</span>
          </span>
        )}
      </div>

      {compulsory.length > 0 && (
        <div className="mb-3">
          <p className="text-[11px] font-bold text-text-muted mb-1.5">{isAr ? 'إجبارية' : 'Compulsory'}</p>
          <div className="flex flex-wrap gap-1.5">
            {compulsory.map((c) => (
              <span key={c.id} className="inline-flex items-center gap-1.5 rounded-full bg-sanad-bg border border-sanad-silver/70 px-2.5 py-1 text-[11px] font-bold text-sanad-navy">
                {c.courseCode && (
                  <span dir="ltr" className="font-mono text-[10px] text-sanad-blue">{c.courseCode}</span>
                )}
                <span>{c.nameAr}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {electives.length > 0 && (
        <div>
          <p className="text-[11px] font-bold text-text-muted mb-1.5">
            {isAr ? 'اختيارية (اختر واحدة)' : 'Elective (choose one)'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {electives.map((el) => {
              const selected = Boolean(el.chosen) || data.chosenElectiveId === el.id
              const loading = busyId === el.id
              return (
                <button
                  key={el.id}
                  type="button"
                  disabled={locked || busyId !== null}
                  onClick={() => choose(el.id)}
                  className={cn(
                    'rounded-full border px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 transition-colors',
                    selected
                      ? 'border-sanad-blue bg-sanad-blue-soft text-sanad-blue'
                      : 'border-sanad-silver/70 bg-white text-sanad-navy hover:border-sanad-blue/50',
                    (locked || busyId !== null) && !selected && 'opacity-60'
                  )}
                >
                  {selected && <CheckCircle2 size={12} />}
                  {el.courseCode && (
                    <span dir="ltr" className="font-mono text-[10px] opacity-80">{el.courseCode}</span>
                  )}
                  <span>{loading ? (isAr ? 'جارٍ الحفظ...' : 'Saving...') : el.nameAr}</span>
                </button>
              )
            })}
          </div>
          {locked && (
            <p className="text-[11px] text-text-muted mt-2">
              {isAr
                ? 'تم قفل الاختيار. لو اخترت مادة بالغلط، تواصل مع الدعم لتعديلها.'
                : 'Your choice is locked. If you chose by mistake, contact support.'}
            </p>
          )}
        </div>
      )}

      {message && (
        <p className={cn('mt-2 text-[11px] flex items-center gap-1', isError ? 'text-red-600' : 'text-emerald-700')}>
          {isError ? <AlertCircle size={12} /> : <CheckCircle2 size={12} />}
          <span>{message}</span>
        </p>
      )}
    </Card>
  )
}
