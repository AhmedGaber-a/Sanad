'use client'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Users,
  Search,
  UserPlus,
  MessageSquare,
  Check,
  X,
  ArrowLeft,
  ArrowRight,
  Award,
  Clock,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Tabs } from '@/components/ui/Tabs'
import { Avatar } from '@/components/ui/Avatar'
import { LoadingState, EmptyState, ErrorState } from '@/components/ui/StateDisplay'
import { PointsPanel } from '@/components/peers/PointsPanel'
import { TeamCollaborationVisual } from '@/components/visuals/TeamCollaborationVisual'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'
import { DEPARTMENTS } from '@/lib/departments'
import { cn } from '@/lib/utils/cn'

interface PeerItem {
  id: string
  name: string
  fullName?: string | null
  college: string
  discipline?: string | null
  specialty?: string | null
  avatar?: string
  avatarType?: 'male' | 'female' | 'MALE' | 'FEMALE' | null
  skills: string[]
  bio?: string | null
  points: number
}

interface PendingReq {
  id: string
  person: { id: string; name: string; fullName?: string | null; college?: string }
  createdAt: string
}

export default function PeersCollaborationPage() {
  const { user, isLoading: authLoading } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const router = useRouter()
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight

  const [tab, setTab] = useState<'directory' | 'requests' | 'points'>('directory')
  const [department, setDepartment] = useState('ALL')
  const [search, setSearch] = useState('')
  const [peers, setPeers] = useState<PeerItem[]>([])
  const [connectedIds, setConnectedIds] = useState<Set<string>>(new Set())
  const [incoming, setIncoming] = useState<PendingReq[]>([])
  const [outgoing, setOutgoing] = useState<PendingReq[]>([])
  const [sentIds, setSentIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [notice, setNotice] = useState('')

  const loadAll = async (dept = department, q = search) => {
    setLoading(true)
    setError('')
    try {
      const qs = new URLSearchParams()
      if (dept && dept !== 'ALL') qs.set('department', dept)
      if (q.trim()) qs.set('search', q.trim())

      const [peersRes, connRes, reqRes] = await Promise.all([
        fetch(`/api/peers?${qs.toString()}`, { credentials: 'include', cache: 'no-store' }),
        fetch('/api/peers/connections', { credentials: 'include', cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/peers/requests', { credentials: 'include', cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ])

      if (!peersRes.ok) {
        const d = await peersRes.json().catch(() => ({}))
        setError(d.error || (isAr ? 'تعذر تحميل قائمة الطلاب.' : 'Failed to load peers.'))
        return
      }
      const pJson = await peersRes.json()
      setPeers(Array.isArray(pJson.peers) ? pJson.peers : [])

      if (connRes && Array.isArray(connRes.ids)) {
        setConnectedIds(new Set(connRes.ids))
      }
      if (reqRes) {
        const inc: PendingReq[] = Array.isArray(reqRes.incoming) ? reqRes.incoming : []
        const out: PendingReq[] = Array.isArray(reqRes.outgoing) ? reqRes.outgoing : []
        setIncoming(inc)
        setOutgoing(out)
        setSentIds(new Set(out.map((r) => r.person.id)))
      }
    } catch {
      setError(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!authLoading && user) {
      loadAll(department, search)
    }
  }, [authLoading, user, department])

  const sendRequest = async (peerId: string) => {
    setBusyId(peerId)
    setNotice('')
    try {
      const res = await fetch('/api/peers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ peerId }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setNotice(json.error || (isAr ? 'تعذر إرسال طلب التواصل.' : 'Could not send invite.'))
        return
      }
      setSentIds((prev) => new Set(prev).add(peerId))
      setNotice(isAr ? 'تم إرسال طلب التواصل إلى زميلك!' : 'Connection request sent!')
    } finally {
      setBusyId('')
    }
  }

  const respondRequest = async (reqId: string, action: 'accept' | 'decline') => {
    setBusyId(reqId)
    try {
      await fetch(`/api/peers/requests/${reqId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action }),
      })
      await loadAll(department, search)
    } finally {
      setBusyId('')
    }
  }

  const openCollabRoom = async (peerId: string) => {
    setBusyId(peerId)
    try {
      const res = await fetch('/api/collab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ peerId }),
      })
      const json = await res.json().catch(() => ({}))
      if (json.roomId) router.push(`/collab/${json.roomId}`)
    } finally {
      setBusyId('')
    }
  }

  return (
    <AppLayout>
      <div className="bg-sanad-bg min-h-screen py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {/* Calm Editorial Header */}
          <Card variant="outlined" padding="lg">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="min-w-0">
                <Badge variant="orange" className="mb-3">
                  <Users size={13} />
                  <span>{isAr ? 'التعاون بين الطلاب عبر الأقسام' : 'Cross-Department Student Collaboration'}</span>
                </Badge>
                <h1 className="heading-page">
                  {isAr ? 'التعاون الطلابي ودليل الزملاء' : 'Student Collaboration Network'}
                </h1>
                <p className="text-xs sm:text-sm text-text-body mt-1.5 max-w-2xl">
                  {isAr
                    ? 'تعرّف على زملائك من مختلف التخصصات والأقسام، تواصل معهم لتشكيل فرق المشروعات، وتبادلوا الخبرات والمهارات.'
                    : 'Discover fellow students across departments, connect for team projects, and collaborate in shared rooms.'}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="hidden md:block">
                  <TeamCollaborationVisual tone="blue" size="sm" />
                </div>
                <Link href="/practical">
                  <Button variant="secondary" size="sm">
                    {isAr ? 'استكشاف المشروعات' : 'Explore Projects'}
                  </Button>
                </Link>
              </div>
            </div>
          </Card>

          <Tabs
            value={tab}
            onChange={setTab}
            options={[
              { key: 'directory', label: isAr ? 'دليل الطلاب' : 'Student Directory', icon: <Users size={15} />, badge: peers.length },
              { key: 'requests', label: isAr ? 'طلبات التواصل' : 'Connection Requests', icon: <UserPlus size={15} />, badge: incoming.length },
              { key: 'points', label: isAr ? 'نقاط وتزكيات المهارات' : 'Skill Points & Quizzes', icon: <Award size={15} /> },
            ]}
          />

          {notice && (
            <div className="rounded-2xl bg-sanad-blue-soft border border-sanad-blue/20 px-4 py-3 text-xs sm:text-sm font-semibold text-sanad-navy">
              {notice}
            </div>
          )}

          {tab === 'points' ? (
            <PointsPanel />
          ) : tab === 'requests' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card padding="lg" className="space-y-4">
                <h2 className="font-kufi text-lg font-bold text-sanad-navy">
                  {isAr ? 'طلبات تواصل واردة' : 'Incoming Requests'}
                </h2>
                {incoming.length === 0 ? (
                  <p className="text-sm text-text-muted text-center py-6">
                    {isAr ? 'لا توجد طلبات تواصل جديدة.' : 'No pending requests.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {incoming.map((req) => (
                      <div
                        key={req.id}
                        className="rounded-2xl bg-sanad-bg border border-sanad-silver p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/peers/${req.person.id}`}
                            className="font-bold text-sm text-sanad-navy hover:text-sanad-blue block truncate"
                          >
                            {req.person.fullName || req.person.name}
                          </Link>
                          {req.person.college && (
                            <p className="text-xs text-text-muted truncate">{req.person.college}</p>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2 shrink-0">
                          <Button
                            variant="primary"
                            size="sm"
                            isLoading={busyId === req.id}
                            onClick={() => respondRequest(req.id, 'accept')}
                          >
                            <Check size={14} />
                            <span>{isAr ? 'قبول' : 'Accept'}</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            isLoading={busyId === req.id}
                            onClick={() => respondRequest(req.id, 'decline')}
                          >
                            <X size={14} />
                            <span>{isAr ? 'رفض' : 'Decline'}</span>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card padding="lg" className="space-y-4">
                <h2 className="font-kufi text-lg font-bold text-sanad-navy">
                  {isAr ? 'طلبات صادرة قيد الانتظار' : 'Sent Requests'}
                </h2>
                {outgoing.length === 0 ? (
                  <p className="text-sm text-text-muted text-center py-6">
                    {isAr ? 'لا توجد طلبات صادرة معلقة.' : 'No outgoing requests.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {outgoing.map((req) => (
                      <div
                        key={req.id}
                        className="rounded-2xl bg-sanad-bg border border-sanad-silver p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/peers/${req.person.id}`}
                            className="font-bold text-sm text-sanad-navy hover:text-sanad-blue block truncate"
                          >
                            {req.person.fullName || req.person.name}
                          </Link>
                          {req.person.college && (
                            <p className="text-xs text-text-muted truncate">{req.person.college}</p>
                          )}
                        </div>
                        <Badge variant="silver">
                          <Clock size={12} />
                          <span>{isAr ? 'قيد الانتظار' : 'Pending'}</span>
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          ) : (
            <>
              {/* Department & Search Filters */}
              <Card padding="md" className="space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    loadAll(department, search)
                  }}
                  className="flex flex-col sm:flex-row gap-3"
                >
                  <div className="flex-1">
                    <Input
                      placeholder={
                        isAr
                          ? 'ابحث عن زميل بالاسم أو التخصص أو المهارة...'
                          : 'Search peers by name, major, or skill...'
                      }
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      leftIcon={<Search size={16} />}
                    />
                  </div>
                  <Button type="submit" variant="primary">
                    {isAr ? 'بحث' : 'Search'}
                  </Button>
                </form>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setDepartment('ALL')}
                    className={cn(
                      'rounded-full px-3.5 py-1.5 text-xs font-bold transition-all',
                      department === 'ALL'
                        ? 'bg-sanad-navy text-white'
                        : 'bg-sanad-bg text-sanad-navy hover:bg-sanad-blue-soft'
                    )}
                  >
                    {isAr ? 'كل الأقسام' : 'All Departments'}
                  </button>
                  {DEPARTMENTS.map((dept) => (
                    <button
                      key={dept.key}
                      type="button"
                      onClick={() => setDepartment(dept.key)}
                      className={cn(
                        'rounded-full px-3.5 py-1.5 text-xs font-bold transition-all',
                        department === dept.key
                          ? 'bg-sanad-blue text-white'
                          : 'bg-sanad-bg text-sanad-navy hover:bg-sanad-blue-soft'
                      )}
                    >
                      {isAr ? dept.labelAr : dept.label}
                    </button>
                  ))}
                </div>
              </Card>

              {loading ? (
                <LoadingState label={isAr ? 'جارٍ البحث عن الزملاء...' : 'Loading peers...'} />
              ) : error ? (
                <ErrorState description={error} onRetry={() => loadAll(department, search)} />
              ) : peers.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title={isAr ? 'لا يوجد طلاب مطابقون للبحث' : 'No Peers Match Your Filter'}
                  description={
                    isAr
                      ? 'جرّب تغيير القسم أو كلمة البحث لاستعراض زملائك في التخصصات الأخرى.'
                      : 'Try another department or keyword.'
                  }
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {peers.map((peer) => {
                    const connected = connectedIds.has(peer.id)
                    const sent = sentIds.has(peer.id)
                    const peerName = peer.fullName || peer.name
                    return (
                      <Card key={peer.id} hover padding="lg" className="flex flex-col justify-between min-w-0">
                        <div>
                          <div className="flex items-start gap-3 mb-4">
                            <Avatar
                              src={peer.avatar || undefined}
                              name={peerName}
                              avatarType={peer.avatarType || undefined}
                              size="md"
                            />
                            <div className="min-w-0 flex-1">
                              <Link
                                href={`/peers/${peer.id}`}
                                className="font-kufi text-base font-bold text-sanad-navy hover:text-sanad-blue truncate block"
                              >
                                {peerName}
                              </Link>
                              <p className="text-xs text-text-muted truncate mt-0.5">
                                {peer.college}
                              </p>
                            </div>
                          </div>

                          {peer.bio && (
                            <p className="text-xs text-text-body line-clamp-2 leading-relaxed mb-3">
                              {peer.bio}
                            </p>
                          )}

                          {peer.skills && peer.skills.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mb-3">
                              {peer.skills.slice(0, 4).map((sk) => (
                                <Badge key={sk} variant="silver">
                                  {sk}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="mt-4 pt-3 border-t border-sanad-silver/60 flex items-center gap-2">
                          {connected ? (
                            <Button
                              variant="primary"
                              size="sm"
                              fullWidth
                              isLoading={busyId === peer.id}
                              onClick={() => openCollabRoom(peer.id)}
                            >
                              <MessageSquare size={14} />
                              <span>{isAr ? 'غرفة التعاون' : 'Collab Room'}</span>
                            </Button>
                          ) : sent ? (
                            <Button variant="secondary" size="sm" fullWidth disabled>
                              <Clock size={14} />
                              <span>{isAr ? 'بانتظار الموافقة' : 'Request Sent'}</span>
                            </Button>
                          ) : (
                            <Button
                              variant="primary"
                              size="sm"
                              fullWidth
                              isLoading={busyId === peer.id}
                              onClick={() => sendRequest(peer.id)}
                            >
                              <UserPlus size={14} />
                              <span>{isAr ? 'طلب تعاون' : 'Connect'}</span>
                            </Button>
                          )}
                          <Link href={`/peers/${peer.id}`}>
                            <Button variant="ghost" size="sm">
                              <ArrowIcon size={15} />
                            </Button>
                          </Link>
                        </div>
                      </Card>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
