'use client'
import React, { useEffect, useState } from 'react'
import { MessageSquare, Send, Search, Users, ArrowLeft, ArrowRight } from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Avatar } from '@/components/ui/Avatar'
import { LoadingState, EmptyState } from '@/components/ui/StateDisplay'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'
import { cn } from '@/lib/utils/cn'

interface ConversationItem {
  id: string
  name: string
  role: string
  avatar?: string
  avatarType?: 'male' | 'female' | 'MALE' | 'FEMALE' | null
  isGroup: boolean
  category: string
  lastMessage: string
  time: string
  unread: number
}

interface MessageItem {
  id: string
  senderId: string
  sender: string
  senderFullName?: string | null
  text: string
  isMe: boolean
  time: string
}

export default function MessagesPage() {
  const { user, isLoading: authLoading } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const BackArrow = isAr ? ArrowRight : ArrowLeft

  const [conversations, setConversations] = useState<ConversationItem[]>([])
  const [selectedId, setSelectedId] = useState<string>('')
  const [messages, setMessages] = useState<MessageItem[]>([])
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState<'all' | 'peers' | 'practical'>('all')
  const [text, setText] = useState('')
  const [loadingConvs, setLoadingConvs] = useState(true)
  const [loadingMsgs, setLoadingMsgs] = useState(false)
  const [sending, setSending] = useState(false)

  const loadConversations = async () => {
    setLoadingConvs(true)
    try {
      const res = await fetch('/api/conversations', {
        credentials: 'include',
        cache: 'no-store',
      })
      if (res.ok) {
        const data = await res.json()
        const list: ConversationItem[] = Array.isArray(data.conversations) ? data.conversations : []
        setConversations(list)
        if (!selectedId && list.length > 0 && typeof window !== 'undefined' && window.innerWidth >= 768) {
          setSelectedId(list[0].id)
        }
      }
    } finally {
      setLoadingConvs(false)
    }
  }

  const loadMessages = async (convId: string) => {
    if (!convId) return
    setLoadingMsgs(true)
    try {
      const res = await fetch(`/api/messages?conversationId=${encodeURIComponent(convId)}`, {
        credentials: 'include',
        cache: 'no-store',
      })
      if (res.ok) {
        const data = await res.json()
        setMessages(Array.isArray(data.messages) ? data.messages : [])
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, unread: 0 } : c))
        )
      }
    } finally {
      setLoadingMsgs(false)
    }
  }

  useEffect(() => {
    if (!authLoading && user) {
      loadConversations()
    }
  }, [authLoading, user])

  useEffect(() => {
    if (selectedId) {
      loadMessages(selectedId)
    }
  }, [selectedId])

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedId || !text.trim()) return
    setSending(true)
    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ conversationId: selectedId, text: text.trim() }),
      })
      if (res.ok) {
        setText('')
        await loadMessages(selectedId)
        await loadConversations()
      }
    } finally {
      setSending(false)
    }
  }

  const filteredConvs = conversations.filter((c) => {
    if (catFilter !== 'all' && c.category !== catFilter) return false
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      if (!`${c.name} ${c.role} ${c.lastMessage}`.toLowerCase().includes(q)) return false
    }
    return true
  })

  const selectedConv = conversations.find((c) => c.id === selectedId) || null

  return (
    <AppLayout>
      <div className="bg-sanad-bg min-h-[calc(100vh-4.5rem)] py-6 sm:py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-kufi text-2xl font-extrabold text-sanad-navy">
                {isAr ? 'الرسائل والمحادثات' : 'Messages & Chats'}
              </h1>
              <p className="text-xs sm:text-sm text-text-muted">
                {isAr
                  ? 'تواصل مع زملائك ومجموعات المشروعات والفرق الدراسية.'
                  : 'Chat directly with connected peers and project groups.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Sidebar Conversations List */}
            <Card
              padding="sm"
              className={cn(
                'md:col-span-4 lg:col-span-4 flex flex-col h-[72vh]',
                selectedId ? 'hidden md:flex' : 'flex'
              )}
            >
              <div className="space-y-3 pb-3 border-b border-sanad-silver/70">
                <Input
                  placeholder={isAr ? 'ابحث في المحادثات...' : 'Search conversations...'}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  leftIcon={<Search size={15} />}
                />
                <div className="flex gap-1.5">
                  {[
                    { id: 'all' as const, label: isAr ? 'الكل' : 'All' },
                    { id: 'peers' as const, label: isAr ? 'الزملاء' : 'Peers' },
                    { id: 'practical' as const, label: isAr ? 'المشروعات' : 'Projects' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCatFilter(tab.id)}
                      className={cn(
                        'flex-1 rounded-xl py-1.5 text-xs font-bold transition-colors',
                        catFilter === tab.id
                          ? 'bg-sanad-navy text-white'
                          : 'bg-sanad-bg text-sanad-navy hover:bg-sanad-blue-soft'
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto pt-2 space-y-1.5">
                {loadingConvs ? (
                  <LoadingState label={isAr ? 'جارٍ تحميل المحادثات...' : 'Loading chats...'} />
                ) : filteredConvs.length === 0 ? (
                  <div className="py-10 text-center text-xs text-text-muted">
                    {isAr ? 'لا توجد محادثات متاحة حاليًا.' : 'No conversations yet.'}
                  </div>
                ) : (
                  filteredConvs.map((conv) => {
                    const active = conv.id === selectedId
                    return (
                      <button
                        key={conv.id}
                        type="button"
                        onClick={() => setSelectedId(conv.id)}
                        className={cn(
                          'w-full text-start rounded-2xl p-3 flex items-center gap-3 transition-all border',
                          active
                            ? 'bg-sanad-blue-soft border-sanad-blue/30'
                            : 'bg-white border-transparent hover:bg-sanad-bg'
                        )}
                      >
                        {conv.isGroup ? (
                          <div className="w-10 h-10 rounded-full bg-sanad-navy text-white flex items-center justify-center shrink-0">
                            <Users size={18} />
                          </div>
                        ) : (
                          <Avatar
                            src={conv.avatar || undefined}
                            name={conv.name}
                            avatarType={conv.avatarType || undefined}
                            size="sm"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs sm:text-sm font-bold text-sanad-navy truncate">
                              {conv.name}
                            </p>
                            <span className="text-[10px] text-text-muted shrink-0">{conv.time}</span>
                          </div>
                          <p className="text-xs text-text-muted truncate mt-0.5">{conv.lastMessage}</p>
                        </div>
                        {conv.unread > 0 && (
                          <Badge variant="orange">{conv.unread}</Badge>
                        )}
                      </button>
                    )
                  })
                )}
              </div>
            </Card>

            {/* Active Chat Window */}
            <Card
              padding="md"
              className={cn(
                'md:col-span-8 lg:col-span-8 flex flex-col h-[72vh]',
                selectedId ? 'flex' : 'hidden md:flex'
              )}
            >
              {!selectedConv ? (
                <div className="m-auto w-full max-w-sm">
                  <EmptyState
                    icon={MessageSquare}
                    title={isAr ? 'اختر محادثة للبدء' : 'Select a Conversation'}
                    description={
                      isAr
                        ? 'اختر إحدى محادثاتك من القائمة الجانبية لعرض الرسائل والرد عليها.'
                        : 'Pick a thread from the sidebar to read and reply.'
                    }
                  />
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-3 pb-3 mb-3 border-b border-sanad-silver/70">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => setSelectedId('')}
                        className="md:hidden p-1.5 rounded-xl bg-sanad-bg text-sanad-navy"
                        aria-label="رجوع"
                      >
                        <BackArrow size={17} />
                      </button>
                      {selectedConv.isGroup ? (
                        <div className="w-10 h-10 rounded-full bg-sanad-navy text-white flex items-center justify-center shrink-0">
                          <Users size={18} />
                        </div>
                      ) : (
                        <Avatar
                          src={selectedConv.avatar || undefined}
                          name={selectedConv.name}
                          avatarType={selectedConv.avatarType || undefined}
                          size="sm"
                        />
                      )}
                      <div className="min-w-0">
                        <h2 className="font-kufi text-sm sm:text-base font-bold text-sanad-navy truncate">
                          {selectedConv.name}
                        </h2>
                        <p className="text-[11px] text-text-muted truncate">{selectedConv.role}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-3 pe-1 mb-3">
                    {loadingMsgs ? (
                      <LoadingState label={isAr ? 'جارٍ تحميل الرسائل...' : 'Loading messages...'} />
                    ) : messages.length === 0 ? (
                      <p className="text-xs text-text-muted text-center py-14">
                        {isAr ? 'لا توجد رسائل بعد. ابدأ المحادثة!' : 'No messages yet. Say hello!'}
                      </p>
                    ) : (
                      messages.map((m) => (
                        <div
                          key={m.id}
                          className={cn(
                            'max-w-[82%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm',
                            m.isMe
                              ? 'ms-auto bg-sanad-blue text-white'
                              : 'me-auto bg-sanad-bg border border-sanad-silver/80 text-sanad-navy'
                          )}
                        >
                          <p
                            className={cn(
                              'text-[10px] font-bold mb-1',
                              m.isMe ? 'text-white/80' : 'text-sanad-blue'
                            )}
                          >
                            {m.senderFullName || m.sender} • {m.time}
                          </p>
                          <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <form onSubmit={sendMessage} className="flex items-center gap-2 pt-2 border-t border-sanad-silver/60">
                    <Input
                      placeholder={isAr ? 'اكتب رسالتك هنا...' : 'Type your message...'}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                    />
                    <Button type="submit" variant="primary" isLoading={sending}>
                      <Send size={15} />
                    </Button>
                  </form>
                </>
              )}
            </Card>
          </div>
        </div>
      </div>
    </AppLayout>
  )
}
