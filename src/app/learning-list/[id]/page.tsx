'use client'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  PlayCircle,
  AlertTriangle,
  Sparkles,
  RotateCcw,
  ShieldAlert,
  Calendar,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { LoadingState, ErrorState } from '@/components/ui/StateDisplay'
import { useAuth } from '@/lib/context/AuthContext'
import { cn } from '@/lib/utils/cn'

interface LessonItem {
  id: string
  order: number
  title: string
  videoUrl: string
  youtubeVideoId: string | null
  isExternal: boolean
  durationLabel: string | null
  description?: string | null
  attachmentUrl?: string | null
  attachmentName?: string | null
  unlocked: boolean
  passed: boolean
  bestScore: number | null
  attemptsCount: number
  cheatingLockCount: number
  isLocked: boolean
}

interface ResourceMeta {
  id: string
  title: string
  description: string
  courseCode: string | null
  resourceType: string
  resourceUrl: string
}

interface QuizQuestion {
  id: string
  type?: 'MCQ' | 'ESSAY'
  question: string
  options: string[]
  correctIndex: number
}

export default function LearningResourcePlayerPage() {
  const params = useParams<{ id: string }>()
  const { isAuthenticated } = useAuth()

  const [resource, setResource] = useState<ResourceMeta | null>(null)
  const [lessons, setLessons] = useState<LessonItem[]>([])
  const [enrolled, setEnrolled] = useState(false)
  const [starting, setStarting] = useState(false)
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Quiz & anti-cheat state
  const [quizLoading, setQuizLoading] = useState(false)
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [essayAnswers, setEssayAnswers] = useState<Record<string, string>>({})
  const [examActive, setExamActive] = useState(false)
  const [examResult, setExamResult] = useState<{
    scorePercent: number
    passed: boolean
    message: string
  } | null>(null)
  const [cheatWarning, setCheatWarning] = useState('')
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [lessonsPerDay, setLessonsPerDay] = useState(1)
  const [suggestions, setSuggestions] = useState<Array<{ id: string; content: string; studentName: string; createdAt: string }>>([])
  const [suggestionInput, setSuggestionInput] = useState('')
  const [suggestionSending, setSuggestionSending] = useState(false)
  const [suggestionError, setSuggestionError] = useState('')
  const examActiveRef = useRef(false)
  const activeLessonRef = useRef<string | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/learning-list/${params.id}`, {
        credentials: 'include',
        cache: 'no-store',
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'تعذر تحميل المورد التعليمي')
      setResource(data.resource)
      setEnrolled(Boolean(data.enrolled))
      const list: LessonItem[] = Array.isArray(data.lessons) ? data.lessons : []
      setLessons(list)
      setActiveLessonId((prev) => prev || list[0]?.id || null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'حدث خطأ غير متوقع')
    } finally {
      setLoading(false)
    }
  }, [params.id])

  useEffect(() => {
    if (!activeLessonId) {
      setSuggestions([])
      return
    }
    fetch(`/api/learning-list/lessons/${activeLessonId}/suggestions`, {
      credentials: 'include',
      cache: 'no-store',
    })
      .then((r) => r.json())
      .then((d) => setSuggestions(Array.isArray(d.items) ? d.items : []))
      .catch(() => setSuggestions([]))
  }, [activeLessonId])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const activeLesson = lessons.find((l) => l.id === activeLessonId) || lessons[0] || null

  useEffect(() => {
    examActiveRef.current = examActive
    activeLessonRef.current = activeLesson?.id ?? null
  }, [examActive, activeLesson])

  // Anti-cheat focus / tab switch detection during active exam
  useEffect(() => {
    const handleLeave = async () => {
      if (!examActiveRef.current || !activeLessonRef.current) return
      examActiveRef.current = false
      setExamActive(false)
      setQuestions([])
      try {
        const res = await fetch(`/api/learning-list/lessons/${activeLessonRef.current}/quiz`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ cheatingViolation: true }),
        })
        const data = await res.json().catch(() => ({}))
        setCheatWarning(
          data.message || 'تم إغلاق الامتحان لأنك خرجت من صفحة الموقع أثناء الامتحان.'
        )
        await loadData()
      } catch {
        setCheatWarning('تم إغلاق الامتحان بسبب مغادرة الصفحة.')
      }
    }

    const onVis = () => {
      if (document.hidden) void handleLeave()
    }
    const onBlur = () => {
      void handleLeave()
    }

    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('blur', onBlur)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('blur', onBlur)
    }
  }, [loadData])

  const startExam = async () => {
    if (!activeLesson || !isAuthenticated) return
    setQuizLoading(true)
    setExamResult(null)
    setCheatWarning('')
    setAnswers({})
    setEssayAnswers({})
    try {
      const res = await fetch(`/api/learning-list/lessons/${activeLesson.id}/quiz`, {
        method: 'POST',
        credentials: 'include',
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'تعذر بدء الامتحان')
      setQuestions(Array.isArray(data.questions) ? data.questions : [])
      setExamActive(true)
      try {
        await document.documentElement.requestFullscreen?.()
      } catch {}
    } catch (e) {
      setCheatWarning(e instanceof Error ? e.message : 'تعذر بدء الامتحان')
    } finally {
      setQuizLoading(false)
    }
  }

  const submitExam = async () => {
    if (!activeLesson || questions.length === 0) return
    let earned = 0
    for (const q of questions) {
      if (q.type === 'ESSAY') {
        const txt = (essayAnswers[q.id] || '').trim()
        if (txt.length >= 25) earned += 1
      } else if (answers[q.id] === q.correctIndex) {
        earned += 1
      }
    }
    const scorePercent = Math.round((earned / questions.length) * 100)
    setExamActive(false)
    examActiveRef.current = false
    try {
      if (document.fullscreenElement) await document.exitFullscreen?.()
    } catch {}
    try {
      const res = await fetch(`/api/learning-list/lessons/${activeLesson.id}/quiz`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ scorePercent }),
      })
      const data = await res.json().catch(() => ({}))
      setExamResult({
        scorePercent,
        passed: Boolean(data.passed),
        message: data.message || '',
      })
      await loadData()
    } catch {
      setCheatWarning('تعذر حفظ نتيجة الامتحان')
    }
  }

  return (
    <AppLayout>
      <div className="bg-sanad-bg min-h-[82vh] py-8">
        <div className="section-container space-y-6">
          <Link
            href="/learning-list"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-sanad-navy hover:text-sanad-orange"
          >
            <ArrowRight size={16} />
            <span>العودة إلى قائمة التعلم</span>
          </Link>

          {loading ? (
            <LoadingState label="جارٍ تحميل الدروس والمشغّل..." />
          ) : error || !resource ? (
            <ErrorState title={error || 'المورد غير متاح'} onRetry={loadData} />
          ) : !enrolled ? (
            <Card padding="lg" className="max-w-3xl mx-auto space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="font-kufi text-xl sm:text-2xl font-bold text-sanad-navy">
                  {resource.title}
                </h1>
                {resource.courseCode && <Badge variant="navy">{resource.courseCode}</Badge>}
              </div>
              <p className="text-sm text-text-body leading-relaxed">{resource.description}</p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button
                  variant="accent"
                  isLoading={starting}
                  onClick={async () => {
                    if (!isAuthenticated) {
                      window.location.href = '/auth/login'
                      return
                    }
                    setStarting(true)
                    try {
                      await fetch('/api/learning-list/my', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        credentials: 'include',
                        body: JSON.stringify({ resourceId: resource.id }),
                      })
                      setEnrolled(true)
                    } finally {
                      setStarting(false)
                    }
                  }}
                >
                  <PlayCircle size={17} />
                  <span>ابدأ التعلم الآن</span>
                </Button>
                <span className="text-xs text-text-muted">
                  عدد الدروس: {lessons.length} • يمكنك الاطلاع هنا أو البدء في المسار والامتحانات
                </span>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Video Player & Exam Column */}
              <div className="lg:col-span-8 space-y-5">
                <Card padding="lg" className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h1 className="font-kufi text-xl sm:text-2xl font-bold text-sanad-navy">
                      {activeLesson?.title || resource.title}
                    </h1>
                    {resource.courseCode && (
                      <Badge variant="navy">{resource.courseCode}</Badge>
                    )}
                  </div>

                  {activeLesson && (
                    <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black border border-sanad-silver">
                      {activeLesson.youtubeVideoId ? (
                        <iframe
                          src={
                            activeLesson.youtubeVideoId.startsWith('playlist:')
                              ? `https://www.youtube-nocookie.com/embed/videoseries?list=${activeLesson.youtubeVideoId.replace('playlist:', '')}&rel=0&modestbranding=1`
                              : `https://www.youtube-nocookie.com/embed/${activeLesson.youtubeVideoId}?rel=0&modestbranding=1`
                          }
                          title={activeLesson.title}
                          className="w-full h-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      ) : (
                        <video
                          src={activeLesson.videoUrl}
                          controls
                          controlsList="nodownload"
                          className="w-full h-full"
                        />
                      )}
                    </div>
                  )}

                  <p className="text-sm text-text-body leading-relaxed">
                    {activeLesson?.description || resource.description}
                  </p>
                  {activeLesson?.attachmentUrl && (
                    <a
                      href={activeLesson.attachmentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-sanad-bg border border-sanad-silver text-xs font-semibold text-sanad-navy hover:border-sanad-orange transition-colors"
                    >
                      <span>📎</span>
                      <span>{activeLesson.attachmentName || 'تحميل الملف المرفق'}</span>
                    </a>
                  )}
                </Card>

                {/* Student Suggestions under the lesson */}
                {activeLesson && (
                  <Card padding="lg" className="space-y-4">
                    <h2 className="font-kufi text-base sm:text-lg font-bold text-sanad-navy">
                      اقتراحات الطلاب على هذا الدرس
                    </h2>
                    {isAuthenticated ? (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={suggestionInput}
                          onChange={(e) => setSuggestionInput(e.target.value)}
                          placeholder="اكتب اقتراحك أو ملاحظتك على هذا الدرس..."
                          className="flex-1 px-3.5 py-2.5 rounded-xl border border-sanad-silver bg-sanad-bg text-sm text-sanad-navy focus:outline-none focus:border-sanad-orange"
                        />
                        <Button
                          variant="primary"
                          isLoading={suggestionSending}
                          onClick={async () => {
                            if (!suggestionInput.trim() || !activeLesson) return
                            setSuggestionSending(true)
                            setSuggestionError('')
                            try {
                              const res = await fetch(`/api/learning-list/lessons/${activeLesson.id}/suggestions`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                credentials: 'include',
                                body: JSON.stringify({ content: suggestionInput.trim() }),
                              })
                              const data = await res.json().catch(() => ({}))
                              if (!res.ok) throw new Error(data.error || 'تعذر إرسال الاقتراح')
                              if (data.item) setSuggestions((prev) => [data.item, ...prev])
                              setSuggestionInput('')
                            } catch (err) {
                              setSuggestionError(err instanceof Error ? err.message : 'تعذر إرسال الاقتراح')
                            } finally {
                              setSuggestionSending(false)
                            }
                          }}
                        >
                          إرسال الاقتراح
                        </Button>
                      </div>
                    ) : (
                      <p className="text-xs text-text-muted">سجل الدخول لإضافة اقتراح على هذا الدرس.</p>
                    )}
                    {suggestionError && <p className="text-xs text-rose-600">{suggestionError}</p>}
                    {suggestions.length === 0 ? (
                      <p className="text-xs text-text-muted">لا توجد اقتراحات على هذا الدرس حتى الآن.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {suggestions.map((s) => (
                          <div key={s.id} className="rounded-xl bg-sanad-bg border border-sanad-silver p-3 text-sm">
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="font-semibold text-sanad-navy text-xs">{s.studentName}</span>
                              <span className="text-[11px] text-text-muted">
                                {new Date(s.createdAt).toLocaleDateString('ar-EG')}
                              </span>
                            </div>
                            <p className="text-text-body text-xs sm:text-sm leading-relaxed">{s.content}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                )}

                {/* AI Study Roadmap with Start & Expected Finish Date */}
                {lessons.length > 0 && (
                  <Card padding="lg" className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="font-kufi text-base sm:text-lg font-bold text-sanad-navy flex items-center gap-2">
                        <Calendar size={18} className="text-[#0F766E]" />
                        <span>خطة الدراسة الزمنية</span>
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <label className="flex items-center gap-1.5">
                          <span className="text-text-muted">تاريخ البدء:</span>
                          <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="px-2.5 py-1 rounded-lg border border-sanad-silver bg-sanad-bg text-sanad-navy"
                          />
                        </label>
                        <label className="flex items-center gap-1.5">
                          <span className="text-text-muted">دروس/يوم:</span>
                          <select
                            value={lessonsPerDay}
                            onChange={(e) => setLessonsPerDay(Number(e.target.value) || 1)}
                            className="px-2 py-1 rounded-lg border border-sanad-silver bg-sanad-bg text-sanad-navy"
                          >
                            <option value={1}>1 درس</option>
                            <option value={2}>2 درس</option>
                            <option value={3}>3 دروس</option>
                          </select>
                        </label>
                      </div>
                    </div>

                    {(() => {
                      const totalDays = Math.max(1, Math.ceil(lessons.length / lessonsPerDay))
                      const start = new Date(`${startDate}T00:00:00`)
                      const end = new Date(start)
                      end.setDate(start.getDate() + totalDays - 1)
                      const fmt = (d: Date) =>
                        d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })
                      return (
                        <div className="rounded-xl bg-[#EFF7F5] border border-[#BFE3DC] p-3.5 text-xs sm:text-sm text-[#0F766E] font-semibold">
                          إذا بدأت يوم <span className="underline">{fmt(start)}</span> بمعدل {lessonsPerDay} درس يومياً، ستنهي القائمة كاملة ({lessons.length} دروس) يوم{' '}
                          <span className="underline">{fmt(end)}</span>.
                        </div>
                      )
                    })()}
                  </Card>
                )}

                {/* Lesson AI / RAG Exam Card */}
                {activeLesson && (
                  <Card padding="lg" className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="font-kufi text-lg font-bold text-sanad-navy flex items-center gap-2">
                          <Sparkles size={18} className="text-sanad-orange" />
                          <span>امتحان الدرس (شرط فتح الدرس التالي: 70% فأكثر)</span>
                        </h2>
                        <p className="text-xs text-text-muted mt-1">
                          تنبيه: مغادرة صفحة الموقع أثناء الامتحان تُغلق الاختبار فوراً (لديك محاولة ثانية أخيرة فقط).
                        </p>
                      </div>

                      {!examActive && !activeLesson.isLocked && isAuthenticated && (
                        <Button
                          variant="accent"
                          onClick={startExam}
                          isLoading={quizLoading}
                        >
                          <RotateCcw size={15} />
                          <span>
                            {activeLesson.passed
                              ? 'إعادة الامتحان لتحسين الدرجة'
                              : 'بدء امتحان الدرس'}
                          </span>
                        </Button>
                      )}
                    </div>

                    {cheatWarning && (
                      <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs sm:text-sm text-rose-800 flex items-start gap-2">
                        <ShieldAlert size={18} className="shrink-0 mt-0.5 text-rose-600" />
                        <span>{cheatWarning}</span>
                      </div>
                    )}

                    {activeLesson.isLocked && (
                      <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800 flex items-center gap-2">
                        <Lock size={17} />
                        <span>تم إغلاق امتحان هذا الدرس نهائياً لتكرار الخروج من الصفحة أثناء الامتحان.</span>
                      </div>
                    )}

                    {examResult && (
                      <div
                        className={cn(
                          'rounded-xl border p-4 text-sm space-y-1',
                          examResult.passed
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                            : 'bg-amber-50 border-amber-200 text-amber-900'
                        )}
                      >
                        <p className="font-bold">
                          النتيجة: {examResult.scorePercent}%
                        </p>
                        <p>{examResult.message}</p>
                      </div>
                    )}

                    {examActive && questions.length > 0 && (
                      <div
                        onCopy={(e) => e.preventDefault()}
                        onCut={(e) => e.preventDefault()}
                        onContextMenu={(e) => e.preventDefault()}
                        className="space-y-4 pt-2 border-t border-sanad-silver select-none"
                      >
                        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-center gap-2">
                          <AlertTriangle size={15} />
                          <span>أنت الآن داخل وضع الامتحان (ملء الشاشة) — النسخ ومغادرة الصفحة ممنوعان.</span>
                        </div>
                        {questions.map((q, idx) => (
                          <div key={q.id} className="rounded-xl bg-sanad-bg border border-sanad-silver p-4 space-y-2.5">
                            <p className="text-sm font-bold text-sanad-navy">
                              {idx + 1}. {q.question}
                            </p>
                            {q.type === 'ESSAY' ? (
                              <textarea
                                rows={4}
                                value={essayAnswers[q.id] || ''}
                                onChange={(e) =>
                                  setEssayAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                                }
                                placeholder="اكتب إجابتك المقالية وشرحك هنا..."
                                className="w-full rounded-xl border border-sanad-silver bg-white p-3 text-sm select-text focus:border-sanad-navy focus:outline-none"
                              />
                            ) : (
                              <div className="space-y-2">
                                {q.options.map((opt, optIdx) => (
                                  <label
                                    key={optIdx}
                                    className="flex items-center gap-2.5 text-sm cursor-pointer p-2 rounded-lg hover:bg-white"
                                  >
                                    <input
                                      type="radio"
                                      name={q.id}
                                      checked={answers[q.id] === optIdx}
                                      onChange={() =>
                                        setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                                      }
                                    />
                                    <span>{opt}</span>
                                  </label>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                        <Button
                          variant="primary"
                          onClick={submitExam}
                        >
                          <span>إرسال الإجابات</span>
                        </Button>
                      </div>
                    )}
                  </Card>
                )}
              </div>

              {/* Lessons Playlist Sidebar */}
              <div className="lg:col-span-4">
                <Card padding="md" className="space-y-3">
                  <h2 className="font-kufi text-base font-bold text-sanad-navy">
                    دروس القائمة ({lessons.length})
                  </h2>
                  <div className="space-y-2">
                    {lessons.map((lesson, idx) => {
                      const isCurrent = activeLesson?.id === lesson.id
                      return (
                        <button
                          key={lesson.id}
                          type="button"
                          disabled={!lesson.unlocked}
                          onClick={() => {
                            setActiveLessonId(lesson.id)
                            setExamActive(false)
                            setQuestions([])
                            setExamResult(null)
                            setCheatWarning('')
                          }}
                          className={cn(
                            'w-full text-start p-3 rounded-xl border transition-colors flex items-center justify-between gap-2',
                            isCurrent
                              ? 'bg-sanad-blue-soft border-sanad-navy text-sanad-navy font-bold'
                              : lesson.unlocked
                                ? 'bg-white border-sanad-silver hover:bg-sanad-bg'
                                : 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {lesson.passed ? (
                              <CheckCircle2 size={17} className="text-emerald-600 shrink-0" />
                            ) : lesson.unlocked ? (
                              <PlayCircle size={17} className="text-sanad-orange shrink-0" />
                            ) : (
                              <Lock size={16} className="text-slate-400 shrink-0" />
                            )}
                            <span className="text-xs sm:text-sm truncate">
                              {idx + 1}. {lesson.title}
                            </span>
                          </div>
                          {lesson.bestScore !== null && (
                            <span className="text-[11px] font-bold shrink-0">
                              {lesson.bestScore}%
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </Card>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
