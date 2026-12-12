import React from 'react'
import { Users } from 'lucide-react'
import { Section2DFrame } from './Section2DFrame'

interface VisualProps {
  tone?: 'light' | 'navy' | 'blue' | 'beige'
  size?: 'sm' | 'md'
  className?: string
}

/** Clean 2D illustration showing cross-department student teamwork. */
export function TeamCollaborationVisual({ tone = 'blue', size = 'md', className }: VisualProps) {
  if (size === 'sm') {
    return (
      <Section2DFrame tone={tone} size="sm" className={className}>
        <div className="w-10 h-10 rounded-lg bg-white border border-sanad-silver flex items-center justify-center text-sanad-navy">
          <Users size={20} strokeWidth={1.8} />
        </div>
      </Section2DFrame>
    )
  }

  return (
    <Section2DFrame tone={tone} size={size} className={className}>
      <svg viewBox="0 0 220 110" className="w-full h-full max-w-[200px]" fill="none">
        <line x1="60" y1="55" x2="110" y2="34" stroke="#E5EAF0" strokeWidth="2" />
        <line x1="160" y1="55" x2="110" y2="34" stroke="#E5EAF0" strokeWidth="2" />
        <line x1="60" y1="55" x2="160" y2="76" stroke="#E5EAF0" strokeWidth="2" />
        <line x1="110" y1="34" x2="160" y2="76" stroke="#E5EAF0" strokeWidth="2" />

        <circle cx="110" cy="34" r="14" fill="#FFFFFF" stroke="#23364D" strokeWidth="2" />
        <circle cx="60" cy="58" r="13" fill="#FFFFFF" stroke="#E8894D" strokeWidth="2" />
        <circle cx="160" cy="70" r="13" fill="#FFFFFF" stroke="#5F927A" strokeWidth="2" />
        <circle cx="162" cy="38" r="9" fill="#EEF3F8" stroke="#344B63" strokeWidth="1.8" />
      </svg>
    </Section2DFrame>
  )
}
