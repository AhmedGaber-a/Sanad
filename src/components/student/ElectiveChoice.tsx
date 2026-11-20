'use client'
// Term-1 course panel on the student profile: compulsory courses (auto-enrolled) and one elective to choose.
import React, { useEffect, useState } from 'react'
import { BookOpen, CheckCircle2, Lock, Sparkles } from 'lucide-react'

type Course = { id: string; nameAr: string; nameEn: string | null; doctorName: string | null }
type Elective = Course & { chosen: boolean }
type State = {
  eligible: boolean
  compulsory: Course[]
  electives: Elective[]
  chosenElectiveId: string | null
}

const EMPTY: State = { eligible: false, compulsory: [], electives: [], chosenElectiveId: null }

export function ElectiveChoice() {
  const [state, setState] = useState<State>(EMPTY)
  const [selected, setSelected] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    try {
      const res = await fetch('/api/student/electives', { credentials: 'include' })
      if (res.ok) setState(await res.json())
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  if (loading || !state.eligible) return null

  const locked = state.chosenElectiveId !== null
  const chosenName = state.electives.find((e) => e.chosen)?.nameAr

  const submit = async () => {
    if (!selected) return
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/student/electives', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ offeringId: selected }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'تعذر حفظ الاختيار، حاول مرة أخرى')
        return
      }
      setSelected(null)
      await load()
    } finally {
      setSaving(false)
    }
  }

  return (
    <section dir="rtl" className="rounded-3xl border border-slate-100 bg-white p-6 md:p-8 shadow-sm">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-text-primary">مواد الترم الأول</h2>
          <p className="mt-1 text-sm text-text-muted">سنة رابعة · نظم معلومات الأعمال · 2026-2027</p>
        </div>
        {locked ? (
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
            <CheckCircle2 size={14} /> تم تأكيد الاختيار
          </span>
        ) : (
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-orange/10 px-3 py-1 text-xs font-bold text-brand-orange ring-1 ring-brand-orange/30">
            <Sparkles size={14} /> اختيار مطلوب
          </span>
        )}
      </header>

      {/* Compulsory */}
      <div className="mt-7">
        <div className="mb-3 flex items-center gap-2 text-sm font-bold text-text-primary">
          <Lock size={15} className="text-text-muted" />
          مواد إجبارية
          <span className="text-xs font-semibold text-text-muted">· مسجلة تلقائياً</span>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {state.compulsory.map((c) => (
            <li
              key={c.id}
              className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-bg-cream/60 p-4"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-navy text-white">
                <BookOpen size={18} />
              </span>
              <div className="min-w-0">
                <p className="truncate font-bold text-text-primary">{c.nameAr}</p>
                <p className="truncate text-xs text-text-muted">{c.doctorName ? `د. ${c.doctorName}` : 'بدون دكتور حتى الآن'}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Electives */}
      <div className="mt-8">
        <div className="mb-3 flex items-center gap-2 text-sm font-bold text-text-primary">
          <Sparkles size={15} className="text-brand-orange" />
          {locked ? 'المادة الاختيارية التي اخترتها' : 'اختر مادة اختيارية واحدة'}
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {state.electives.map((e) => {
            const isChosen = e.chosen
            const isSelected = selected === e.id
            const dimmed = locked && !isChosen
            return (
              <li key={e.id}>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => setSelected(e.id)}
                  aria-pressed={isChosen || isSelected}
                  className={[
                    'flex w-full items-center gap-3 rounded-2xl border p-4 text-start transition',
                    isChosen
                      ? 'border-emerald-300 bg-emerald-50/70 ring-2 ring-emerald-200'
                      : isSelected
                        ? 'border-brand-orange bg-brand-orange/5 ring-2 ring-brand-orange/30'
                        : 'border-slate-200 bg-white hover:border-brand-orange/50 hover:shadow-md',
                    dimmed ? 'opacity-50' : '',
                    locked ? 'cursor-default' : 'cursor-pointer',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'grid h-10 w-10 shrink-0 place-items-center rounded-xl',
                      isChosen ? 'bg-emerald-500 text-white' : isSelected ? 'bg-brand-orange text-white' : 'bg-slate-100 text-text-muted',
                    ].join(' ')}
                  >
                    <BookOpen size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-text-primary">{e.nameAr}</span>
                    <span className="block text-xs text-text-muted">
                      {isChosen ? 'مسجلة لك هذا الترم' : e.doctorName ? `د. ${e.doctorName}` : 'اختيارية'}
                    </span>
                  </span>
                  {(isChosen || isSelected) && (
                    <CheckCircle2 size={20} className={isChosen ? 'text-emerald-600' : 'text-brand-orange'} />
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      {/* Footer */}
      {!locked ? (
        <div className="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-text-muted">بعد التأكيد لا يمكن تغيير المادة الاختيارية.</p>
          <button
            type="button"
            onClick={submit}
            disabled={!selected || saving}
            className="rounded-xl bg-brand-orange px-6 py-3 text-sm font-bold text-white shadow-md transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? 'جارٍ الحفظ...' : 'تأكيد اختيار المادة'}
          </button>
        </div>
      ) : (
        chosenName && (
          <p className="mt-6 border-t border-slate-100 pt-5 text-sm text-text-muted">
            تم تسجيلك في <span className="font-bold text-text-primary">{chosenName}</span>.
          </p>
        )
      )}
      {error && <p className="mt-3 text-sm font-semibold text-red-600">{error}</p>}
    </section>
  )
}
