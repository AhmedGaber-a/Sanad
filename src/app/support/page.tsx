'use client'
import React, { useCallback, useEffect, useState } from 'react'
import { LifeBuoy, Send, Clock, CheckCircle2, Loader2 } from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateDisplay'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

interface TicketItem {
  id: string
  subject: string
  status: 'OPEN' | 'IN_PROGRESS' | 'CLOSED' | string
  createdAt: string
}

export default function SupportTicketsPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  const [tickets, setTickets] = useState<TicketItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [subject, setSubject] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [notice, setNotice] = useState('')

  const loadTickets = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/tickets', { credentials: 'include', cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || (isAr ? 'تعذر تحميل التذاكر' : 'Failed to load tickets'))
      setTickets(Array.isArray(data.items) ? data.items : [])
    } catch (e) {
      setError(e instanceof Error ? e.message : (isAr ? 'حدث خطأ غير متوقع' : 'Unexpected error'))
    } finally {
      setLoading(false)
    }
  }, [isAr])

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      void loadTickets()
    } else if (!authLoading) {
      setLoading(false)
    }
  }, [authLoading, isAuthenticated, loadTickets])

  const submitTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!subject.trim() || submitting) return
    setSubmitting(true)
    setNotice('')
    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ subject: subject.trim() }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || (isAr ? 'تعذر إرسال التذكرة' : 'Failed to submit ticket'))
      setSubject('')
      setNotice(isAr ? 'تم إرسال تذكرتك لفريق الدعم في ERP بنجاح.' : 'Ticket submitted to ERP support.')
      await loadTickets()
    } catch (e) {
      setError(e instanceof Error ? e.message : (isAr ? 'تعذر الإرسال' : 'Submission failed'))
    } finally {
      setSubmitting(false)
    }
  }

  const statusBadge = (status: string) => {
    if (status === 'CLOSED') return <Badge variant="green">{isAr ? 'مغلقة' : 'Closed'}</Badge>
    if (status === 'IN_PROGRESS') return <Badge variant="orange">{isAr ? 'قيد المعالجة' : 'In Progress'}</Badge>
    return <Badge variant="blue">{isAr ? 'مفتوحة' : 'Open'}</Badge>
  }

  return (
    <AppLayout>
      <div className="bg-sanad-bg min-h-[82vh] py-8 sm:py-10">
        <div className="section-container space-y-6 max-w-4xl">
          <PageHeader
            tone="blue"
            badge={
              <Badge variant="orange">
                <LifeBuoy size={13} />
                <span>{isAr ? 'الدعم الفني والشكاوى' : 'Student Support'}</span>
              </Badge>
            }
            title={isAr ? 'تذاكر الدعم الفني' : 'Support Tickets'}
            subtitle={
              isAr
                ? 'أرسل استفسارك أو مشكلتك مباشرة إلى فريق الدعم في نظام ERP وتابع حالة معالجتها.'
                : 'Submit your inquiry directly to the ERP support team and track its status.'
            }
          />

          <Card padding="lg">
            <form onSubmit={submitTicket} className="space-y-3">
              <label className="block text-sm font-bold text-sanad-navy">
                {isAr ? 'تفاصيل التذكرة أو الاستفسار' : 'Ticket Subject / Details'}
              </label>
              <textarea
                rows={3}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={
                  isAr
                    ? 'اكتب مشكلتك أو استفسارك بوضوح ليصل مباشرة إلى فريق الدعم...'
                    : 'Describe your issue or inquiry...'
                }
                className="w-full rounded-xl border border-sanad-silver bg-sanad-bg p-3 text-sm focus:bg-white focus:border-sanad-navy focus:outline-none"
              />
              {notice && (
                <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 size={15} />
                  <span>{notice}</span>
                </p>
              )}
              <Button type="submit" variant="accent" isLoading={submitting} disabled={!subject.trim()}>
                <Send size={15} />
                <span>{isAr ? 'إرسال التذكرة للدعم' : 'Send Support Ticket'}</span>
              </Button>
            </form>
          </Card>

          {loading ? (
            <LoadingState label={isAr ? 'جارٍ تحميل التذاكر...' : 'Loading tickets...'} />
          ) : error ? (
            <ErrorState title={error} onRetry={loadTickets} />
          ) : tickets.length === 0 ? (
            <EmptyState
              icon={LifeBuoy}
              title={isAr ? 'لا توجد تذاكر دعم حالياً' : 'No support tickets yet'}
              description={
                isAr
                  ? 'يمكنك إرسال تذكرة من النموذج أعلاه عند الحاجة.'
                  : 'Use the form above whenever you need help.'
              }
            />
          ) : (
            <div className="space-y-3">
              {tickets.map((t) => (
                <Card key={t.id} padding="md" className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-bold text-sanad-navy">{t.subject}</p>
                    <p className="text-xs text-text-muted flex items-center gap-1">
                      <Clock size={12} />
                      <span>{new Date(t.createdAt).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')}</span>
                    </p>
                  </div>
                  {statusBadge(t.status)}
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
