import React from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'accent' | 'navy' | 'ghost' | 'outline' | 'danger' | 'secondary'
  size?: 'sm' | 'md' | 'lg'
  isLoading?: boolean
  fullWidth?: boolean
}

/**
 * Standardized Sanad action button with crisp contrast, loading spinner, and accessible focus states.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  fullWidth = false,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:scale-[0.98]'

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-sanad-blue text-white hover:bg-sanad-navy shadow-sm hover:shadow focus-visible:ring-sanad-blue',
    accent: 'bg-sanad-orange text-white hover:bg-sanad-orange-dark shadow-sm hover:shadow focus-visible:ring-sanad-orange',
    navy: 'bg-sanad-navy text-white hover:bg-sanad-blue shadow-sm focus-visible:ring-sanad-navy',
    secondary: 'bg-sanad-blue-soft text-sanad-blue hover:bg-sanad-blue/15 focus-visible:ring-sanad-blue',
    ghost: 'border border-sanad-silver bg-white text-sanad-navy hover:border-sanad-blue hover:bg-sanad-blue-soft focus-visible:ring-sanad-blue',
    outline: 'border-2 border-sanad-navy text-sanad-navy bg-transparent hover:bg-sanad-navy hover:text-white focus-visible:ring-sanad-navy',
    danger: 'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-600',
  }

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'text-xs sm:text-sm px-4 py-2',
    md: 'text-sm px-5 py-2.5',
    lg: 'text-sm sm:text-base px-7 py-3.5',
  }

  return (
    <button
      type={type}
      className={cn(base, variants[variant], sizes[size], fullWidth && 'w-full', className)}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" /> : null}
      {children}
    </button>
  )
}
