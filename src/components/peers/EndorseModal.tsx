'use client'
import React, { useState } from 'react'
import { Award, CheckCircle2, AlertCircle } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'
import { cn } from '@/lib/utils/cn'

interface EndorseModalProps {
  learnerId: string
  learnerName: string
  onClose: () => void
}

export function EndorseModal({ learnerId, learnerName, onClose }: EndorseModalProps) {
  const { user } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  const mySkills = Array.from(new Set([...(user?.skills || []), ...(user?.extraSkills || [])]))
  const [skill, setSkill] = useState(mySkills[0] || '')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const handleEndorse = async () => {
    if (!skill) return
    setSending(true)
    setError('')
    try {
      const res = await fetch('/api/peers/endorse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ learnerId, skill }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(json.error || (isAr ? 'تعذر إرسال التزكية.' : 'Could not send endorsement.'))
        return
      }
      setDone(true)
    } catch {
      setError(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isAr ? `تزكية مهارة لـ ${learnerName}` : `Endorse Skill for ${learnerName}`}
      icon={<Award size={20} />}
      footer={
        done ? (
          <Button variant="primary" onClick={onClose}>
            {isAr ? 'إغلاق' : 'Close'}
          </Button>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button
              variant="primary"
              disabled={!skill}
              isLoading={sending}
              onClick={handleEndorse}
            >
              {isAr ? 'إرسال التزكية والاختبار' : 'Send Skill Check'}
            </Button>
          </>
        )
      }
    >
      {done ? (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-3 text-sm text-emerald-800">
          <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
          <span>
            {isAr
              ? `تم إرسال تقييم مهارة "${skill}" إلى ${learnerName}.`
              : `Skill check for "${skill}" sent to ${learnerName}.`}
          </span>
        </div>
      ) : mySkills.length === 0 ? (
        <p className="text-sm text-text-muted py-4">
          {isAr
            ? 'أضف مهارات إلى ملفك الشخصي أولًا لتتمكن من تعليمها وتزكية زملائك بها.'
            : 'Add skills to your profile first before endorsing peers.'}
        </p>
      ) : (
        <div className="space-y-4">
          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}
          <p className="text-xs text-text-muted">
            {isAr
              ? 'اختر المهارة التي شاركتها مع زميلك لإرسال اختبار التأكيد السريع له:'
              : 'Select the skill you taught this peer:'}
          </p>
          <div className="flex flex-wrap gap-2">
            {mySkills.map((sk) => (
              <button
                key={sk}
                type="button"
                onClick={() => setSkill(sk)}
                className={cn(
                  'rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all',
                  skill === sk
                    ? 'border-sanad-blue bg-sanad-blue text-white'
                    : 'border-sanad-silver bg-white text-sanad-navy hover:border-sanad-blue/50'
                )}
              >
                {sk}
              </button>
            ))}
          </div>
        </div>
      )}
    </Modal>
  )
}
