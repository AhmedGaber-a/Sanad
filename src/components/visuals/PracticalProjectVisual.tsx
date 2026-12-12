import React from 'react'
import { FolderKanban } from 'lucide-react'
import { Section2DFrame } from './Section2DFrame'

interface VisualProps {
  tone?: 'light' | 'navy' | 'blue' | 'beige'
  size?: 'sm' | 'md'
  className?: string
}

/** Clean 2D icon composition representing practical course-linked projects. */
export function PracticalProjectVisual({ tone = 'blue', size = 'md', className }: VisualProps) {
  if (size === 'sm') {
    return (
      <Section2DFrame tone={tone} size="sm" className={className}>
        <div className="w-10 h-10 rounded-lg bg-white border border-sanad-silver flex items-center justify-center text-sanad-navy">
          <FolderKanban size={20} strokeWidth={1.8} />
        </div>
      </Section2DFrame>
    )
  }

  return (
    <Section2DFrame tone={tone} size={size} className={className}>
      <svg viewBox="0 0 220 110" className="w-full h-full max-w-[200px]" fill="none">
        <rect x="28" y="18" width="164" height="74" rx="10" fill="#FFFFFF" stroke="#E5EAF0" strokeWidth="2" />
        <path d="M28 38 H192" stroke="#E5EAF0" strokeWidth="1.5" />
        <rect x="44" y="25" width="38" height="6" rx="3" fill="#23364D" />
        <circle cx="176" cy="28" r="4" fill="#E8894D" />
        <rect x="44" y="50" width="90" height="8" rx="4" fill="#EEF3F8" />
        <rect x="44" y="66" width="66" height="8" rx="4" fill="#F5E5DA" />
        <rect x="148" y="52" width="30" height="22" rx="6" fill="#23364D" />
        <path d="M158 63 L162 67 L169 59" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Section2DFrame>
  )
}
