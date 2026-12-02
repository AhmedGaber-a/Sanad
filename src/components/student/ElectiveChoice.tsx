'use client'
import React, { useEffect, useState } from 'react'
import { BookOpen, CheckCircle2, Lock, Sparkles, AlertCircle } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { useLanguage } from '@/lib/context/LanguageContext'
import { cn } from '@/lib/utils/cn'

interface CourseItem {
  id: string
  nameAr: string
  nameEn?: string | null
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
export function ElectiveChoice() {
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const [data, setData] = useState<ElectivesData | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)

  const load = async () => {
    try {
      const res = await fetch('/api/student/electives', {
        credentials: 'include',
        cache: 'no-store',
      })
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

  if (!data || !data.eligible) return null

  const choose = async (offeringId: string) => {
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
      setIsError(false)
      setMessage(
        isAr
          ? 'تم تسجيل اختيارك بنجاح، وستظهر مشروعات هذا المقرر ضمن مشروعاتك.'
          : 'Elective saved! Matching practical projects are now unlocked.'
      )
      await load()
    } catch {
      setIsError(true)
      setMessage(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Card padding="lg" className="border-sanad-blue/25 bg-gradient-to-br from-white to-sanad-blue-soft/30">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-sanad-blue-soft text-sanad-blue flex items-center justify-center shrink-0">
            <BookOpen size={22} />
          </div>
          <div>
            <h2 className="font-kufi text-lg font-bold text-sanad-navy">
              {isAr ? 'تسجيل المقررات — الفرقة الرابعة (BIS)' : 'Course Selection — Year 4 (BIS)'}
            </h2>
            <p className="text-xs text-text-muted mt-0.5">
              {isAr
                ? 'المواد الإجبارية مفعّلة تلقائيًا، واختر مادة واحدة من المواد الاختيارية.'
                : 'Compulsory courses are active automatically; select one elective below.'}
            </p>
          </div>
        </div>
        <Badge variant="orange">
          <Sparkles size={13} />
          <span>{isAr ? 'الفصل الدراسي الأول' : 'Term 1'}</span>
        </Badge>
      </div>

      {data.compulsory.length > 0 && (
        <div className="mb-6">
          <p className="text-xs font-bold text-text-muted mb-2.5 flex items-center gap-1.5">
            <Lock size={13} className="text-sanad-navy" />
            <span>{isAr ? 'المقررات الإجبارية:' : 'Compulsory Courses:'}</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {data.compulsory.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-sanad-silver/80 bg-white px-3.5 py-2.5 text-xs"
              >
                <p className="font-bold text-sanad-navy truncate">{c.nameAr}</p>
                {c.doctorName && (
                  <p className="text-[11px] text-text-muted mt-0.5 truncate">{c.doctorName}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <p className="text-xs font-bold text-text-muted mb-2.5">
          {isAr ? 'اختر مقررًا اختياريًا واحدًا:' : 'Choose one elective course:'}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {data.electives.map((el) => {
            const selected = Boolean(el.chosen) || data.chosenElectiveId === el.id
            const loading = busyId === el.id
            return (
              <button
                key={el.id}
                type="button"
                disabled={busyId !== null}
                onClick={() => choose(el.id)}
                className={cn(
                  'rounded-2xl border p-4 text-start transition-all flex items-center justify-between gap-3',
                  selected
                    ? 'border-sanad-blue bg-white ring-2 ring-sanad-blue/25 shadow-sm'
                    : 'border-sanad-silver bg-white/80 hover:border-sanad-blue/50 hover:bg-white'
                )}
              >
                <div className="min-w-0">
                  <p className="font-kufi text-sm font-bold text-sanad-navy truncate">
                    {el.nameAr}
                  </p>
                  <p className="text-xs text-text-muted mt-0.5 truncate">
                    {el.doctorName || (isAr ? 'عضو هيئة التدريس' : 'Course Instructor')}
                  </p>
                </div>
                <div className="shrink-0">
                  {loading ? (
                    <span className="text-xs font-semibold text-sanad-blue">
                      {isAr ? 'جارٍ الحفظ...' : 'Saving...'}
                    </span>
                  ) : selected ? (
                    <Badge variant="emerald">
                      <CheckCircle2 size={13} />
                      <span>{isAr ? 'مُختار' : 'Selected'}</span>
                    </Badge>
                  ) : (
                    <span className="text-xs font-bold text-sanad-blue">
                      {isAr ? 'اختيار' : 'Select'}
                    </span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {message && (
        <div
          className={cn(
            'mt-4 rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center gap-2 border',
            isError
              ? 'bg-rose-50 text-rose-700 border-rose-200'
              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
          )}
        >
          {isError ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
          <span>{message}</span>
        </div>
      )}
    </Card>
  )
}
