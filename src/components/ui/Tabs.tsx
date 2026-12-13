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
        className={cn('flex items-center gap-1 max-w-full overflow-x-auto border-b border-sanad-silver scrollbar-thin', className)}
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
                'inline-flex items-center gap-2 px-3.5 sm:px-4 py-3 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 -mb-px transition-colors',
                active
                  ? 'border-sanad-orange text-sanad-navy'
                  : 'border-transparent text-text-body hover:text-sanad-navy'
              )}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={cn(
                    'text-[11px] px-2 py-0.5 rounded-full font-bold tabular-nums',
                    active ? 'bg-sanad-blue-soft text-sanad-navy' : 'bg-sanad-bg text-text-body'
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
      className={cn('inline-flex max-w-full flex-wrap items-center gap-1 rounded-xl bg-white p-1 border border-sanad-silver shadow-sanad', className)}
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
              'inline-flex items-center gap-2 rounded-lg px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold max-w-full whitespace-normal text-center leading-snug transition-colors',
              active
                ? 'bg-sanad-blue-soft text-sanad-navy'
                : 'text-text-body hover:text-sanad-navy hover:bg-sanad-bg'
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={cn(
                  'text-[11px] px-2 py-0.5 rounded-full font-bold tabular-nums',
                  active ? 'bg-sanad-navy text-white' : 'bg-sanad-bg text-text-body border border-sanad-silver'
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
