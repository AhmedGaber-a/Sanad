'use client'
// Separate shell for doctors. Doctors never see the student navbar or footer.
// Only INSTRUCTOR accounts can render it; everyone else is sent away.
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { useAuth } from '@/lib/context/AuthContext'

const NAV = [
  { href: '/instructor/grading', label: 'تقييم أعمال السنة', exact: true },
  { href: '/instructor/grading/projects', label: 'المشاريع العملية', exact: false },
  { href: '/instructor/grading/skills', label: 'تبادل المهارات', exact: false },
  { href: '/instructor', label: 'الطلبة', exact: true },
]

export function DoctorShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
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
            {NAV.map((item) => {
              const active = item.exact ? pathname === item.href : pathname?.startsWith(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={active ? 'font-bold text-indigo-700' : 'text-gray-700 hover:text-gray-900'}
                >
                  {item.label}
                </Link>
              )
            })}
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
