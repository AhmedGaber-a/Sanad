'use client'
import React, { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Loader2, Inbox, type LucideIcon } from 'lucide-react'
import { useAuth } from '@/lib/context/AuthContext'
import { cn } from '@/lib/utils/cn'

export type Student = {
  id: string
  name: string
  fullName: string | null
  college: string
  academicYear: number | null
}

export type Draft = { grade: string; feedback: string }
export type Notice = { type: 'ok' | 'err'; text: string } | null

export function studentName(s: Student) {
  return (s.fullName || s.name).trim()
}

export async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`)
  return data
}

export function parseGrade(raw: string, max: number): number | null {
  const t = raw.trim()
  if (t === '') return null
  const n = Number(t)
  if (!Number.isInteger(n) || n < 0 || n > max) return null
  return n
}

const TONE = {
  neutral: 'bg-slate-100 text-sanad-navy ring-sanad-silver',
  gray: 'bg-slate-100 text-slate-700 ring-slate-300/70',
  brand: 'bg-sanad-blue-soft text-sanad-blue ring-sanad-blue/20',
  blue: 'bg-sanad-blue-soft text-sanad-blue ring-sanad-blue/20',
  ok: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  warn: 'bg-orange-50 text-sanad-orange-dark ring-orange-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-rose-50 text-rose-700 ring-rose-200',
} as const

export function Pill({
  children,
  tone = 'neutral',
}: {
  children: React.ReactNode
  tone?: keyof typeof TONE
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset max-w-full whitespace-normal text-center leading-snug',
        TONE[tone] || TONE.neutral
      )}
    >
      {children}
    </span>
  )
}

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }) {
  const parts = name.trim().split(/\s+/)
  const letters = ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '؟'
  return (
    <div
      className={cn(
        'grid shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-sanad-navy to-sanad-blue font-bold text-white shadow-sm',
        size === 'sm' ? 'h-9 w-9 text-xs' : 'h-11 w-11 text-sm'
      )}
    >
      {letters}
    </div>
  )
}

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0 rounded-2xl bg-white border border-sanad-silver/80 shadow-sanad', className)}>
      {children}
    </div>
  )
}

export function EmptyState({
  icon: Icon = Inbox,
  children,
  title,
  description,
  hint,
  action,
}: {
  icon?: LucideIcon | React.ComponentType<{ className?: string; size?: number | string }>
  children?: React.ReactNode
  title?: string
  description?: string
  hint?: string
  action?: React.ReactNode
}) {
  const subtitle = description || hint
  return (
    <Card className="px-6 py-14 text-center">
      <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-sanad-blue-soft text-sanad-blue">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      {title && <p className="font-kufi mt-4 text-base font-bold text-sanad-navy">{title}</p>}
      {children && <div className="mx-auto mt-3 max-w-md text-sm font-medium text-text-muted">{children}</div>}
      {subtitle && <p className="mx-auto mt-1.5 max-w-md text-xs text-text-muted leading-relaxed">{subtitle}</p>}
      {action && <div className="mt-5">{action}</div>}
    </Card>
  )
}

export function PageHeader({
  title,
  subtitle,
  meta,
  actions,
}: {
  title: string
  subtitle?: string
  meta?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 pb-2 min-w-0">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="heading-page break-words">
            {title}
          </h1>
          {meta}
        </div>
        {subtitle && <p className="mt-1.5 text-xs sm:text-sm text-text-muted leading-relaxed break-words">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 max-w-full">{actions}</div>}
    </div>
  )
}

export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label?: string
  value: T
  onChange: (v: T) => void
  options: ReadonlyArray<{ value: T; label: string; count?: number } | readonly [T, string]>
}) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {label && <span className="text-xs font-bold text-text-muted">{label}</span>}
      <div className="inline-flex flex-wrap rounded-2xl bg-slate-100/90 p-1.5 border border-sanad-silver/60">
        {options.map((raw) => {
          const item = Array.isArray(raw)
            ? { value: raw[0] as T, label: raw[1] as string, count: undefined }
            : (raw as { value: T; label: string; count?: number })
          const active = item.value === value
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => onChange(item.value)}
              className={cn(
                'rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all',
                active
                  ? 'bg-white text-sanad-navy shadow-sm ring-1 ring-sanad-silver/80'
                  : 'text-text-muted hover:text-sanad-navy'
              )}
            >
              {item.label}
              {item.count !== undefined && (
                <span
                  className={cn(
                    'ms-1.5 rounded-full px-2 py-0.5 text-[11px] tabular-nums',
                    active ? 'bg-sanad-blue-soft text-sanad-blue' : 'bg-white text-slate-600'
                  )}
                >
                  {item.count}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card className="px-4 py-3.5">
      <p className="text-[11px] font-semibold text-text-muted">{label}</p>
      <p className="font-kufi mt-1 text-2xl font-extrabold text-sanad-navy tabular-nums">{value}</p>
    </Card>
  )
}

export function NoticeBar({ notice }: { notice: Notice }) {
  if (!notice) return null
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'fixed bottom-5 end-5 z-50 flex items-center gap-2.5 rounded-2xl px-4 py-3 text-xs font-bold shadow-sanad-lg border max-w-[calc(100vw-2rem)]',
        notice.type === 'ok'
          ? 'bg-sanad-navy text-white border-white/15'
          : 'bg-rose-600 text-white border-rose-400'
      )}
    >
      {notice.type === 'ok' && <Check className="h-4 w-4 text-emerald-400" />}
      <span>{notice.text}</span>
    </div>
  )
}

export function GradeEditor({
  max,
  draft,
  saving,
  onChange,
  onSave,
}: {
  max: number
  draft: Draft
  saving: boolean
  onChange: (next: Draft) => void
  onSave: () => void
}) {
  const bad = draft.grade.trim() !== '' && parseGrade(draft.grade, max) === null
  const canSave = !saving && parseGrade(draft.grade, max) !== null

  return (
    <div className="flex flex-wrap items-center gap-2 pt-3 mt-3 border-t border-sanad-silver/60">
      <div className="flex items-center gap-1.5">
        <input
          type="number"
          min={0}
          max={max}
          step={1}
          dir="ltr"
          placeholder="0"
          value={draft.grade}
          onChange={(e) => onChange({ ...draft, grade: e.target.value })}
          className={cn(
            'w-20 rounded-xl border bg-white px-3 py-2 text-center text-sm font-bold text-sanad-navy focus:outline-none focus:ring-2',
            bad
              ? 'border-rose-400 focus:ring-rose-400'
              : 'border-sanad-silver focus:border-sanad-blue focus:ring-sanad-blue'
          )}
        />
        <span className="text-xs font-bold text-text-muted">/ {max}</span>
      </div>

      <input
        type="text"
        placeholder="ملاحظات أكاديمية للطالب (اختياري)..."
        value={draft.feedback}
        onChange={(e) => onChange({ ...draft, feedback: e.target.value })}
        className="flex-1 min-w-[180px] rounded-xl border border-sanad-silver bg-white px-3.5 py-2 text-xs text-sanad-navy placeholder:text-slate-400 focus:border-sanad-blue focus:outline-none focus:ring-2 focus:ring-sanad-blue"
      />

      <button
        type="button"
        disabled={!canSave}
        onClick={onSave}
        className="inline-flex items-center gap-1.5 rounded-xl bg-sanad-blue px-4 py-2 text-xs font-bold text-white hover:bg-sanad-navy disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
      >
        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
        <span>حفظ الدرجة</span>
      </button>
    </div>
  )
}

export function useDoctorGate() {
  const { user, isLoading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (isLoading) return
    if (!user) router.replace('/auth/login?redirect=/instructor')
    else if (user.userRole !== 'INSTRUCTOR') router.replace('/dashboard')
  }, [isLoading, user, router])

  const isDoctor = !isLoading && user?.userRole === 'INSTRUCTOR'
  const gate = isLoading ? (
    <div className="py-20 text-center text-sm font-semibold text-text-muted">جارٍ التحقق من الصلاحية...</div>
  ) : !isDoctor ? (
    <div className="py-20 text-center text-sm font-semibold text-text-muted">جارٍ التوجيه...</div>
  ) : null

  return {
    isAuthenticated: !!user,
    isLoading,
    isDoctor,
    ready: isDoctor,
    user,
    gate,
  }
}
