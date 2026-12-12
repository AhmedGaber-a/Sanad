import React from 'react'
import { cn } from '@/lib/utils/cn'

interface Section2DFrameProps {
  children: React.ReactNode
  tone?: 'light' | 'blue' | 'beige' | 'navy'
  size?: 'sm' | 'md'
  className?: string
}

/**
 * Flat, calm 2D editorial visual container using hairline borders and soft light surfaces.
 * Contains zero 3D transforms or perspective effects.
 */
export function Section2DFrame({
  children,
  tone = 'blue',
  size = 'md',
  className,
}: Section2DFrameProps) {
  const bgClass =
    tone === 'beige'
      ? 'bg-sanad-beige border-[#E6DCD0]'
      : tone === 'light'
        ? 'bg-sanad-bg border-sanad-silver'
        : 'bg-sanad-blue-soft border-sanad-silver'

  return (
    <div
      aria-hidden="true"
      className={cn(
        'relative overflow-hidden rounded-xl border flex items-center justify-center select-none',
        size === 'sm' ? 'w-16 h-16 shrink-0' : 'w-full h-32',
        bgClass,
        className
      )}
    >
      <div className="w-full h-full flex items-center justify-center p-2">{children}</div>
    </div>
  )
}
