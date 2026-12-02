'use client'
import React from 'react'
import { cn } from '@/lib/utils/cn'

export interface TabOption<T extends string> {
  key: T
  label: string
  icon?: React.ReactNode
  badge?: number | string
}

interface TabsProps<T extends string> {
  options: TabOption<T>[]
  value: T
  onChange: (next: T) => void
  variant?: 'pills' | 'underline'
  className?: string
}

export function Tabs<T extends string>({
  options,
  value,
  onChange,
  variant = 'pills',
  className,
}: TabsProps<T>) {
  if (variant === 'underline') {
    return (
      <div
        role="tablist"
        className={cn('flex items-center gap-1 overflow-x-auto border-b border-sanad-silver scrollbar-thin', className)}
      >
        {options.map((tab) => {
          const active = value === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.key)}
              className={cn(
                'inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold whitespace-nowrap border-b-2 -mb-px transition-colors',
                active
                  ? 'border-sanad-blue text-sanad-blue'
                  : 'border-transparent text-text-muted hover:text-sanad-navy'
              )}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={cn(
                    'text-[11px] px-2 py-0.5 rounded-full font-bold tabular-nums',
                    active ? 'bg-sanad-blue-soft text-sanad-blue' : 'bg-slate-100 text-slate-600'
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <div
      role="tablist"
      className={cn('inline-flex flex-wrap items-center gap-1.5 rounded-2xl bg-slate-100/90 p-1.5 border border-sanad-silver/60', className)}
    >
      {options.map((tab) => {
        const active = value === tab.key
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.key)}
            className={cn(
              'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-all',
              active
                ? 'bg-white text-sanad-navy shadow-sm ring-1 ring-sanad-silver/80'
                : 'text-text-muted hover:text-sanad-navy'
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={cn(
                  'text-[11px] px-2 py-0.5 rounded-full font-bold tabular-nums',
                  active ? 'bg-sanad-blue text-white' : 'bg-white text-slate-600'
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
