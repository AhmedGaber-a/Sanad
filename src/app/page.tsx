'use client'
import React from 'react'
import { AppLayout } from '@/components/layout/AppLayout'
import { HeroSection } from '@/components/home/HeroSection'
import { FeaturesSection } from '@/components/home/FeaturesSection'
import { BrandShowcaseSection } from '@/components/home/BrandShowcaseSection'
import { AboutSection } from '@/components/home/AboutSection'
import { CTABanner } from '@/components/home/CTABanner'
import { useAuth } from '@/lib/context/AuthContext'

export default function HomePage() {
  const { isAuthenticated } = useAuth()

  return (
    <AppLayout>
      <HeroSection />
      <FeaturesSection />
      <BrandShowcaseSection />
      <AboutSection />
      {!isAuthenticated && <CTABanner />}
    </AppLayout>
  )
}
