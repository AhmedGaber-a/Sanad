import React from 'react'
import { cn } from '@/lib/utils/cn'

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  hint?: string
  error?: string
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
}

export function Input({
  label,
  hint,
  error,
  leftIcon,
  rightIcon,
  className,
  id,
  ...props
}: InputProps) {
  const inputId = id || (label ? `input-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined)
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-semibold text-sanad-navy mb-1.5">
          {label}
        </label>
      )}
      <div className="relative">
        {leftIcon && (
          <span className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-text-muted">
            {leftIcon}
          </span>
        )}
        <input
          id={inputId}
          className={cn(
            'w-full rounded-xl border border-sanad-silver bg-white px-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted transition-colors',
            'focus:outline-none focus:ring-2 focus:ring-sanad-navy/25 focus:border-sanad-navy',
            'disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-sanad-bg',
            error && 'border-sanad-error focus:ring-sanad-error/30 focus:border-sanad-error',
            leftIcon && 'ps-10',
            rightIcon && 'pe-10',
            className
          )}
          {...props}
        />
        {rightIcon && (
          <span className="absolute end-3.5 top-1/2 -translate-y-1/2 text-text-muted flex items-center">
            {rightIcon}
          </span>
        )}
      </div>
      {hint && !error && <p className="mt-1.5 text-xs text-text-muted">{hint}</p>}
      {error && <p className="mt-1.5 text-xs font-medium text-[#9E4747]">{error}</p>}
    </div>
  )
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  error?: string
}

export function Select({ label, error, className, id, children, ...props }: SelectProps) {
  const selectId = id || (label ? `select-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined)
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={selectId} className="block text-sm font-semibold text-sanad-navy mb-1.5">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={cn(
          'w-full rounded-xl border border-sanad-silver bg-white px-3.5 py-2.5 text-sm text-text-primary transition-colors',
          'focus:outline-none focus:ring-2 focus:ring-sanad-navy/25 focus:border-sanad-navy',
          'disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-sanad-bg',
          error && 'border-sanad-error focus:ring-sanad-error/30',
          className
        )}
        {...props}
      >
        {children}
      </select>
      {error && <p className="mt-1.5 text-xs font-medium text-[#9E4747]">{error}</p>}
    </div>
  )
}

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
}

export function Textarea({ label, error, className, id, ...props }: TextareaProps) {
  const areaId = id || (label ? `textarea-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined)
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={areaId} className="block text-sm font-semibold text-sanad-navy mb-1.5">
          {label}
        </label>
      )}
      <textarea
        id={areaId}
        className={cn(
          'w-full rounded-xl border border-sanad-silver bg-white px-4 py-3 text-sm text-text-primary placeholder:text-text-muted transition-colors',
          'focus:outline-none focus:ring-2 focus:ring-sanad-navy/25 focus:border-sanad-navy',
          'disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-sanad-bg',
          error && 'border-sanad-error focus:ring-sanad-error/30',
          className
        )}
        {...props}
      />
      {error && <p className="mt-1.5 text-xs font-medium text-[#9E4747]">{error}</p>}
    </div>
  )
}
