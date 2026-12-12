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
        'rounded-2xl border p-6 sm:p-8 shadow-sanad',
        toneClass,
        className
      )}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-3xl">
          {badge && <div>{badge}</div>}
          <h1 className="font-kufi text-[1.5rem] leading-[1.6] sm:text-[1.85rem] sm:leading-[1.55] font-bold text-sanad-navy">
            {title}
          </h1>
          {subtitle && (
            <p className="text-sm sm:text-base text-text-body leading-[1.85] max-w-2xl">
              {subtitle}
            </p>
          )}
        </div>

        {(aside || actions) && (
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {aside}
            {actions}
          </div>
        )}
      </div>
    </section>
  )
}
