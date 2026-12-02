'use client'
import React, { useEffect, useState } from 'react'
import { BookOpen, Clock, CheckCircle2, AlertCircle } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { LoadingState } from '@/components/ui/StateDisplay'
import { useLanguage } from '@/lib/context/LanguageContext'
import { cn } from '@/lib/utils/cn'

const DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

interface LearnModalProps {
  teacherId: string
  teacherName: string
  onClose: () => void
}

interface TeacherSchedule {
  skills: string[]
  slots: Array<{ dayOfWeek: number; hour: number }>
  maxLearners: number
  groups: Array<{ skill: string; dayOfWeek: number; hour: number; taken: number; mine: boolean }>
}

export function LearnModal({ teacherId, teacherName, onClose }: LearnModalProps) {
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const days = isAr ? DAYS_AR : DAYS_EN

  const [data, setData] = useState<TeacherSchedule | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedSkill, setSelectedSkill] = useState('')
  const [selectedSlot, setSelectedSlot] = useState<{ dayOfWeek: number; hour: number } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    setLoading(true)
    fetch(`/api/learning/teachers/${teacherId}`, { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setData(d)
          if (Array.isArray(d.skills) && d.skills.length > 0) {
            setSelectedSkill(d.skills[0])
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [teacherId])

  const submitRequest = async () => {
    if (!selectedSkill || !selectedSlot) return
    setSubmitting(true)
    setError('')
    setSuccess('')
    try {
      const res = await fetch('/api/learning/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          teacherId,
          skill: selectedSkill,
          dayOfWeek: selectedSlot.dayOfWeek,
          hour: selectedSlot.hour,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(json.error || (isAr ? 'تعذر إرسال طلب التعلم.' : 'Could not send request.'))
        return
      }
      setSuccess(
        isAr
          ? 'تم إرسال طلب التعلم بنجاح! ستظهر الجلسة في صندوق تبادل المهارات.'
          : 'Learning request sent! Track it from your Skill Exchange inbox.'
      )
    } catch {
      setError(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isAr ? `طلب تعلم مهارة من ${teacherName}` : `Request Skill Session with ${teacherName}`}
      subtitle={
        isAr
          ? 'اختر المهارة والموعد المناسب من جدول تفرغ زميلك.'
          : 'Pick a skill and available weekly slot.'
      }
      icon={<BookOpen size={20} />}
      footer={
        !loading &&
        data &&
        data.skills.length > 0 &&
        data.slots.length > 0 && !success ? (
          <>
            <Button variant="ghost" onClick={onClose}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button
              variant="primary"
              disabled={!selectedSkill || !selectedSlot}
              isLoading={submitting}
              onClick={submitRequest}
            >
              {isAr ? 'إرسال طلب التعلم' : 'Send Learning Request'}
            </Button>
          </>
        ) : (
          <Button variant="primary" onClick={onClose}>
            {isAr ? 'إغلاق' : 'Close'}
          </Button>
        )
      }
    >
      {loading ? (
        <LoadingState label={isAr ? 'جارٍ تحميل المواعيد...' : 'Loading schedule...'} />
      ) : !data || data.skills.length === 0 ? (
        <p className="text-sm text-text-muted text-center py-8">
          {isAr ? 'لم يضف هذا الزميل مهارات متاحة للتبادل بعد.' : 'No skills listed yet.'}
        </p>
      ) : data.slots.length === 0 ? (
        <p className="text-sm text-text-muted text-center py-8">
          {isAr
            ? 'لم يحدّد هذا الزميل أوقات تفرغ أسبوعية بعد.'
            : 'This peer has not configured available hours yet.'}
        </p>
      ) : (
        <div className="space-y-5">
          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-700 flex items-center gap-2">
              <CheckCircle2 size={15} />
              <span>{success}</span>
            </div>
          )}

          <div>
            <p className="text-xs font-bold text-sanad-navy mb-2">
              {isAr ? '١. اختر المهارة:' : '1. Choose a skill:'}
            </p>
            <div className="flex flex-wrap gap-2">
              {data.skills.map((sk) => (
                <button
                  key={sk}
                  type="button"
                  onClick={() => setSelectedSkill(sk)}
                  className={cn(
                    'rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all',
                    selectedSkill === sk
                      ? 'border-sanad-blue bg-sanad-blue text-white'
                      : 'border-sanad-silver bg-white text-sanad-navy hover:border-sanad-blue/50'
                  )}
                >
                  {sk}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-bold text-sanad-navy mb-2">
              {isAr ? '٢. اختر موعدًا متاحًا:' : '2. Choose an available time:'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {data.slots.map((slot) => {
                const group = data.groups.find(
                  (g) =>
                    g.skill === selectedSkill &&
                    g.dayOfWeek === slot.dayOfWeek &&
                    g.hour === slot.hour
                )
                const isSelected =
                  selectedSlot?.dayOfWeek === slot.dayOfWeek && selectedSlot?.hour === slot.hour
                const isFull = group ? group.taken >= data.maxLearners : false
                return (
                  <button
                    key={`${slot.dayOfWeek}-${slot.hour}`}
                    type="button"
                    disabled={isFull || group?.mine}
                    onClick={() => setSelectedSlot(slot)}
                    className={cn(
                      'rounded-xl border px-3.5 py-2.5 text-start flex items-center justify-between transition-all text-xs',
                      isSelected
                        ? 'border-sanad-blue bg-sanad-blue-soft text-sanad-navy ring-2 ring-sanad-blue/20'
                        : 'border-sanad-silver bg-white text-sanad-navy hover:border-sanad-blue/40',
                      (isFull || group?.mine) && 'opacity-50 cursor-not-allowed'
                    )}
                  >
                    <span className="flex items-center gap-1.5 font-bold">
                      <Clock size={14} className="text-sanad-blue" />
                      {days[slot.dayOfWeek]} — {slot.hour}:00
                    </span>
                    {group?.mine ? (
                      <Badge variant="emerald">{isAr ? 'مسجل' : 'Joined'}</Badge>
                    ) : group ? (
                      <Badge variant="silver">
                        {group.taken}/{data.maxLearners}
                      </Badge>
                    ) : null}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
