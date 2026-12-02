'use client'
import React, { useEffect, useState } from 'react'
import { Award, CheckCircle2, ClipboardCheck, AlertCircle } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useLanguage } from '@/lib/context/LanguageContext'
import { cn } from '@/lib/utils/cn'

interface PendingExam {
  id: string
  skill: string
  attempts: number
  teacher?: { name: string } | null
  questions: Array<{ question?: string; q?: string; options?: string[]; choices?: string[] }>
}

interface PointsState {
  points: number
  transactions: Array<{ id: string; amount: number; reason: string; createdAt: string }>
  skillsLearned: Array<{ id: string; skill: string; score: number; teacher?: { name: string } | null }>
  skillsTaught: Array<{ id: string; skill: string; status: string; learner?: { name: string } | null }>
  pendingExams: PendingExam[]
}

export function PointsPanel() {
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  const [data, setData] = useState<PointsState | null>(null)
  const [activeExam, setActiveExam] = useState<PendingExam | null>(null)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [submitting, setSubmitting] = useState(false)
  const [examResult, setExamResult] = useState('')
  const [examError, setExamError] = useState('')

  const load = () => {
    fetch('/api/points', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setData(d)
      })
      .catch(() => {})
  }

  useEffect(() => {
    load()
  }, [])

  if (!data) return null

  const submitExam = async () => {
    if (!activeExam) return
    const qLen = activeExam.questions?.length || 0
    const arr = Array.from({ length: qLen }, (_, i) => answers[i])
    if (arr.some((v) => v === undefined)) {
      setExamError(isAr ? 'أجب عن جميع الأسئلة أولًا.' : 'Answer all questions first.')
      return
    }
    setSubmitting(true)
    setExamError('')
    setExamResult('')
    try {
      const res = await fetch(`/api/peers/endorse/${activeExam.id}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ answers: arr }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setExamError(json.error || (isAr ? 'تعذر إرسال الإجابات.' : 'Submission failed.'))
        return
      }
      setExamResult(
        json.passed
          ? isAr
            ? `مبروك! اجتزت التقييم بنسبة ${json.score}% وأضيفت المهارة لملفك.`
            : `Passed with ${json.score}%! Skill endorsed.`
          : isAr
            ? `حصلت على ${json.score}% (مطلوب 70%).`
            : `Scored ${json.score}% (70% needed).`
      )
      load()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <Card padding="lg" className="border-sanad-silver">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-orange-50 text-sanad-orange-dark flex items-center justify-center">
              <Award size={22} />
            </div>
            <div>
              <h3 className="font-kufi text-base sm:text-lg font-bold text-sanad-navy">
                {isAr ? 'رصيد نقاط المهارات والتزكيات' : 'Skill Points & Peer Endorsements'}
              </h3>
              <p className="text-xs text-text-muted">
                {isAr
                  ? 'نقاط مكتسبة من مشاركة المهارات وتعلمها مع زملائك.'
                  : 'Points earned by teaching and mastering skills with peers.'}
              </p>
            </div>
          </div>
          <Badge variant="navy" size="md">
            <span className="tabular-nums">{data.points}</span>{' '}
            <span>{isAr ? 'نقطة' : 'pts'}</span>
          </Badge>
        </div>

        {data.pendingExams.length > 0 && (
          <div className="mt-4 space-y-2">
            <p className="text-xs font-bold text-sanad-orange-dark flex items-center gap-1.5">
              <ClipboardCheck size={14} />
              <span>{isAr ? 'اختبارات تزكية بانتظارك:' : 'Pending Skill Quizzes:'}</span>
            </p>
            {data.pendingExams.map((ex) => (
              <div
                key={ex.id}
                className="rounded-xl bg-orange-50/70 border border-orange-200 px-4 py-3 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-bold text-sanad-navy">{ex.skill}</p>
                  {ex.teacher?.name && (
                    <p className="text-xs text-text-muted">
                      {isAr ? `من ${ex.teacher.name}` : `From ${ex.teacher.name}`}
                    </p>
                  )}
                </div>
                <Button
                  variant="accent"
                  size="sm"
                  onClick={() => {
                    setActiveExam(ex)
                    setAnswers({})
                    setExamResult('')
                    setExamError('')
                  }}
                >
                  {isAr ? 'بدء التقييم' : 'Start Quiz'}
                </Button>
              </div>
            ))}
          </div>
        )}

        {data.skillsLearned.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {data.skillsLearned.map((s) => (
              <Badge key={s.id} variant="emerald">
                <CheckCircle2 size={12} />
                <span>
                  {s.skill} ({s.score}%)
                </span>
              </Badge>
            ))}
          </div>
        )}
      </Card>

      {activeExam && (
        <Modal
          open
          onClose={() => setActiveExam(null)}
          title={isAr ? `تقييم مهارة: ${activeExam.skill}` : `Skill Check: ${activeExam.skill}`}
          footer={
            examResult ? (
              <Button variant="primary" onClick={() => setActiveExam(null)}>
                {isAr ? 'تم' : 'Done'}
              </Button>
            ) : (
              <>
                <Button variant="ghost" onClick={() => setActiveExam(null)}>
                  {isAr ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button variant="primary" isLoading={submitting} onClick={submitExam}>
                  {isAr ? 'إرسال الإجابات' : 'Submit Answers'}
                </Button>
              </>
            )
          }
        >
          <div className="space-y-4">
            {examError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle size={15} />
                <span>{examError}</span>
              </div>
            )}
            {examResult ? (
              <div className="rounded-2xl bg-sanad-blue-soft p-5 text-center font-bold text-sanad-navy">
                {examResult}
              </div>
            ) : (
              (activeExam.questions || []).map((q, qi) => {
                const opts = q.options || q.choices || []
                return (
                  <div key={qi} className="rounded-2xl bg-sanad-bg border border-sanad-silver p-4 space-y-2">
                    <p className="text-sm font-bold text-sanad-navy">
                      {qi + 1}. {q.question || q.q}
                    </p>
                    <div className="space-y-1.5">
                      {opts.map((opt, oi) => (
                        <button
                          key={oi}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [qi]: oi }))}
                          className={cn(
                            'w-full text-start rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all',
                            answers[qi] === oi
                              ? 'border-sanad-blue bg-sanad-blue text-white'
                              : 'border-sanad-silver bg-white text-sanad-navy hover:border-sanad-blue/50'
                          )}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
