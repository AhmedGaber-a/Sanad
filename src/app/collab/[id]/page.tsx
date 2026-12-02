'use client'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { Video, Plus, Trash2, FileText, ExternalLink, ArrowLeft, ArrowRight, StickyNote } from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { Avatar } from '@/components/ui/Avatar'
import { LoadingState, ErrorState } from '@/components/ui/StateDisplay'
import { useLanguage } from '@/lib/context/LanguageContext'
import { uploadCommunityFile, checkUploadSize, communityFileSrc } from '@/lib/utils/communityUpload'

interface CollabItem {
  id: string
  kind: 'NOTE' | 'SKILL' | 'FILE'
  title?: string | null
  body?: string | null
  url?: string | null
  authorId: string
  author?: { id: string; name: string; fullName?: string | null }
  createdAt: string
}

interface RoomData {
  id: string
  callToken: string
  peer: {
    id: string
    name: string
    fullName?: string | null
    avatar?: string
    avatarType?: 'male' | 'female' | 'MALE' | 'FEMALE' | null
  }
  items: CollabItem[]
}

export default function CollabRoomPage() {
  const params = useParams<{ id: string }>()
  const roomId = params?.id || ''
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const BackArrow = isAr ? ArrowRight : ArrowLeft

  const [room, setRoom] = useState<RoomData | null>(null)
  const [meId, setMeId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showCall, setShowCall] = useState(false)

  const [kind, setKind] = useState<'NOTE' | 'SKILL' | 'FILE'>('NOTE')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [url, setUrl] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  const load = async () => {
    if (!roomId) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/collab/${roomId}`, {
        credentials: 'include',
        cache: 'no-store',
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        setError(d.error || (isAr ? 'تعذر فتح غرفة التعاون.' : 'Room unavailable.'))
        return
      }
      const data = await res.json()
      setRoom(data.room)
      setMeId(data.meId)
    } catch {
      setError(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [roomId])

  const handleFileUpload = async (file: File) => {
    const err = checkUploadSize(file, 'file')
    if (err) {
      setError(err)
      return
    }
    setUploading(true)
    try {
      const blobUrl = await uploadCommunityFile(file, 'file')
      setKind('FILE')
      setTitle(file.name)
      setUrl(blobUrl)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const addItem = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/collab/${roomId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          kind,
          title: title.trim() || undefined,
          body: body.trim() || undefined,
          url: url.trim() || undefined,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(json.error || (isAr ? 'تعذر إضافة العنصر.' : 'Failed to add item.'))
        return
      }
      setTitle('')
      setBody('')
      setUrl('')
      await load()
    } finally {
      setSaving(false)
    }
  }

  const deleteItem = async (itemId: string) => {
    await fetch(`/api/collab/${roomId}?itemId=${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    await load()
  }

  const peerName = room?.peer.fullName || room?.peer.name || ''

  return (
    <AppLayout>
      <div className="bg-sanad-bg min-h-screen py-8 sm:py-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
          <Link
            href="/peers"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-sanad-navy hover:text-sanad-blue"
          >
            <BackArrow size={16} />
            <span>{isAr ? 'العودة إلى التعاون الطلابي' : 'Back to Peers'}</span>
          </Link>

          {loading ? (
            <LoadingState label={isAr ? 'جارٍ تحميل غرفة التعاون...' : 'Loading room...'} />
          ) : error && !room ? (
            <ErrorState description={error} onRetry={load} />
          ) : room ? (
            <>
              <Card variant="navy" padding="lg" className="relative overflow-hidden">
                <div className="absolute inset-0 sanad-geo-grid-dark pointer-events-none" />
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <Avatar
                      src={room.peer.avatar || undefined}
                      name={peerName}
                      avatarType={room.peer.avatarType || undefined}
                      size="md"
                    />
                    <div>
                      <Badge variant="orange" className="mb-1.5">
                        {isAr ? 'غرفة التعاون المشتركة' : 'Shared Collab Room'}
                      </Badge>
                      <h1 className="font-kufi text-xl sm:text-2xl font-extrabold text-white">
                        {isAr ? `جلسة العمل مع ${peerName}` : `Session with ${peerName}`}
                      </h1>
                    </div>
                  </div>
                  <Button variant="accent" size="sm" onClick={() => setShowCall((v) => !v)}>
                    <Video size={16} />
                    <span>
                      {showCall
                        ? isAr
                          ? 'إخفاء اجتماع الفيديو'
                          : 'Hide Video Call'
                        : isAr
                          ? 'بدء اجتماع فيديو'
                          : 'Join Video Call'}
                    </span>
                  </Button>
                </div>
              </Card>

              {showCall && (
                <Card padding="none" className="overflow-hidden">
                  <iframe
                    src={`https://meet.jit.si/${encodeURIComponent(room.callToken)}`}
                    allow="camera; microphone; fullscreen; display-capture"
                    title="Sanad Video Session"
                    className="w-full h-[460px] border-0"
                  />
                </Card>
              )}

              {error && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <Card padding="lg" className="lg:col-span-5">
                  <h2 className="font-kufi text-base font-bold text-sanad-navy mb-4">
                    {isAr ? 'إضافة ملاحظة أو مهارة أو ملف' : 'Add Note, Skill, or File'}
                  </h2>
                  <form onSubmit={addItem} className="space-y-4">
                    <Select
                      label={isAr ? 'نوع الإضافة' : 'Item Type'}
                      value={kind}
                      onChange={(e) => setKind(e.target.value as 'NOTE' | 'SKILL' | 'FILE')}
                    >
                      <option value="NOTE">{isAr ? 'ملاحظة أو خطة' : 'Note / Plan'}</option>
                      <option value="SKILL">{isAr ? 'موضوع مهارة مشروح' : 'Skill Topic'}</option>
                      <option value="FILE">{isAr ? 'ملف مرفق' : 'Uploaded File'}</option>
                    </Select>

                    <Input
                      label={isAr ? 'العنوان' : 'Title'}
                      placeholder={isAr ? 'عنوان مختصر...' : 'Short title...'}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />

                    {kind !== 'FILE' ? (
                      <Textarea
                        label={isAr ? 'التفاصيل' : 'Details'}
                        placeholder={isAr ? 'اكتب الملاحظات أو خطوات الشرح...' : 'Write notes...'}
                        value={body}
                        onChange={(e) => setBody(e.target.value)}
                      />
                    ) : (
                      <div className="space-y-2">
                        <label className="inline-flex items-center gap-2 rounded-xl bg-sanad-blue-soft text-sanad-blue px-3.5 py-2 text-xs font-bold cursor-pointer">
                          <FileText size={14} />
                          <span>{uploading ? (isAr ? 'جارٍ الرفع...' : 'Uploading...') : isAr ? 'اختيار ملف ورفعه' : 'Upload File'}</span>
                          <input
                            type="file"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0]
                              if (f) handleFileUpload(f)
                            }}
                          />
                        </label>
                        {url && (
                          <p className="text-xs text-emerald-700 truncate" dir="ltr">
                            {url}
                          </p>
                        )}
                      </div>
                    )}

                    <Button type="submit" variant="primary" fullWidth isLoading={saving}>
                      <Plus size={16} />
                      <span>{isAr ? 'حفظ في الغرفة' : 'Add to Room'}</span>
                    </Button>
                  </form>
                </Card>

                <div className="lg:col-span-7 space-y-3">
                  {room.items.length === 0 ? (
                    <Card padding="lg" className="text-center text-sm text-text-muted">
                      {isAr
                        ? 'الغرفة جاهزة! أضف أول ملاحظة أو خطة عمل لتبدأوا التبادل والتعاون.'
                        : 'No shared notes or files yet.'}
                    </Card>
                  ) : (
                    room.items.map((item) => {
                      const safeUrl = communityFileSrc(item.url)
                      return (
                        <Card key={item.id} padding="md">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 mb-1.5">
                                <Badge variant={item.kind === 'FILE' ? 'orange' : 'blue'}>
                                  <StickyNote size={12} />
                                  <span>{item.kind}</span>
                                </Badge>
                                <span className="text-xs text-text-muted">
                                  {item.author?.fullName || item.author?.name || ''}
                                </span>
                              </div>
                              {item.title && (
                                <h3 className="font-kufi text-sm font-bold text-sanad-navy">
                                  {item.title}
                                </h3>
                              )}
                              {item.body && (
                                <p className="text-xs sm:text-sm text-text-body mt-1 whitespace-pre-wrap leading-relaxed">
                                  {item.body}
                                </p>
                              )}
                              {safeUrl && (
                                <a
                                  href={safeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-bold text-sanad-blue hover:underline mt-2"
                                >
                                  <span>{isAr ? 'فتح الملف' : 'Open File'}</span>
                                  <ExternalLink size={12} />
                                </a>
                              )}
                            </div>

                            {item.authorId === meId && (
                              <button
                                type="button"
                                onClick={() => deleteItem(item.id)}
                                className="p-1.5 text-text-muted hover:text-rose-600 rounded-lg"
                                aria-label="حذف"
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                        </Card>
                      )
                    })
                  )}
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </AppLayout>
  )
}
