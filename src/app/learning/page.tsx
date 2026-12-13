'use client'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  RefreshCw,
  Sparkles,
  Inbox,
  Plus,
  X,
  Check,
  Clock,
  CalendarClock,
  ExternalLink,
  Send,
  BookOpen,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Tabs } from '@/components/ui/Tabs'
import { LoadingState, EmptyState } from '@/components/ui/StateDisplay'
import { AvailabilityCard } from '@/components/profile/AvailabilityCard'
import { SkillExchangeVisual } from '@/components/visuals/SkillExchangeVisual'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

const DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

interface SwapSuggestion {
  peer: { id: string; name: string; fullName?: string | null; college?: string | null }
  giveSkill: string
  takeSkill: string
}

interface InboxData {
  incomingLearners: Array<{
    id: string
    skill?: string
    dayOfWeek?: number
    hour?: number
    status: string
    learner?: { id: string; name: string; fullName?: string | null }
    group?: { skill: string; dayOfWeek: number; hour: number }
  }>
  myLearning: Array<{
    id: string
    skill?: string
    dayOfWeek?: number
    hour?: number
    status: string
    teacher?: { id: string; name: string; fullName?: string | null }
    group?: { skill: string; dayOfWeek: number; hour: number; teacher?: { id: string; name: string; fullName?: string | null } }
  }>
  swapsIn: Array<{
    id: string
    giveSkill: string
    takeSkill: string
    status: string
    from?: { id: string; name: string; fullName?: string | null }
  }>
  swapsOut: Array<{
    id: string
    giveSkill: string
    takeSkill: string
    status: string
    to?: { id: string; name: string; fullName?: string | null }
  }>
}

export default function SkillExchangePage() {
  const { user, isLoading: authLoading } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const days = isAr ? DAYS_AR : DAYS_EN

  const [tab, setTab] = useState<'matches' | 'inbox' | 'wants' | 'availability'>('matches')
  const [loading, setLoading] = useState(true)
  const [suggestions, setSuggestions] = useState<SwapSuggestion[]>([])
  const [inbox, setInbox] = useState<InboxData>({
    incomingLearners: [],
    myLearning: [],
    swapsIn: [],
    swapsOut: [],
  })
  const [wants, setWants] = useState<string[]>([])
  const [newWant, setNewWant] = useState('')
  const [busyKey, setBusyKey] = useState('')
  const [feedback, setFeedback] = useState('')

  const loadAll = async () => {
    setLoading(true)
    const [sRes, iRes, wRes] = await Promise.all([
      fetch('/api/learning/swaps', { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('/api/learning/inbox', { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('/api/learning/wants', { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ])

    if (sRes && Array.isArray(sRes.suggestions)) setSuggestions(sRes.suggestions)
    if (iRes) {
      setInbox({
        incomingLearners: iRes.incomingLearners || [],
        myLearning: iRes.myLearning || [],
        swapsIn: iRes.swapsIn || [],
        swapsOut: iRes.swapsOut || [],
      })
    }
    if (wRes && Array.isArray(wRes.wants)) setWants(wRes.wants)
    setLoading(false)
  }

  useEffect(() => {
    if (!authLoading && user) {
      loadAll()
    }
  }, [authLoading, user])

  const sendSwap = async (s: SwapSuggestion) => {
    const key = `${s.peer.id}-${s.giveSkill}-${s.takeSkill}`
    setBusyKey(key)
    setFeedback('')
    try {
      const res = await fetch('/api/learning/swaps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          toId: s.peer.id,
          giveSkill: s.giveSkill,
          takeSkill: s.takeSkill,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setFeedback(json.error || (isAr ? 'تعذر إرسال اقتراح التبادل.' : 'Could not send swap.'))
      } else {
        setFeedback(isAr ? 'تم إرسال اقتراح تبادل المهارات بنجاح!' : 'Skill swap proposed!')
        await loadAll()
      }
    } finally {
      setBusyKey('')
    }
  }

  const respondLearner = async (id: string, action: 'accept' | 'decline') => {
    setBusyKey(id)
    try {
      await fetch(`/api/learning/member/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action }),
      })
      await loadAll()
    } finally {
      setBusyKey('')
    }
  }

  const respondSwap = async (id: string, action: 'accept' | 'decline') => {
    setBusyKey(id)
    try {
      const res = await fetch(`/api/learning/swaps/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action }),
      })
      const json = await res.json().catch(() => ({}))
      if (json.roomId) {
        setFeedback(isAr ? 'تم فتح غرفة التعاون المشتركة!' : 'Collaboration room created!')
      }
      await loadAll()
    } finally {
      setBusyKey('')
    }
  }

  const addWant = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newWant.trim()) return
    setBusyKey('add-want')
    try {
      const res = await fetch('/api/learning/wants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ skill: newWant.trim() }),
      })
      if (res.ok) {
        setNewWant('')
        await loadAll()
      }
    } finally {
      setBusyKey('')
    }
  }

  const removeWant = async (skill: string) => {
    await fetch(`/api/learning/wants?skill=${encodeURIComponent(skill)}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    await loadAll()
  }

  const pendingInboxCount =
    inbox.incomingLearners.filter((l) => l.status === 'PENDING').length +
    inbox.swapsIn.filter((s) => s.status === 'PENDING').length

  return (
    <AppLayout>
      <div className="bg-sanad-bg min-h-screen py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {/* Calm Editorial Header */}
          <Card variant="softBeige" padding="lg">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="min-w-0">
                <Badge variant="orange" className="mb-3">
                  <RefreshCw size={13} />
                  <span>{isAr ? 'منظومة التبادل المعرفي بين الطلاب' : 'Peer-to-Peer Skill Exchange'}</span>
                </Badge>
                <h1 className="heading-page">
                  {isAr ? 'تبادل المهارات بين الطلاب' : 'Student Skill Exchange'}
                </h1>
                <p className="text-xs sm:text-sm text-text-body mt-1.5 max-w-2xl">
                  {isAr
                    ? 'شارك المهارات التي تتقنها مع زملائك وتعلم مهارات جديدة في جلسات منظمة حسب أوقات تفرغكم.'
                    : 'Share your strengths with peers and pick up new skills in structured peer sessions.'}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="hidden md:block">
                  <SkillExchangeVisual tone="beige" size="sm" />
                </div>
                <Link href="/peers">
                  <Button variant="ghost" size="sm">
                    {isAr ? 'تصفح دليل الطلاب' : 'Browse Peers Directory'}
                  </Button>
                </Link>
              </div>
            </div>
          </Card>

          <Tabs
            value={tab}
            onChange={setTab}
            options={[
              { key: 'matches', label: isAr ? 'مطابقات التبادل' : 'Swap Matches', icon: <Sparkles size={15} />, badge: suggestions.length },
              { key: 'inbox', label: isAr ? 'صندوق الطلبات' : 'Inbox', icon: <Inbox size={15} />, badge: pendingInboxCount },
              { key: 'wants', label: isAr ? 'أرغب بتعلم' : 'Skills I Want', icon: <BookOpen size={15} />, badge: wants.length },
              { key: 'availability', label: isAr ? 'جدول التفرغ' : 'My Schedule', icon: <CalendarClock size={15} /> },
            ]}
          />

          {feedback && (
            <div className="rounded-2xl bg-sanad-blue-soft border border-sanad-blue/20 px-4 py-3 text-xs sm:text-sm font-semibold text-sanad-navy">
              {feedback}
            </div>
          )}

          {loading ? (
            <LoadingState label={isAr ? 'جارٍ تحميل مركز تبادل المهارات...' : 'Loading skill exchange...'} />
          ) : (
            <>
              {tab === 'matches' && (
                suggestions.length === 0 ? (
                  <EmptyState
                    icon={RefreshCw}
                    title={isAr ? 'لا توجد مطابقات تبادل متبادلة حاليًا' : 'No Mutual Matches Yet'}
                    description={
                      isAr
                        ? 'أضف المهارات التي ترغب بتعلمها من تبويب "أرغب بتعلم" وتأكد من إضافة مهاراتك في ملفك الشخصي.'
                        : 'Add skills you want to learn and update your own skills to unlock automatic peer matches.'
                    }
                    action={
                      <Button variant="primary" onClick={() => setTab('wants')}>
                        {isAr ? 'إضافة مهارات للتعلم' : 'Add Desired Skills'}
                      </Button>
                    }
                  />
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {suggestions.map((s, idx) => {
                      const key = `${s.peer.id}-${s.giveSkill}-${s.takeSkill}`
                      return (
                        <Card key={`${key}-${idx}`} hover padding="lg" className="flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <Link
                                href={`/peers/${s.peer.id}`}
                                className="font-kufi text-base font-bold text-sanad-navy hover:text-sanad-blue truncate"
                              >
                                {s.peer.fullName || s.peer.name}
                              </Link>
                              <Badge variant="emerald">{isAr ? 'تطابق متبادل' : 'Match'}</Badge>
                            </div>

                            <div className="rounded-2xl bg-sanad-bg border border-sanad-silver/80 p-3.5 space-y-2 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-text-muted">{isAr ? 'تعلّم منه:' : 'Learn:'}</span>
                                <Badge variant="blue">{s.takeSkill}</Badge>
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-text-muted">{isAr ? 'تشاركه:' : 'Teach:'}</span>
                                <Badge variant="orange">{s.giveSkill}</Badge>
                              </div>
                            </div>
                          </div>

                          <div className="mt-5 pt-3 border-t border-sanad-silver/60 flex items-center gap-2">
                            <Button
                              variant="primary"
                              size="sm"
                              fullWidth
                              isLoading={busyKey === key}
                              onClick={() => sendSwap(s)}
                            >
                              <Send size={14} />
                              <span>{isAr ? 'اقتراح تبادل' : 'Propose Swap'}</span>
                            </Button>
                            <Link href={`/peers/${s.peer.id}`}>
                              <Button variant="ghost" size="sm">
                                <ExternalLink size={14} />
                              </Button>
                            </Link>
                          </div>
                        </Card>
                      )
                    })}
                  </div>
                )
              )}

              {tab === 'inbox' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Incoming Swaps & Session Requests */}
                  <Card padding="lg" className="space-y-4">
                    <h2 className="font-kufi text-lg font-bold text-sanad-navy">
                      {isAr ? 'طلبات واردة لك' : 'Incoming Requests'}
                    </h2>

                    {inbox.swapsIn.length === 0 && inbox.incomingLearners.length === 0 ? (
                      <p className="text-sm text-text-muted py-6 text-center">
                        {isAr ? 'لا توجد طلبات واردة حاليًا.' : 'No incoming requests yet.'}
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {inbox.swapsIn.map((sw) => (
                          <div key={sw.id} className="rounded-2xl bg-sanad-bg border border-sanad-silver p-4 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-sm font-bold text-sanad-navy truncate min-w-0">
                                {sw.from?.fullName || sw.from?.name || (isAr ? 'زميل' : 'Peer')}
                              </p>
                              <Badge variant={sw.status === 'ACCEPTED' ? 'emerald' : 'silver'}>
                                {sw.status}
                              </Badge>
                            </div>
                            <p className="text-xs text-text-body break-words">
                              {isAr
                                ? `يقترح تعليمك ${sw.giveSkill} مقابل تعلمه ${sw.takeSkill}`
                                : `Offers ${sw.giveSkill} in exchange for ${sw.takeSkill}`}
                            </p>
                            {sw.status === 'PENDING' && (
                              <div className="flex flex-wrap gap-2 pt-1">
                                <Button
                                  variant="primary"
                                  size="sm"
                                  isLoading={busyKey === sw.id}
                                  onClick={() => respondSwap(sw.id, 'accept')}
                                >
                                  <Check size={14} />
                                  <span>{isAr ? 'قبول وفتح غرفة' : 'Accept'}</span>
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  isLoading={busyKey === sw.id}
                                  onClick={() => respondSwap(sw.id, 'decline')}
                                >
                                  <X size={14} />
                                  <span>{isAr ? 'رفض' : 'Decline'}</span>
                                </Button>
                              </div>
                            )}
                          </div>
                        ))}

                        {inbox.incomingLearners.map((req) => {
                          const sk = req.group?.skill || req.skill || ''
                          const day = req.group?.dayOfWeek ?? req.dayOfWeek
                          const hour = req.group?.hour ?? req.hour
                          return (
                            <div key={req.id} className="rounded-2xl bg-sanad-bg border border-sanad-silver p-4 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-sm font-bold text-sanad-navy truncate min-w-0">
                                  {req.learner?.fullName || req.learner?.name || (isAr ? 'طالب' : 'Learner')}
                                </p>
                                <Badge variant={req.status === 'ACCEPTED' ? 'emerald' : 'silver'}>
                                  {req.status}
                                </Badge>
                              </div>
                              <p className="text-xs text-text-body flex items-center gap-1.5">
                                <Clock size={13} className="text-sanad-blue shrink-0" />
                                <span className="break-words">
                                  {sk}
                                  {day !== undefined && hour !== undefined
                                    ? ` • ${days[day]} ${hour}:00`
                                    : ''}
                                </span>
                              </p>
                              {req.status === 'PENDING' && (
                                <div className="flex flex-wrap gap-2 pt-1">
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    isLoading={busyKey === req.id}
                                    onClick={() => respondLearner(req.id, 'accept')}
                                  >
                                    <Check size={14} />
                                    <span>{isAr ? 'قبول' : 'Accept'}</span>
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    isLoading={busyKey === req.id}
                                    onClick={() => respondLearner(req.id, 'decline')}
                                  >
                                    <X size={14} />
                                    <span>{isAr ? 'رفض' : 'Decline'}</span>
                                  </Button>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </Card>

                  {/* Outgoing & My Learning */}
                  <Card padding="lg" className="space-y-4">
                    <h2 className="font-kufi text-lg font-bold text-sanad-navy">
                      {isAr ? 'جلساتك وطلباتك الصادرة' : 'Your Sessions & Sent Proposals'}
                    </h2>

                    {inbox.myLearning.length === 0 && inbox.swapsOut.length === 0 ? (
                      <p className="text-sm text-text-muted py-6 text-center">
                        {isAr ? 'لم ترسل طلبات تعلم أو تبادل بعد.' : 'No sent requests yet.'}
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {inbox.swapsOut.map((sw) => (
                          <div key={sw.id} className="rounded-2xl bg-sanad-bg border border-sanad-silver p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                              <p className="text-sm font-bold text-sanad-navy truncate min-w-0">
                                {sw.to?.fullName || sw.to?.name || (isAr ? 'زميل' : 'Peer')}
                              </p>
                              <Badge variant={sw.status === 'ACCEPTED' ? 'emerald' : 'silver'}>
                                {sw.status}
                              </Badge>
                            </div>
                            <p className="text-xs text-text-muted break-words">
                              {sw.giveSkill} ⇄ {sw.takeSkill}
                            </p>
                          </div>
                        ))}

                        {inbox.myLearning.map((ml) => {
                          const sk = ml.group?.skill || ml.skill || ''
                          const tName = ml.group?.teacher?.fullName || ml.group?.teacher?.name || ml.teacher?.name || ''
                          return (
                            <div key={ml.id} className="rounded-2xl bg-sanad-bg border border-sanad-silver p-4">
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                                <p className="text-sm font-bold text-sanad-navy truncate min-w-0">{sk}</p>
                                <Badge variant={ml.status === 'ACCEPTED' ? 'emerald' : 'silver'}>
                                  {ml.status}
                                </Badge>
                              </div>
                              {tName && (
                                <p className="text-xs text-text-muted">
                                  {isAr ? `مع ${tName}` : `With ${tName}`}
                                </p>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </Card>
                </div>
              )}

              {tab === 'wants' && (
                <Card padding="lg" className="max-w-2xl space-y-5">
                  <div>
                    <h2 className="font-kufi text-lg font-bold text-sanad-navy">
                      {isAr ? 'المهارات التي ترغب في تعلمها' : 'Skills You Want to Learn'}
                    </h2>
                    <p className="text-xs text-text-muted mt-1">
                      {isAr
                        ? 'أضف المهارات التي تطمح لتعلمها من زملائك لتظهر لك مطابقات تبادل مناسبة.'
                        : 'Add desired skills to discover automatic swaps with fellow students.'}
                    </p>
                  </div>

                  <form onSubmit={addWant} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <div className="flex-1 min-w-0">
                      <Input
                        placeholder={isAr ? 'مثال: Figma، React، Power BI...' : 'e.g. Figma, Python, Power BI...'}
                        value={newWant}
                        onChange={(e) => setNewWant(e.target.value)}
                      />
                    </div>
                    <Button type="submit" variant="primary" isLoading={busyKey === 'add-want'} className="shrink-0">
                      <Plus size={16} />
                      <span>{isAr ? 'إضافة' : 'Add'}</span>
                    </Button>
                  </form>

                  {wants.length === 0 ? (
                    <p className="text-xs text-text-muted py-4">
                      {isAr ? 'لم تضف أي مهارات مطلوبة بعد.' : 'No skills listed yet.'}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {wants.map((sk) => (
                        <span
                          key={sk}
                          className="inline-flex items-center gap-2 rounded-full bg-sanad-blue-soft text-sanad-navy px-3.5 py-1.5 text-xs font-bold border border-sanad-blue/20"
                        >
                          <span>{sk}</span>
                          <button
                            type="button"
                            onClick={() => removeWant(sk)}
                            aria-label={`Remove ${sk}`}
                            className="text-text-muted hover:text-rose-600"
                          >
                            <X size={13} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </Card>
              )}

              {tab === 'availability' && <AvailabilityCard />}
            </>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
