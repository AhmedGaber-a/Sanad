import React from 'react'
import { ArrowLeftRight } from 'lucide-react'
import { Section2DFrame } from './Section2DFrame'

interface VisualProps {
  tone?: 'light' | 'navy' | 'blue' | 'beige'
  size?: 'sm' | 'md'
  className?: string
}

/** Clean 2D illustration representing peer-to-peer student skill exchange. */
export function SkillExchangeVisual({ tone = 'beige', size = 'md', className }: VisualProps) {
  if (size === 'sm') {
    return (
      <Section2DFrame tone={tone} size="sm" className={className}>
        <div className="w-10 h-10 rounded-lg bg-white border border-sanad-silver flex items-center justify-center text-sanad-orange-dark">
          <ArrowLeftRight size={20} strokeWidth={1.8} />
        </div>
      </Section2DFrame>
    )
  }

  return (
    <Section2DFrame tone={tone} size={size} className={className}>
      <svg viewBox="0 0 220 110" className="w-full h-full max-w-[200px]" fill="none">
        <rect x="24" y="24" width="64" height="62" rx="12" fill="#FFFFFF" stroke="#E5EAF0" strokeWidth="2" />
        <circle cx="56" cy="46" r="10" fill="#EEF3F8" stroke="#23364D" strokeWidth="1.8" />
        <rect x="38" y="65" width="36" height="7" rx="3.5" fill="#344B63" />

        <rect x="132" y="24" width="64" height="62" rx="12" fill="#FFFFFF" stroke="#E5EAF0" strokeWidth="2" />
        <circle cx="164" cy="46" r="10" fill="#F5E5DA" stroke="#E8894D" strokeWidth="1.8" />
        <rect x="146" y="65" width="36" height="7" rx="3.5" fill="#E8894D" />

        <path d="M96 48 H124 M118 43 L124 48 L118 53" stroke="#23364D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M124 63 H96 M102 58 L96 63 L102 68" stroke="#E8894D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Section2DFrame>
  )
}
