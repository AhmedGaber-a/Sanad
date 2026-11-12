'use client'
// Academic resources page. No demo data: content is only shown once it is published.
import { AppLayout } from '@/components/layout/AppLayout'
import { useLanguage } from '@/lib/context/LanguageContext'

export default function AcademicResourcesPage() {
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  return (
    <AppLayout>
      <main className="mx-auto max-w-5xl px-4 py-10">
        <h1 className="text-2xl font-bold text-gray-900">
          {isAr ? 'الموارد الأكاديمية' : 'Academic Resources'}
        </h1>
        <p className="mt-2 text-gray-600">
          {isAr
            ? 'مكان لمشاركة الملخصات والامتحانات السابقة للمواد.'
            : 'A place for course summaries and past exams.'}
        </p>
        <div className="mt-8 rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center text-gray-500">
          {isAr ? 'لا توجد موارد منشورة بعد' : 'No resources published yet'}
        </div>
      </main>
    </AppLayout>
  )
}
