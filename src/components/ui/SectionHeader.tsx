import React from 'react'
import { cn } from '@/lib/utils/cn'
import { Badge } from './Badge'

interface SectionHeaderProps {
  label?: string
  title: string
  subtitle?: string
  align?: 'left' | 'center' | 'right'
  className?: string
}

export function SectionHeader({ label, title, subtitle, align = 'center', className }: SectionHeaderProps) {
  const alignClass =
    align === 'center' ? 'text-center mx-auto' : align === 'right' ? 'text-end' : 'text-start'

  return (
    <div className={cn('max-w-3xl', alignClass, className)}>
      {label && (
        <Badge variant="blue" className="mb-3.5">
          {label}
        </Badge>
      )}
      <h2 className="font-kufi text-[1.5rem] leading-[1.6] sm:text-[1.8rem] sm:leading-[1.58] lg:text-[2rem] lg:leading-[1.55] font-bold text-sanad-navy text-balance">
        {title}
      </h2>
      {subtitle && (
        <p className={cn('mt-3 text-sm sm:text-base text-text-body leading-[1.85]', align === 'center' && 'max-w-2xl mx-auto')}>
          {subtitle}
        </p>
      )}
    </div>
  )
}
