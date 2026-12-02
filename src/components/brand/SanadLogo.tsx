import React from 'react'
import Image from 'next/image'
import { cn } from '@/lib/utils/cn'

interface SanadLogoProps {
  /** 'light' places the transparent logo on bright surfaces; 'dark' wraps it cleanly for dark navy surfaces */
  variant?: 'light' | 'dark'
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  priority?: boolean
  className?: string
}

const SIZE_CLASSES: Record<NonNullable<SanadLogoProps['size']>, string> = {
  xs: 'h-7 w-auto',
  sm: 'h-9 w-auto',
  md: 'h-11 w-auto',
  lg: 'h-14 w-auto',
  xl: 'h-24 w-auto',
}

/**
 * Official Sanad brand emblem (/assets/sanad-logo.png) rendered at its natural 1024:752 aspect ratio.
 */
export function SanadLogo({
  variant = 'light',
  size = 'md',
  priority = false,
  className,
}: SanadLogoProps) {
  const img = (
    <Image
      src="/assets/sanad-logo.png"
      alt="شعار منصة سند | Sanad Logo"
      width={1024}
      height={752}
      priority={priority}
      className={cn('object-contain select-none', SIZE_CLASSES[size], className)}
    />
  )

  if (variant === 'dark') {
    return (
      <span className="inline-flex items-center justify-center rounded-2xl bg-white/95 px-3.5 py-2 shadow-sm ring-1 ring-white/20">
        {img}
      </span>
    )
  }

  return <span className="inline-flex items-center">{img}</span>
}
