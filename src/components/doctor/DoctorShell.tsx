'use client'
// Separate shell for doctors. Doctors never see the student navbar or footer.
// Only INSTRUCTOR accounts can render it; everyone else is sent away.
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { useAuth } from '@/lib/context/AuthContext'
import { Avatar } from '@/components/doctor/gradingShared'

const NAV = [
  { href: '/instructor/grading/projects', label: 'تقييم أعمال السنة', exact: false },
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
    return (
      <div dir="rtl" className="grid min-h-screen place-items-center bg-bg-cream text-sm text-slate-500">
        جاري التحميل...
      </div>
    )
  }

  return (
    <div dir="rtl" className="min-h-screen bg-bg-cream text-text-primary">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 md:px-6">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2 py-3">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-orange text-sm font-black text-white">
                ES
              </span>
              <span className="font-extrabold text-brand-navy">لوحة الدكتور</span>
            </div>
            <nav aria-label="أقسام لوحة الدكتور" className="flex gap-1">
              {NAV.map((item) => {
                const active = item.exact ? pathname === item.href : pathname?.startsWith(item.href)
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`relative px-3 py-4 text-sm font-semibold transition ${
                      active ? 'text-brand-navy' : 'text-slate-500 hover:text-brand-navy'
                    }`}
                  >
                    {item.label}
                    {active && <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-brand-orange" />}
                  </Link>
                )
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3 py-3 text-sm">
            <Avatar name={user?.name ?? ''} size="sm" />
            <span className="hidden text-slate-600 sm:inline">{user?.name}</span>
            <button
              type="button"
              onClick={async () => {
                await logout()
                router.replace('/auth/login')
              }}
              className="rounded-lg px-3 py-1.5 font-semibold text-slate-600 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-50 hover:text-brand-navy focus-visible:outline-none focus-visible:ring-brand-orange"
            >
              تسجيل الخروج
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">{children}</main>
    </div>
  )
}
