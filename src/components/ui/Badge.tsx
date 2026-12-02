import React from 'react'
import { cn } from '@/lib/utils/cn'

export interface BadgeProps {
  children: React.ReactNode
  variant?:
    | 'navy'
    | 'blue'
    | 'orange'
    | 'silver'
    | 'emerald'
    | 'amber'
    | 'red'
    | 'slate'
    | 'teal'
    | 'green'
    | 'pink'
    | 'purple'
  size?: 'sm' | 'md'
  className?: string
}

/**
 * Standardized status and taxonomy pill following the Sanad palette.
 */
export function Badge({ children, variant = 'blue', size = 'sm', className }: BadgeProps) {
  const variants: Record<NonNullable<BadgeProps['variant']>, string> = {
    navy: 'bg-sanad-navy text-white',
    blue: 'bg-sanad-blue-soft text-sanad-blue ring-1 ring-inset ring-sanad-blue/15',
    orange: 'bg-orange-50 text-sanad-orange-dark ring-1 ring-inset ring-sanad-orange/25',
    silver: 'bg-slate-100 text-sanad-navy ring-1 ring-inset ring-sanad-silver',
    emerald: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20',
    amber: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/25',
    red: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20',
    slate: 'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-300/60',
    teal: 'bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-600/20',
    green: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20',
    pink: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20',
    purple: 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-600/20',
  }

  const sizeClass = size === 'sm' ? 'text-xs px-3 py-1' : 'text-sm px-3.5 py-1.5'

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-semibold whitespace-nowrap',
        variants[variant],
        sizeClass,
        className
      )}
    >
      {children}
    </span>
  )
}
