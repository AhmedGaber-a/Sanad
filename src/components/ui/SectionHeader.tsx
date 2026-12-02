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
      <h2 className="font-kufi text-2xl sm:text-3xl lg:text-4xl font-extrabold text-sanad-navy leading-[1.4] text-balance">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-3.5 text-sm sm:text-base text-text-body leading-[1.85] max-w-2xl mx-auto">
          {subtitle}
        </p>
      )}
    </div>
  )
}
