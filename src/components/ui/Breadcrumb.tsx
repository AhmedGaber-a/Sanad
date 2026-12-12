'use client'
import React from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useLanguage } from '@/lib/context/LanguageContext'
import { cn } from '@/lib/utils/cn'

export interface BreadcrumbItem {
  label: string
  href?: string
}

export function Breadcrumb({ items, className }: { items: BreadcrumbItem[]; className?: string }) {
  const { lang } = useLanguage()
  const Separator = lang === 'ar' ? ChevronLeft : ChevronRight

  return (
    <nav aria-label="Breadcrumb" className={cn('flex items-center flex-wrap gap-1.5 text-xs text-text-muted', className)}>
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1
        return (
          <React.Fragment key={`${item.label}-${idx}`}>
            {idx > 0 && <Separator size={14} className="shrink-0 opacity-70" aria-hidden="true" />}
            {item.href && !isLast ? (
              <Link href={item.href} className="hover:text-sanad-navy font-medium transition-colors">
                {item.label}
              </Link>
            ) : (
              <span className={cn(isLast && 'text-sanad-navy font-semibold')}>{item.label}</span>
            )}
          </React.Fragment>
        )
      })}
    </nav>
  )
}
