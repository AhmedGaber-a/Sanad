'use client'
import React, { useCallback, useEffect, useState } from 'react'
import { LifeBuoy } from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

interface Ticket {
  id: string
  subject: string
  description: string | null
  status: 'OPEN' | 'IN_PROGRESS' | 'CLOSED' | string
  createdAt: string
}

const STATUS_AR: Record<string, string> = { OPEN: 'مفتوحة', IN_PROGRESS: 'جاري العمل عليها', CLOSED: 'مغلقة' }
const STATUS_EN: Record<string, string> = { OPEN: 'Open', IN_PROGRESS: 'In progress', CLOSED: 'Closed' }

export default function SupportPage() {
  const { user, isLoading: authLoading } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  const [tickets, setTickets] = useState<Ticket[]>([])
  const [subject, setSubject] = useState('')
  const [description, setDescription] = useState('')
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/support/tickets', { credentials: 'include', cache: 'no-store' })
      if (res.ok) setTickets((await res.json()).items ?? [])
    } catch {
      // the list is optional, the form still works
    }
  }, [])

  useEffect(() => {
    if (user) void load()
  }, [user, load])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSending(true)
    setMessage(null)
    try {
      const res = await fetch('/api/support/tickets', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, description }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMessage({ ok: false, text: data.error || (isAr ? 'تعذر إرسال الطلب. حاول مرة أخرى.' : 'Could not send your request. Please try again.') })
      } else {
        setSubject('')
        setDescription('')
        setMessage({ ok: true, text: isAr ? 'وصل طلبك. هنرد عليك في أقرب وقت.' : 'Your request was received. We will get back to you soon.' })
        void load()
      }
    } catch {
      setMessage({ ok: false, text: isAr ? 'مشكلة في الاتصال. حاول مرة أخرى.' : 'Connection problem. Please try again.' })
    } finally {
      setSending(false)
    }
  }

  const field = 'w-full rounded-xl border border-sanad-silver bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sanad-blue'

  return (
    <AppLayout>
      <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
        <div className="flex items-center gap-3">
          <LifeBuoy className="h-6 w-6 text-sanad-blue" aria-hidden />
          <h1 className="text-2xl font-bold text-sanad-navy">{isAr ? 'الدعم' : 'Support'}</h1>
        </div>

        {!authLoading && !user ? (
          <Card padding="md">
            <p className="text-sm text-sanad-navy">{isAr ? 'سجّل الدخول عشان تبعت طلب دعم.' : 'Sign in to send a support request.'}</p>
          </Card>
        ) : (
          <>
            <Card padding="md">
              <form onSubmit={submit} className="space-y-4">
                <div>
                  <label htmlFor="support-subject" className="mb-1 block text-sm font-semibold text-sanad-navy">
                    {isAr ? 'العنوان' : 'Subject'}
                  </label>
                  <input id="support-subject" className={field} value={subject} maxLength={150} required
                    onChange={(e) => setSubject(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="support-description" className="mb-1 block text-sm font-semibold text-sanad-navy">
                    {isAr ? 'التفاصيل' : 'Details'}
                  </label>
                  <textarea id="support-description" className={field} rows={5} value={description} maxLength={3000} required
                    onChange={(e) => setDescription(e.target.value)} />
                </div>
                {message && (
                  <p role="status" className={message.ok ? 'text-sm text-green-700' : 'text-sm text-red-600'}>{message.text}</p>
                )}
                <Button type="submit" isLoading={sending} disabled={sending}>
                  {isAr ? 'إرسال' : 'Send'}
                </Button>
              </form>
            </Card>

            {tickets.length > 0 && (
              <section aria-label={isAr ? 'طلباتي' : 'My requests'} className="space-y-3">
                <h2 className="text-lg font-bold text-sanad-navy">{isAr ? 'طلباتي' : 'My requests'}</h2>
                {tickets.map((t) => (
                  <Card key={t.id} variant="outlined" padding="sm">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 break-words font-semibold text-sanad-navy">{t.subject}</p>
                      <Badge>{(isAr ? STATUS_AR : STATUS_EN)[t.status] ?? t.status}</Badge>
                    </div>
                    {t.description && <p className="mt-1 break-words text-sm text-sanad-navy/80">{t.description}</p>}
                  </Card>
                ))}
              </section>
            )}
          </>
        )}
      </div>
    </AppLayout>
  )
}
