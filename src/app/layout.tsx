// src/app/layout.tsx
import type { Metadata, Viewport } from 'next'
import { Poppins, Cairo } from 'next/font/google'

// الاستدعاءات بالمسارات النسبية الصحيحة
import './globals.css'
import { AuthProvider } from '../lib/context/AuthContext'
import { OnboardingProvider } from '../lib/context/OnboardingContext'
import { LanguageProvider } from '../lib/context/LanguageContext'
import { UploadQueueProvider } from '../lib/context/UploadQueueContext'
import { UploadBar } from '../components/upload/UploadBar'
import { YearReminderBanner } from '../components/layout/YearReminderBanner'

// Poppins has no Arabic glyphs. Cairo is used as the fallback so Arabic text
// renders with a proper font instead of the browser default.
const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-cairo',
})

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800', '900'],
  variable: '--font-poppins',
})

// إعدادات الـ Metadata شاملة ملف الـ Manifest للـ PWA
export const metadata: Metadata = {
  title: 'Elite Synergy — Best Learning Education Platform',
  description:
    'A collaborative platform where students build real projects together, earn credits, and grow through peer-to-peer learning.',
  manifest: '/manifest.json',
}

// إعدادات لون المتصفح للموبايل
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover', // lets the layout use the notch and home-bar areas on phones
  themeColor: '#1E2A3A',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className={`${poppins.variable} ${cairo.variable} font-sans bg-bg-cream`}>
        <AuthProvider>
          <OnboardingProvider>
            <LanguageProvider>
              <UploadQueueProvider>
                <YearReminderBanner />
                {children}
                <UploadBar />
              </UploadQueueProvider>
            </LanguageProvider>
          </OnboardingProvider>
        </AuthProvider>
      </body>
    </html>
  )
}