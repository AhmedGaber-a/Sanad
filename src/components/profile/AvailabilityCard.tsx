'use client'
import React, { useEffect, useState } from 'react'
import { CalendarClock, CheckCircle2, Save } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { useLanguage } from '@/lib/context/LanguageContext'
import { cn } from '@/lib/utils/cn'

const DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const HOURS = [10, 12, 14, 16, 18, 20, 21]

function formatHour(h: number, isAr: boolean) {
  const period = h >= 12 ? (isAr ? 'م' : 'PM') : isAr ? 'ص' : 'AM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${hour12}:00 ${period}`
}

export function AvailabilityCard() {
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const days = isAr ? DAYS_AR : DAYS_EN

  const [slots, setSlots] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState('')

  useEffect(() => {
    fetch('/api/learning/availability', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.slots)) {
          setSlots(new Set(d.slots.map((s: { dayOfWeek: number; hour: number }) => `${s.dayOfWeek}-${s.hour}`)))
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const toggleSlot = (dayOfWeek: number, hour: number) => {
    const key = `${dayOfWeek}-${hour}`
    setSavedMsg('')
    setSlots((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const handleSave = async () => {
    setSaving(true)
    setSavedMsg('')
    try {
      const payload = Array.from(slots).map((k) => {
        const [d, h] = k.split('-').map(Number)
        return { dayOfWeek: d, hour: h }
      })
      const res = await fetch('/api/learning/availability', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ slots: payload }),
      })
      if (res.ok) {
        setSavedMsg(isAr ? 'تم حفظ جدول التفرغ بنجاح.' : 'Availability saved.')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card padding="md">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sanad-blue-soft text-sanad-blue flex items-center justify-center shrink-0">
            <CalendarClock size={20} />
          </div>
          <div>
            <h3 className="font-kufi text-base font-bold text-sanad-navy">
              {isAr ? 'جدول التفرغ لتبادل المهارات' : 'Weekly Availability for Skill Exchange'}
            </h3>
            <p className="text-xs text-text-muted">
              {isAr
                ? 'حدّد الأوقات المتاحة لديك لمشاركة مهاراتك مع زملائك.'
                : 'Select weekly slots when you are available to host peer sessions.'}
            </p>
          </div>
        </div>
        <Button variant="primary" size="sm" isLoading={saving} onClick={handleSave}>
          <Save size={14} />
          <span>{isAr ? 'حفظ المواعيد' : 'Save Schedule'}</span>
        </Button>
      </div>

      {loading ? (
        <div className="h-32 rounded-2xl bg-sanad-bg animate-pulse" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-separate border-spacing-1.5">
            <thead>
              <tr>
                <th className="text-start text-text-muted font-semibold px-2 py-1">
                  {isAr ? 'الوقت' : 'Time'}
                </th>
                {days.map((d) => (
                  <th key={d} className="text-center font-bold text-sanad-navy px-2 py-1">
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {HOURS.map((h) => (
                <tr key={h}>
                  <td className="font-semibold text-text-muted whitespace-nowrap px-2">
                    {formatHour(h, isAr)}
                  </td>
                  {days.map((_, dayIdx) => {
                    const active = slots.has(`${dayIdx}-${h}`)
                    return (
                      <td key={dayIdx}>
                        <button
                          type="button"
                          onClick={() => toggleSlot(dayIdx, h)}
                          aria-pressed={active}
                          className={cn(
                            'w-full h-8 rounded-lg border text-[11px] font-bold transition-all',
                            active
                              ? 'border-sanad-blue bg-sanad-blue text-white shadow-sm'
                              : 'border-sanad-silver bg-white text-slate-400 hover:border-sanad-blue/50'
                          )}
                        >
                          {active ? '✓' : '—'}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {savedMsg && (
        <p className="mt-3 text-xs text-emerald-700 font-semibold flex items-center gap-1.5">
          <CheckCircle2 size={14} />
          <span>{savedMsg}</span>
        </p>
      )}
    </Card>
  )
}
