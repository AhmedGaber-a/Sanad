import React from 'react'
import { cn } from '@/lib/utils/cn'

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'elevated' | 'outlined' | 'subtle' | 'navy'
  hover?: boolean
  padding?: 'none' | 'sm' | 'md' | 'lg'
}

const VARIANTS: Record<NonNullable<CardProps['variant']>, string> = {
  elevated: 'bg-white border border-sanad-silver/80 shadow-sanad',
  outlined: 'bg-white border border-sanad-silver',
  subtle: 'bg-sanad-bg border border-sanad-silver/70',
  navy: 'bg-sanad-navy text-white border border-white/10 shadow-sanad-lg',
}

const PADDINGS: Record<NonNullable<CardProps['padding']>, string> = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
}

/**
 * Standardized surface container for cards, panels, and metrics.
 */
export function Card({
  variant = 'elevated',
  hover = false,
  padding = 'md',
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl transition-all duration-200',
        VARIANTS[variant],
        PADDINGS[padding],
        hover && 'hover:-translate-y-0.5 hover:shadow-sanad-lg hover:border-sanad-blue/30',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}
