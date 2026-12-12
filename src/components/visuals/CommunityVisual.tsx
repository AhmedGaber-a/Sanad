import React from 'react'
import { MessageSquare } from 'lucide-react'
import { Section2DFrame } from './Section2DFrame'

interface VisualProps {
  tone?: 'light' | 'navy' | 'blue' | 'beige'
  size?: 'sm' | 'md'
  className?: string
}

/** Clean 2D illustration representing calm student community dialogue. */
export function CommunityVisual({ tone = 'blue', size = 'md', className }: VisualProps) {
  if (size === 'sm') {
    return (
      <Section2DFrame tone={tone} size="sm" className={className}>
        <div className="w-10 h-10 rounded-lg bg-white border border-sanad-silver flex items-center justify-center text-sanad-navy">
          <MessageSquare size={20} strokeWidth={1.8} />
        </div>
      </Section2DFrame>
    )
  }

  return (
    <Section2DFrame tone={tone} size={size} className={className}>
      <svg viewBox="0 0 220 110" className="w-full h-full max-w-[200px]" fill="none">
        <rect x="28" y="20" width="112" height="44" rx="10" fill="#FFFFFF" stroke="#E5EAF0" strokeWidth="2" />
        <rect x="42" y="34" width="62" height="6" rx="3" fill="#23364D" />
        <rect x="42" y="46" width="84" height="5" rx="2.5" fill="#8A96A4" />

        <rect x="82" y="54" width="110" height="40" rx="10" fill="#FFFFFF" stroke="#E5EAF0" strokeWidth="2" />
        <circle cx="98" cy="74" r="6" fill="#F5E5DA" stroke="#E8894D" strokeWidth="1.5" />
        <rect x="112" y="71" width="64" height="6" rx="3" fill="#344B63" />
      </svg>
    </Section2DFrame>
  )
}
