'use client'
// Shows the student's term-1 courses: two compulsory (auto-enrolled) and one elective to choose.
import React, { useEffect, useState } from 'react'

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
        setError(data.error || 'تعذر حفظ الاختيار')
        return
      }
      await load()
    } finally {
      setSaving(false)
    }
  }

  return (
    <section dir="rtl" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold text-slate-900">مواد الترم الأول</h2>

      <h3 className="mt-4 text-sm font-semibold text-slate-600">مواد إجبارية (مسجلة تلقائياً)</h3>
      <ul className="mt-2 space-y-2">
        {state.compulsory.map((c) => (
          <li key={c.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
            <span>{c.nameAr}</span>
            <span className="text-xs text-slate-500">{c.doctorName ? `د. ${c.doctorName}` : ''}</span>
          </li>
        ))}
      </ul>

      <h3 className="mt-5 text-sm font-semibold text-slate-600">
        {locked ? 'المادة الاختيارية التي اخترتها' : 'اختر مادة اختيارية واحدة'}
      </h3>
      <ul className="mt-2 space-y-2">
        {state.electives.map((e) => {
          const isChosen = e.chosen
          return (
            <li key={e.id}>
              <label
                className={`flex items-center gap-3 rounded-lg border px-3 py-2 text-sm ${
                  isChosen ? 'border-orange-400 bg-orange-50' : 'border-slate-200'
                } ${locked && !isChosen ? 'opacity-50' : 'cursor-pointer'}`}
              >
                <input
                  type="radio"
                  name="elective"
                  value={e.id}
                  disabled={locked}
                  checked={isChosen || selected === e.id}
                  onChange={() => setSelected(e.id)}
                />
                <span>{e.nameAr}</span>
              </label>
            </li>
          )
        })}
      </ul>

      {!locked && (
        <button
          type="button"
          onClick={submit}
          disabled={!selected || saving}
          className="mt-4 rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {saving ? 'جارٍ الحفظ...' : 'تأكيد الاختيار'}
        </button>
      )}
      {!locked && <p className="mt-2 text-xs text-slate-500">لا يمكن تغيير الاختيار بعد التأكيد.</p>}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </section>
  )
}
