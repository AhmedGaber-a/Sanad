'use client'

import React, { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils/cn'

interface MotionWrapperProps {
  children: React.ReactNode
  className?: string
  delayMs?: number
}

/**
 * Gentle GPU-friendly viewport entrance animation honoring prefers-reduced-motion.
 * Renders visible content immediately on server/first paint with zero layout shift.
 */
export function MotionWrapper({
  children,
  className,
  delayMs = 0,
}: MotionWrapperProps) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [revealed, setRevealed] = useState<boolean>(true)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      setRevealed(true)
      return
    }

    const rect = el.getBoundingClientRect()
    if (rect.top < window.innerHeight * 0.92) {
      setRevealed(true)
      return
    }

    setRevealed(false)
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setRevealed(true)
          observer.disconnect()
        }
      },
      { threshold: 0.08 }
    )
    observer.observe(el)

    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={cn(
        'transition-all duration-500 ease-out will-change-transform',
        revealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3',
        className
      )}
    >
      {children}
    </div>
  )
}
