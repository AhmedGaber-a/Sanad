'use client'
import React from 'react'
import { cn } from '@/lib/utils/cn'

interface PageHeaderProps {
  badge?: React.ReactNode
  title: string
  subtitle?: string
  actions?: React.ReactNode
  aside?: React.ReactNode
  tone?: 'white' | 'blue' | 'beige'
  className?: string
}

/**
 * Unified calm editorial header card for all Sanad Web pages.
 * Replaces heavy dark surfaces with light architectural clarity.
 */
export function PageHeader({
  badge,
  title,
  subtitle,
  actions,
  aside,
  tone = 'white',
  className,
}: PageHeaderProps) {
  const toneClass =
    tone === 'blue'
      ? 'bg-sanad-blue-soft border-sanad-silver'
      : tone === 'beige'
        ? 'bg-sanad-beige border-[#E6DCD0]'
        : 'bg-white border-sanad-silver'

  return (
    <section
      className={cn(
        'rounded-2xl border p-5 sm:p-8 shadow-sanad min-w-0 max-w-full',
        toneClass,
        className
      )}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6 min-w-0">
        <div className="space-y-2.5 max-w-3xl min-w-0 w-full">
          {badge && <div className="max-w-full">{badge}</div>}
          <h1 className="heading-page break-words">
            {title}
          </h1>
          {subtitle && (
            <p className="body-editorial max-w-2xl break-words">
              {subtitle}
            </p>
          )}
        </div>

        {(aside || actions) && (
          <div className="flex flex-wrap items-center gap-3 shrink-0 max-w-full">
            {aside}
            {actions}
          </div>
        )}
      </div>
    </section>
  )
}
