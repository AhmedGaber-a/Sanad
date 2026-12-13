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
 * Unified calm EdTech action button adhering to Sanad's palette:
 * Navy (#23364D) for structural CTAs, Muted Orange (#E8894D) sparingly for focal primary CTAs.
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
    'inline-flex items-center justify-center gap-2 min-w-0 max-w-full whitespace-normal text-center leading-snug font-semibold rounded-xl transition-colors duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2'

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-sanad-navy text-white hover:bg-sanad-blue shadow-sanad focus-visible:ring-sanad-navy',
    accent:
      'bg-sanad-orange text-white hover:bg-sanad-orange-dark shadow-sanad focus-visible:ring-sanad-orange',
    navy:
      'bg-sanad-navy text-white hover:bg-sanad-blue shadow-sanad focus-visible:ring-sanad-navy',
    secondary:
      'bg-sanad-blue-soft text-sanad-navy border border-sanad-silver hover:bg-[#E3EBF4] focus-visible:ring-sanad-blue',
    ghost:
      'border border-sanad-silver bg-white text-text-primary hover:border-sanad-blue/40 hover:bg-sanad-bg focus-visible:ring-sanad-blue',
    outline:
      'border border-sanad-navy text-sanad-navy bg-transparent hover:bg-sanad-blue-soft focus-visible:ring-sanad-navy',
    danger:
      'bg-sanad-error text-white hover:bg-[#B85B5B] focus-visible:ring-sanad-error',
  }

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'text-xs sm:text-sm px-3.5 py-2',
    md: 'text-sm px-5 py-2.5',
    lg: 'text-sm sm:text-base px-6 py-3',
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
