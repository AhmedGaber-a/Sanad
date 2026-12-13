// src/app/layout.tsx
import type { Metadata, Viewport } from 'next'
import { Noto_Kufi_Arabic, IBM_Plex_Sans_Arabic, Plus_Jakarta_Sans } from 'next/font/google'

import { ToastProvider } from '@/components/ui/Toast'
import './globals.css'
import { AuthProvider } from '../lib/context/AuthContext'
import { OnboardingProvider } from '../lib/context/OnboardingContext'
import { LanguageProvider } from '../lib/context/LanguageContext'
import { UploadQueueProvider } from '../lib/context/UploadQueueContext'
import { UploadBar } from '../components/upload/UploadBar'
import { YearReminderBanner } from '../components/layout/YearReminderBanner'

// Modern geometric Kufic display font for Arabic headings
const notoKufiArabic = Noto_Kufi_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-kufi',
  display: 'swap',
})

// Crisp modern Arabic font for paragraphs, forms, and UI controls
const ibmPlexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-ibm-arabic',
  display: 'swap',
})

// Clean Latin font for English interface & technical terms
const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'سند | Sanad — من المعرفة الأكاديمية إلى الخبرة العملية',
  description:
    'منصة تعليمية عملية تربط الدراسة الأكاديمية بالمشروعات الواقعية، وتبادل المهارات، والتعاون بين الطلاب عبر الأقسام.',
  manifest: '/manifest.json',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#F7F8FA',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body
        className={`${notoKufiArabic.variable} ${ibmPlexArabic.variable} ${plusJakartaSans.variable} font-sans bg-sanad-bg text-text-primary`}
      >
        <AuthProvider>
          <OnboardingProvider>
            <LanguageProvider>
              <UploadQueueProvider>
                <ToastProvider>
                  <YearReminderBanner />
                  {children}
                  <UploadBar />
                </ToastProvider>
              </UploadQueueProvider>
            </LanguageProvider>
          </OnboardingProvider>
        </AuthProvider>
      </body>
    </html>
  )
}
