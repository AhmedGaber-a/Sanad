'use client'
import React, { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Navbar } from './Navbar'
import { Footer } from './Footer'
import { useAuth } from '@/lib/context/AuthContext'

const PUBLIC_ROUTES = [
  '/',
  '/about',
  '/auth/login',
  '/auth/verify',
  '/auth/forgot',
  '/auth/reset',
  '/privacy',
  '/terms',
  '/resources',
  '/onboarding/register',
  '/onboarding/skills',
  '/onboarding/projects',
  '/onboarding/cv',
  '/onboarding/review'
]

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, user } = useAuth()
  const pathname = usePathname()
  const router = useRouter()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (mounted && !isLoading) {
      const hasSession = isAuthenticated || !!user
      if (!hasSession) {
        // If the route is not public, redirect to login
        const isPublic = PUBLIC_ROUTES.includes(pathname) || pathname.startsWith('/assets') || pathname.startsWith('/auth/verify')
        if (!isPublic) {
          router.push(`/auth/login?redirect=${encodeURIComponent(pathname)}`)
        }
      }
    }
  }, [isAuthenticated, isLoading, user, pathname, router, mounted])

  // Doctors (INSTRUCTOR) have their own area. Any student page sends them to the doctor dashboard.
  const isInstructor = !!user && user.userRole === 'INSTRUCTOR'
  const isDoctorArea = pathname.startsWith('/instructor')
  const isAuthOrLegal = pathname.startsWith('/auth/') || pathname === '/privacy' || pathname === '/terms'

  useEffect(() => {
    if (mounted && !isLoading && isInstructor && !isDoctorArea && !isAuthOrLegal) {
      router.replace('/instructor/grading')
    }
  }, [mounted, isLoading, isInstructor, isDoctorArea, isAuthOrLegal, router])

  // Wait for hydration (localStorage is only readable on the client).
  if (!mounted) return null
  const isPublic = PUBLIC_ROUTES.includes(pathname) || pathname.startsWith('/assets') || pathname.startsWith('/auth/verify')
  // Public pages render right away while the session check runs, so the first paint is not blank.
  // Protected pages still wait, to avoid flashing private content.
  if (isLoading && !isPublic) return null
  if (!isAuthenticated && !user && !isPublic) return null

  // Doctors never see the student Navbar or Footer. Instructor routes render DoctorShell directly.
  if (isInstructor || isDoctorArea) {
    return <main className="min-h-screen">{children}</main>
  }

  return (
    <>
      <Navbar />
      <main className="min-h-screen">{children}</main>
      <Footer />
    </>
  )
}
