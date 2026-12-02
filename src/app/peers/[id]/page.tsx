'use client'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  UserPlus,
  MessageSquare,
  Award,
  BookOpen,
  Briefcase,
  ArrowLeft,
  ArrowRight,
  Clock,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/Avatar'
import { LoadingState, ErrorState } from '@/components/ui/StateDisplay'
import { LearnModal } from '@/components/learning/LearnModal'
import { EndorseModal } from '@/components/peers/EndorseModal'
import { useLanguage } from '@/lib/context/LanguageContext'

interface PeerDetail {
  id: string
  connection: 'NONE' | 'SENT' | 'RECEIVED' | 'ACCEPTED'
  name: string
  fullName?: string | null
  college: string
  specialty?: string | null
  avatar?: string
  avatarType?: 'male' | 'female' | 'MALE' | 'FEMALE' | null
  skills: string[]
  bio?: string | null
  points: number
  projects?: Array<{ id: string; title: string; skill: string; description: string }>
}

export default function PeerProfilePage() {
  const params = useParams<{ id: string }>()
  const peerId = params?.id || ''
  const router = useRouter()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const BackArrow = isAr ? ArrowRight : ArrowLeft

  const [peer, setPeer] = useState<PeerDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [learningOpen, setLearningOpen] = useState(false)
  const [endorseOpen, setEndorseOpen] = useState(false)

  const load = async () => {
    if (!peerId) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/peers/${peerId}`, {
        credentials: 'include',
        cache: 'no-store',
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        setError(d.error || (isAr ? 'تعذر تحميل ملف الطالب.' : 'Peer profile unavailable.'))
        return
      }
      const data = await res.json()
      setPeer(data.peer)
    } catch {
      setError(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [peerId])

  const sendConnect = async () => {
    if (!peer) return
    setBusy(true)
    try {
      const res = await fetch('/api/peers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ peerId: peer.id }),
      })
      if (res.ok) await load()
    } finally {
      setBusy(false)
    }
  }

  const openRoom = async () => {
    if (!peer) return
    setBusy(true)
    try {
      const res = await fetch('/api/collab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ peerId: peer.id }),
      })
      const json = await res.json().catch(() => ({}))
      if (json.roomId) router.push(`/collab/${json.roomId}`)
    } finally {
      setBusy(false)
    }
  }

  const peerName = peer?.fullName || peer?.name || ''

  return (
    <AppLayout>
      <div className="bg-sanad-bg min-h-screen py-8 sm:py-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
          <Link
            href="/peers"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-sanad-navy hover:text-sanad-blue"
          >
            <BackArrow size={16} />
            <span>{isAr ? 'العودة إلى دليل الطلاب' : 'Back to Peers Directory'}</span>
          </Link>

          {loading ? (
            <LoadingState label={isAr ? 'جارٍ تحميل الملف الشخصي...' : 'Loading peer profile...'} />
          ) : error || !peer ? (
            <ErrorState description={error || 'Not found'} onRetry={load} />
          ) : (
            <>
              <Card variant="navy" padding="lg" className="relative overflow-hidden">
                <div className="absolute inset-0 sanad-geo-grid-dark pointer-events-none" />
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="flex items-start sm:items-center gap-4">
                    <Avatar
                      src={peer.avatar || undefined}
                      name={peerName}
                      avatarType={peer.avatarType || undefined}
                      size="lg"
                    />
                    <div>
                      <h1 className="font-kufi text-2xl font-extrabold text-white">{peerName}</h1>
                      <p className="text-xs sm:text-sm text-slate-300 mt-1">
                        {peer.college}
                        {peer.specialty && peer.specialty !== peer.college ? ` • ${peer.specialty}` : ''}
                      </p>
                      <div className="mt-2.5 flex items-center gap-2">
                        <Badge variant="orange">
                          <Award size={12} />
                          <span>
                            {peer.points} {isAr ? 'نقطة مهارة' : 'Skill Points'}
                          </span>
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {peer.connection === 'ACCEPTED' ? (
                      <>
                        <Button variant="accent" size="sm" isLoading={busy} onClick={openRoom}>
                          <MessageSquare size={15} />
                          <span>{isAr ? 'غرفة التعاون' : 'Collab Room'}</span>
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => setEndorseOpen(true)}>
                          <Award size={15} />
                          <span>{isAr ? 'تزكية مهارة' : 'Endorse Skill'}</span>
                        </Button>
                      </>
                    ) : peer.connection === 'SENT' ? (
                      <Button variant="secondary" size="sm" disabled>
                        <Clock size={15} />
                        <span>{isAr ? 'بانتظار الموافقة' : 'Request Pending'}</span>
                      </Button>
                    ) : (
                      <Button variant="accent" size="sm" isLoading={busy} onClick={sendConnect}>
                        <UserPlus size={15} />
                        <span>{isAr ? 'إرسال طلب تعاون' : 'Connect'}</span>
                      </Button>
                    )}

                    <Button variant="ghost" size="sm" onClick={() => setLearningOpen(true)}>
                      <BookOpen size={15} />
                      <span>{isAr ? 'تعلم مهارة منه' : 'Request Session'}</span>
                    </Button>
                  </div>
                </div>
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card padding="lg" className="md:col-span-1 space-y-4">
                  <h2 className="font-kufi text-base font-bold text-sanad-navy">
                    {isAr ? 'النبذة والمهارات' : 'Bio & Skills'}
                  </h2>
                  <p className="text-sm text-text-body leading-relaxed">
                    {peer.bio || (isAr ? 'لا توجد نبذة مضافة حاليًا.' : 'No bio added yet.')}
                  </p>
                  {peer.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2">
                      {peer.skills.map((s) => (
                        <Badge key={s} variant="blue">
                          {s}
                        </Badge>
                      ))}
                    </div>
                  )}
                </Card>

                <Card padding="lg" className="md:col-span-2 space-y-4">
                  <h2 className="font-kufi text-base font-bold text-sanad-navy flex items-center gap-2">
                    <Briefcase size={18} className="text-sanad-blue" />
                    <span>{isAr ? 'المشروعات والأعمال' : 'Projects & Work'}</span>
                  </h2>
                  {!peer.projects || peer.projects.length === 0 ? (
                    <p className="text-sm text-text-muted py-6 text-center">
                      {isAr ? 'لا توجد مشروعات مضافة في ملف هذا الطالب.' : 'No projects listed yet.'}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {peer.projects.map((pr) => (
                        <div key={pr.id} className="rounded-2xl bg-sanad-bg border border-sanad-silver/80 p-4">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <h3 className="font-kufi text-sm font-bold text-sanad-navy">{pr.title}</h3>
                            <Badge variant="silver">{pr.skill}</Badge>
                          </div>
                          <p className="text-xs text-text-body leading-relaxed">{pr.description}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            </>
          )}
        </div>
      </div>

      {learningOpen && peer && (
        <LearnModal
          teacherId={peer.id}
          teacherName={peerName}
          onClose={() => setLearningOpen(false)}
        />
      )}
      {endorseOpen && peer && (
        <EndorseModal
          learnerId={peer.id}
          learnerName={peerName}
          onClose={() => setEndorseOpen(false)}
        />
      )}
    </AppLayout>
  )
}
