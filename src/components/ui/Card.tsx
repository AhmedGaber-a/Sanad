import React from 'react'
import { cn } from '@/lib/utils/cn'

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'elevated' | 'outlined' | 'subtle' | 'softBlue' | 'softBeige' | 'navy'
  hover?: boolean
  padding?: 'none' | 'sm' | 'md' | 'lg'
}

const VARIANTS: Record<NonNullable<CardProps['variant']>, string> = {
  elevated: 'bg-white border border-sanad-silver shadow-sanad',
  outlined: 'bg-white border border-sanad-silver',
  subtle: 'bg-sanad-bg border border-sanad-silver',
  softBlue: 'bg-sanad-blue-soft border border-sanad-silver',
  softBeige: 'bg-sanad-beige border border-[#EAE2D8]',
  // Preserved key for graceful transition to light architectural surface
  navy: 'bg-sanad-blue-soft border border-sanad-silver text-text-primary shadow-sanad',
}

const PADDINGS: Record<NonNullable<CardProps['padding']>, string> = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
}

/**
 * Calm editorial surface container with hairline borders and soft shadows.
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
        'rounded-2xl min-w-0 max-w-full transition-all duration-200',
        VARIANTS[variant],
        PADDINGS[padding],
        hover && 'hover:border-sanad-blue/35 hover:shadow-sanad-lg',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}
