'use client'
// Separate shell for doctors. Doctors never see the student navbar or footer.
// Only INSTRUCTOR accounts can render it; everyone else is sent away.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { useAuth } from '@/lib/context/AuthContext'

export function DoctorShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth()
  const router = useRouter()
  const isDoctor = user?.userRole === 'INSTRUCTOR'

  useEffect(() => {
    if (isLoading) return
    if (!user) router.replace('/auth/login?redirect=/instructor/grading')
    else if (!isDoctor) router.replace('/')
  }, [isLoading, user, isDoctor, router])

  if (isLoading || !isDoctor) {
    return <div className="p-8 text-center text-gray-500">جاري التحميل...</div>
  }

  return (
    <div dir="rtl" className="min-h-screen bg-gray-50">
      <header className="flex items-center justify-between gap-4 border-b bg-white px-4 py-3 md:px-6">
        <div className="flex items-center gap-6">
          <span className="font-bold text-gray-900">لوحة الدكتور</span>
          <nav className="flex gap-4 text-sm">
            <Link href="/instructor/grading" className="text-gray-700 hover:text-gray-900">
              تقييم أعمال السنة
            </Link>
            <Link href="/instructor" className="text-gray-700 hover:text-gray-900">
              الطلبة
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-gray-600">{user?.name}</span>
          <button
            type="button"
            onClick={async () => {
              await logout()
              router.replace('/auth/login')
            }}
            className="rounded-lg border px-3 py-1.5 text-gray-700 hover:bg-gray-100"
          >
            تسجيل الخروج
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4 md:p-6">{children}</main>
    </div>
  )
}
