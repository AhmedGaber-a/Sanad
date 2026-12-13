'use client'
import React, { useEffect } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

interface ModalProps {
  open: boolean
  onClose: () => void
  title?: string
  subtitle?: string
  icon?: React.ReactNode
  maxWidth?: 'sm' | 'md' | 'lg' | '2xl'
  children: React.ReactNode
  footer?: React.ReactNode
}

const WIDTHS = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  '2xl': 'max-w-2xl',
}

/**
 * Accessible, RTL-aware modal dialog (bottom-sheet on mobile, centered card on desktop).
 */
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  icon,
  maxWidth = 'lg',
  children,
  footer,
}: ModalProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-sanad-navy/60 backdrop-blur-sm animate-in"
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Dialog'}
      onClick={onClose}
    >
      <div
        className={cn(
          'bg-white w-full rounded-t-3xl sm:rounded-3xl shadow-2xl border border-sanad-silver overflow-hidden flex flex-col max-h-[90dvh]',
          WIDTHS[maxWidth]
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {(title || subtitle) && (
          <div className="px-4 sm:px-6 py-4 border-b border-sanad-silver/70 flex items-start justify-between gap-3 shrink-0 bg-white">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              {icon && (
                <div className="w-10 h-10 rounded-xl bg-sanad-blue-soft text-sanad-blue flex items-center justify-center shrink-0">
                  {icon}
                </div>
              )}
              <div className="min-w-0 flex-1">
                {title && <h2 className="font-kufi text-base sm:text-lg font-bold text-sanad-navy leading-snug break-words">{title}</h2>}
                {subtitle && <p className="text-xs text-text-muted leading-relaxed break-words mt-0.5">{subtitle}</p>}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-2 shrink-0 text-text-muted hover:text-sanad-navy hover:bg-sanad-bg rounded-xl transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        )}

        <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-w-0">{children}</div>

        {footer && (
          <div className="px-4 sm:px-6 py-4 border-t border-sanad-silver/70 bg-sanad-bg/50 flex flex-wrap items-center justify-end gap-2.5 sm:gap-3 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
