'use client'
import React from 'react'
import Link from 'next/link'
import { FolderOpen, Briefcase } from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { EmptyState } from '@/components/ui/StateDisplay'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { useLanguage } from '@/lib/context/LanguageContext'

export default function ResourcesPage() {
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  return (
    <AppLayout>
      <div className="bg-sanad-bg min-h-[75vh] py-12 sm:py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="mb-8">
            <Badge variant="blue" className="mb-3">
              {isAr ? 'مكتبة الأدلة والقوالب' : 'Guides & Templates Library'}
            </Badge>
            <h1 className="font-kufi text-2xl sm:text-3xl font-extrabold text-sanad-navy">
              {isAr ? 'المصادر والأدلة التعليمية' : 'Educational Resources'}
            </h1>
            <p className="text-sm sm:text-base text-text-muted mt-2">
              {isAr
                ? 'قوالب وأدلة إرشادية داعمة لتنفيذ المشروعات العملية وتبادل المهارات.'
                : 'Verified templates and guides supporting practical projects and peer learning.'}
            </p>
          </div>

          <EmptyState
            icon={FolderOpen}
            title={isAr ? 'لا توجد مصادر مضافة حاليًا' : 'No Resources Published Yet'}
            description={
              isAr
                ? 'سيتم إدراج الأدلة والقوالب المعتمدة من أعضاء هيئة التدريس والمنصة هنا فور اعتمادها ونشرها رسميًا.'
                : 'Approved templates and study guides will appear here once published officially.'
            }
            action={
              <Link href="/practical">
                <Button variant="primary" size="md">
                  <Briefcase size={16} />
                  <span>{isAr ? 'استكشاف المشروعات العملية' : 'Explore Practical Projects'}</span>
                </Button>
              </Link>
            }
          />
        </div>
      </div>
    </AppLayout>
  )
}
