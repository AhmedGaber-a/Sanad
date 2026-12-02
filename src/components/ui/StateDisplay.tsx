'use client'
import React from 'react'
import { AlertCircle, Loader2, Inbox, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { Button } from './Button'

export function LoadingState({
  label = 'جارٍ التحميل...',
  className,
}: {
  label?: string
  className?: string
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('flex flex-col items-center justify-center py-16 px-4 text-center', className)}
    >
      <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-sanad-blue-soft text-sanad-blue mb-3">
        <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
      </div>
      <p className="text-sm font-semibold text-text-muted">{label}</p>
    </div>
  )
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon | React.ComponentType<{ className?: string; size?: number | string }>
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'bg-white rounded-3xl border border-sanad-silver/80 p-10 sm:p-12 text-center shadow-sanad',
        className
      )}
    >
      <div className="w-16 h-16 rounded-2xl bg-sanad-blue-soft text-sanad-blue flex items-center justify-center mx-auto mb-4">
        <Icon size={28} aria-hidden="true" />
      </div>
      <h3 className="font-kufi text-lg font-bold text-sanad-navy mb-2">{title}</h3>
      {description && (
        <p className="text-sm text-text-muted max-w-md mx-auto leading-relaxed mb-5">{description}</p>
      )}
      {action && <div className="flex justify-center gap-3">{action}</div>}
    </div>
  )
}

export function ErrorState({
  title = 'تعذر تحميل البيانات',
  description,
  onRetry,
  retryLabel = 'إعادة المحاولة',
  className,
}: {
  title?: string
  description?: string
  onRetry?: () => void
  retryLabel?: string
  className?: string
}) {
  return (
    <div
      role="alert"
      className={cn(
        'bg-white rounded-3xl border border-rose-200 p-8 sm:p-10 text-center shadow-sanad',
        className
      )}
    >
      <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
        <AlertCircle size={26} aria-hidden="true" />
      </div>
      <h3 className="font-kufi text-lg font-bold text-sanad-navy mb-2">{title}</h3>
      {description && <p className="text-sm text-text-muted max-w-md mx-auto mb-5">{description}</p>}
      {onRetry && (
        <Button variant="primary" size="sm" onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </div>
  )
}

export function Tooltip({
  content,
  children,
  className,
}: {
  content: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <span className={cn('relative inline-flex group/tip', className)}>
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full start-1/2 -translate-x-1/2 rtl:translate-x-1/2 mb-2 px-2.5 py-1 rounded-lg bg-sanad-navy text-white text-[11px] font-medium whitespace-nowrap opacity-0 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100 transition-opacity shadow-md z-30"
      >
        {content}
      </span>
    </span>
  )
}
