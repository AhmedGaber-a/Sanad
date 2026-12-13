'use client'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { Bell, CheckCheck, Trash2, ExternalLink } from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Tabs } from '@/components/ui/Tabs'
import { Avatar } from '@/components/ui/Avatar'
import { LoadingState, EmptyState, ErrorState } from '@/components/ui/StateDisplay'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'
import { cn } from '@/lib/utils/cn'

interface NotificationItem {
  id: string
  sender: string
  senderFullName?: string | null
  avatar?: string
  avatarType?: 'male' | 'female' | 'MALE' | 'FEMALE' | null
  category: 'community' | 'peers' | 'practical' | string
  title: string
  message: string
  messageAr?: string
  actionUrl?: string | null
  unread: boolean
  timeAgoAr?: string
  timeAgo?: string
}

export default function NotificationsPage() {
  const { user, isLoading: authLoading } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  const [category, setCategory] = useState<'all' | 'practical' | 'peers' | 'community'>('all')
  const [items, setItems] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async (cat = category) => {
    setLoading(true)
    setError('')
    try {
      const qs = cat !== 'all' ? `?category=${encodeURIComponent(cat)}` : ''
      const res = await fetch(`/api/notifications${qs}`, {
        credentials: 'include',
        cache: 'no-store',
      })
      if (!res.ok) {
        setError(isAr ? 'تعذر تحميل الإشعارات.' : 'Failed to load notifications.')
        return
      }
      const data = await res.json()
      setItems(Array.isArray(data.notifications) ? data.notifications : [])
      setUnreadCount(Number(data.unreadCount) || 0)
    } catch {
      setError(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!authLoading && user) {
      load(category)
    }
  }, [authLoading, user, category])

  const markAllRead = async () => {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ action: 'mark_all_read' }),
    })
    await load(category)
  }

  const markOneRead = async (id: string) => {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ id }),
    })
    await load(category)
  }

  const deleteOne = async (id: string) => {
    await fetch(`/api/notifications?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    await load(category)
  }

  return (
    <AppLayout>
      <div className="bg-sanad-bg min-h-screen py-8 sm:py-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="heading-page">
                {isAr ? 'الإشعارات والتنبيهات' : 'Notifications'}
              </h1>
              <p className="text-xs sm:text-sm text-text-muted mt-1">
                {unreadCount > 0
                  ? isAr
                    ? `لديك ${unreadCount} إشعارًا غير مقروء.`
                    : `You have ${unreadCount} unread notifications.`
                  : isAr
                    ? 'جميع إشعاراتك مقروءة ومحدّثة.'
                    : 'All caught up.'}
              </p>
            </div>
            {unreadCount > 0 && (
              <Button variant="secondary" size="sm" onClick={markAllRead}>
                <CheckCheck size={15} />
                <span>{isAr ? 'تحديد الكل كمقروء' : 'Mark All Read'}</span>
              </Button>
            )}
          </div>

          <Tabs
            value={category}
            onChange={setCategory}
            options={[
              { key: 'all', label: isAr ? 'الكل' : 'All' },
              { key: 'practical', label: isAr ? 'العملي' : 'Practical' },
              { key: 'peers', label: isAr ? 'التعاون والمهارات' : 'Peers & Skills' },
              { key: 'community', label: isAr ? 'المجتمع' : 'Community' },
            ]}
          />

          {loading ? (
            <LoadingState label={isAr ? 'جارٍ تحميل الإشعارات...' : 'Loading notifications...'} />
          ) : error ? (
            <ErrorState description={error} onRetry={() => load(category)} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={Bell}
              title={isAr ? 'لا توجد إشعارات حاليًا' : 'No Notifications Yet'}
              description={
                isAr
                  ? 'ستظهر هنا تحديثات مشروعاتك، طلبات التعاون، وتقييمات أعضاء هيئة التدريس.'
                  : 'Updates about projects, peer invites, and evaluations appear here.'
              }
            />
          ) : (
            <div className="space-y-3">
              {items.map((n) => (
                <Card
                  key={n.id}
                  padding="md"
                  className={cn(n.unread && 'border-s-4 border-s-sanad-blue bg-white')}
                >
                  <div className="flex items-start gap-3.5">
                    <Avatar
                      src={n.avatar || undefined}
                      name={n.senderFullName || n.sender}
                      avatarType={n.avatarType || undefined}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <h2 className="font-kufi text-sm font-bold text-sanad-navy leading-[1.55] break-words">
                            {n.title}
                          </h2>
                          {n.unread && <Badge variant="orange">{isAr ? 'جديد' : 'New'}</Badge>}
                        </div>
                        <span className="text-[11px] text-text-muted shrink-0">
                          {isAr ? n.timeAgoAr || n.timeAgo : n.timeAgo}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-text-body leading-relaxed break-words">
                        {isAr ? n.messageAr || n.message : n.message}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                        {n.actionUrl && (
                          <Link
                            href={n.actionUrl}
                            onClick={() => n.unread && markOneRead(n.id)}
                            className="inline-flex items-center gap-1 font-bold text-sanad-blue hover:underline"
                          >
                            <span>{isAr ? 'عرض التفاصيل' : 'Open'}</span>
                            <ExternalLink size={12} />
                          </Link>
                        )}
                        {n.unread && (
                          <button
                            type="button"
                            onClick={() => markOneRead(n.id)}
                            className="font-semibold text-text-muted hover:text-sanad-navy"
                          >
                            {isAr ? 'تحديد كمقروء' : 'Mark read'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteOne(n.id)}
                          className="inline-flex items-center gap-1 font-semibold text-text-muted hover:text-rose-600 ms-auto"
                        >
                          <Trash2 size={13} />
                          <span>{isAr ? 'حذف' : 'Dismiss'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
