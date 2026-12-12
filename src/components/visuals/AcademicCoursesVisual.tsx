import React from 'react'
import { BookOpen } from 'lucide-react'
import { Section2DFrame } from './Section2DFrame'

interface VisualProps {
  tone?: 'light' | 'navy' | 'blue' | 'beige'
  size?: 'sm' | 'md'
  className?: string
}

/** Clean 2D illustration representing enrolled academic coursework. */
export function AcademicCoursesVisual({ tone = 'blue', size = 'md', className }: VisualProps) {
  if (size === 'sm') {
    return (
      <Section2DFrame tone={tone} size="sm" className={className}>
        <div className="w-10 h-10 rounded-lg bg-white border border-sanad-silver flex items-center justify-center text-sanad-navy">
          <BookOpen size={20} strokeWidth={1.8} />
        </div>
      </Section2DFrame>
    )
  }

  return (
    <Section2DFrame tone={tone} size={size} className={className}>
      <svg viewBox="0 0 220 110" className="w-full h-full max-w-[200px]" fill="none">
        <rect x="38" y="22" width="144" height="22" rx="6" fill="#FFFFFF" stroke="#E5EAF0" strokeWidth="2" />
        <rect x="48" y="30" width="54" height="6" rx="3" fill="#23364D" />
        <rect x="38" y="48" width="144" height="22" rx="6" fill="#F5E5DA" stroke="#E8894D" strokeOpacity="0.4" strokeWidth="1.5" />
        <rect x="48" y="56" width="68" height="6" rx="3" fill="#23364D" />
        <rect x="38" y="74" width="144" height="22" rx="6" fill="#FFFFFF" stroke="#E5EAF0" strokeWidth="2" />
        <rect x="48" y="82" width="44" height="6" rx="3" fill="#344B63" />
      </svg>
    </Section2DFrame>
  )
}
