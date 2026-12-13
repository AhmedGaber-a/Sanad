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
    | 'beige'
  size?: 'sm' | 'md'
  className?: string
}

/**
 * Calm status and category pill badge matching the Sanad light palette.
 */
export function Badge({ children, variant = 'blue', size = 'sm', className }: BadgeProps) {
  const variants: Record<NonNullable<BadgeProps['variant']>, string> = {
    navy: 'bg-sanad-navy text-white',
    blue: 'bg-sanad-blue-soft text-sanad-navy border border-sanad-silver',
    orange: 'bg-sanad-orange-soft text-[#A95724] border border-sanad-orange/25',
    beige: 'bg-sanad-beige text-sanad-navy border border-[#E6DCD0]',
    silver: 'bg-sanad-bg text-text-body border border-sanad-silver',
    emerald: 'bg-[#EDF5F1] text-[#3F6C57] border border-sanad-success/25',
    amber: 'bg-[#FBF4E6] text-[#8F6521] border border-sanad-warning/30',
    red: 'bg-[#FAEEEE] text-[#9E4747] border border-sanad-error/30',
    slate: 'bg-sanad-bg text-text-body border border-sanad-silver',
    teal: 'bg-[#EDF5F1] text-[#3F6C57] border border-sanad-success/25',
    green: 'bg-[#EDF5F1] text-[#3F6C57] border border-sanad-success/25',
    pink: 'bg-[#FAEEEE] text-[#9E4747] border border-sanad-error/30',
    purple: 'bg-sanad-blue-soft text-sanad-blue border border-sanad-silver',
  }

  const sizeClass = size === 'sm' ? 'text-xs px-2.5 py-1' : 'text-xs sm:text-sm px-3 py-1 sm:px-3.5 sm:py-1.5'

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-semibold max-w-full whitespace-normal break-words text-center leading-snug',
        variants[variant],
        sizeClass,
        className
      )}
    >
      {children}
    </span>
  )
}
