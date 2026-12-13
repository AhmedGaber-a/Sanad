'use client'
import React from 'react'
import { AppLayout } from '@/components/layout/AppLayout'
import { HeroSection } from '@/components/home/HeroSection'
import { ProblemGapSection } from '@/components/home/ProblemGapSection'
import { FeaturesSection } from '@/components/home/FeaturesSection'
import { PracticalProjectsSection } from '@/components/home/PracticalProjectsSection'
import { SkillExchangeSection } from '@/components/home/SkillExchangeSection'
import { LearningListSection } from '@/components/home/LearningListSection'
import { CollaborationSection } from '@/components/home/CollaborationSection'
import { CommunitySection } from '@/components/home/CommunitySection'
import { EvaluationSection } from '@/components/home/EvaluationSection'
import { CTABanner } from '@/components/home/CTABanner'
import { useAuth } from '@/lib/context/AuthContext'

export default function HomePage() {
  const { isAuthenticated } = useAuth()

  return (
    <AppLayout>
      <HeroSection />
      <ProblemGapSection />
      <FeaturesSection />
      <PracticalProjectsSection />
      <SkillExchangeSection />
      <LearningListSection />
      <CollaborationSection />
      <CommunitySection />
      <EvaluationSection />
      {!isAuthenticated && <CTABanner />}
    </AppLayout>
  )
}
