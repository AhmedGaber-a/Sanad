import React from 'react'
import { ShieldCheck } from 'lucide-react'
import { Section2DFrame } from './Section2DFrame'

interface VisualProps {
  tone?: 'light' | 'navy' | 'blue' | 'beige'
  size?: 'sm' | 'md'
  className?: string
}

/** Clean 2D diagram illustrating strictly separate Academic vs Professional tracks. */
export function EvaluationVisual({ tone = 'blue', size = 'md', className }: VisualProps) {
  if (size === 'sm') {
    return (
      <Section2DFrame tone={tone} size="sm" className={className}>
        <div className="w-10 h-10 rounded-lg bg-white border border-sanad-silver flex items-center justify-center text-[#3F6C57]">
          <ShieldCheck size={20} strokeWidth={1.8} />
        </div>
      </Section2DFrame>
    )
  }

  return (
    <Section2DFrame tone={tone} size={size} className={className}>
      <svg viewBox="0 0 220 110" className="w-full h-full max-w-[200px]" fill="none">
        {/* Track A: Academic Evaluation */}
        <rect x="20" y="20" width="80" height="70" rx="10" fill="#FFFFFF" stroke="#E5EAF0" strokeWidth="2" />
        <rect x="32" y="34" width="46" height="6" rx="3" fill="#23364D" />
        <rect x="32" y="48" width="56" height="5" rx="2.5" fill="#EEF3F8" />
        <rect x="32" y="64" width="30" height="14" rx="5" fill="#EEF3F8" />

        {/* Strict Separation Divider */}
        <line x1="110" y1="24" x2="110" y2="86" stroke="#8A96A4" strokeWidth="1.5" strokeDasharray="4 4" />

        {/* Track B: Professional Evaluation */}
        <rect x="120" y="20" width="80" height="70" rx="10" fill="#FFFFFF" stroke="#E5EAF0" strokeWidth="2" />
        <rect x="132" y="34" width="46" height="6" rx="3" fill="#E8894D" />
        <rect x="132" y="48" width="56" height="5" rx="2.5" fill="#F5E5DA" />
        <rect x="132" y="64" width="30" height="14" rx="5" fill="#EDF5F1" />
      </svg>
    </Section2DFrame>
  )
}
