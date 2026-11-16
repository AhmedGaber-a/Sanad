'use client'
// Doctor area shell: dark navy sidebar on desktop, compact top bar + scrollable nav on phones.
// Doctors never see the student navbar or footer. Only INSTRUCTOR accounts can render it.
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { LayoutDashboard, FolderKanban, ArrowLeftRight, BookOpen, Users, LogOut } from 'lucide-react'
import { useAuth } from '@/lib/context/AuthContext'

const NAV = [
  { href: '/instructor', label: 'الرئيسية', icon: LayoutDashboard, exact: true },
  { href: '/instructor/grading/projects', label: 'المشاريع العملية', icon: FolderKanban, exact: false },
  { href: '/instructor/grading/skills', label: 'تبادل المهارات', icon: ArrowLeftRight, exact: false },
  { href: '/instructor/courses', label: 'المقررات', icon: BookOpen, exact: false },
  { href: '/instructor/students', label: 'الطلبة', icon: Users, exact: false },
] as const

function initialsOf(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('') || '؟'
}

export function DoctorShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const isDoctor = user?.userRole === 'INSTRUCTOR'

  useEffect(() => {
    if (isLoading) return
    if (!user) router.replace('/auth/login?redirect=/instructor')
    else if (!isDoctor) router.replace('/')
  }, [isLoading, user, isDoctor, router])

  if (isLoading || !isDoctor) {
    return (
      <div dir="rtl" className="grid min-h-screen place-items-center bg-bg-cream text-sm text-slate-500">
        جاري التحميل...
      </div>
    )
  }

  const isActive = (item: (typeof NAV)[number]) =>
    item.exact ? pathname === item.href : !!pathname?.startsWith(item.href)

  const signOut = async () => {
    await logout()
    router.replace('/auth/login')
  }

  return (
    <div dir="rtl" className="flex min-h-screen bg-bg-cream text-text-primary">
      {/* Desktop sidebar (first in RTL, so it sits on the right) */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-brand-navy text-white md:flex">
        <div className="flex items-center gap-3 px-6 py-6">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-orange text-sm font-black">ES</span>
          <div>
            <p className="font-extrabold leading-tight">Elite Synergy</p>
            <p className="text-xs text-slate-300">لوحة الدكتور</p>
          </div>
        </div>

        <nav aria-label="أقسام لوحة الدكتور" className="flex flex-1 flex-col gap-1 px-3">
          {NAV.map((item) => {
            const Icon = item.icon
            const active = isActive(item)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                  active ? 'bg-brand-orange text-white shadow-sm' : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-orange text-sm font-bold">
              {initialsOf(user?.name ?? '')}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user?.name}</p>
              <p className="text-xs text-slate-300">دكتور</p>
            </div>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            تسجيل الخروج
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phone header and nav */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:hidden">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-orange text-xs font-black text-white">ES</span>
            <span className="font-extrabold text-brand-navy">لوحة الدكتور</span>
          </div>
          <button
            type="button"
            onClick={signOut}
            aria-label="تسجيل الخروج"
            className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 ring-1 ring-inset ring-slate-200"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>
        <nav aria-label="أقسام لوحة الدكتور" className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 md:hidden">
          {NAV.map((item) => {
            const active = isActive(item)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold ${
                  active ? 'bg-brand-navy text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  )
}
