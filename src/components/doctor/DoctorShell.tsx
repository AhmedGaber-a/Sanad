'use client'
// src/components/doctor/DoctorShell.tsx
// Professional academic instructor workspace layout (Section 11.1 & 11.2).
// Dedicated desktop sidebar + top status bar + responsive mobile drawer.
// Scoped exclusively to authenticated users with userRole === 'INSTRUCTOR'.
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import React, { useEffect, useState } from 'react'
import {
  LayoutDashboard,
  BookOpen,
  Users,
  FolderKanban,
  FileCheck,
  ArrowLeftRight,
  UserCircle,
  LogOut,
  GraduationCap,
  Menu,
  X,
  Award,
  Bell,
} from 'lucide-react'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

function initialsOf(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('') || 'ES'
}

export function DoctorShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const isDoctor = user?.userRole === 'INSTRUCTOR'
  const { t } = useLanguage()

  const NAV = [
    { href: '/instructor', label: t('instr.shell.navDashboard'), icon: LayoutDashboard, exact: true },
    { href: '/instructor/courses', label: t('instr.shell.navCourses'), icon: BookOpen, exact: false },
    { href: '/instructor/students', label: t('instr.shell.navStudents'), icon: Users, exact: false },
    { href: '/instructor/projects', label: t('instr.shell.navProjects'), icon: FolderKanban, exact: true },
    { href: '/instructor/submissions', label: t('instr.shell.navSubmissions'), icon: FileCheck, exact: false },
    { href: '/instructor/grading/projects', label: t('instr.shell.navGrading'), icon: Award, exact: false },
    { href: '/instructor/grading/skills', label: t('instr.shell.navSkillSwap'), icon: ArrowLeftRight, exact: false },
    { href: '/instructor/notifications', label: t('instr.shell.navNotifications'), icon: Bell, exact: false },
    { href: '/instructor/profile', label: t('instr.shell.navProfile'), icon: UserCircle, exact: false },
  ]

  useEffect(() => {
    if (isLoading) return
    if (!user) router.replace('/auth/login?redirect=/instructor')
    else if (!isDoctor) router.replace('/')
  }, [isLoading, user, isDoctor, router])

  // Refresh unread notifications count
  useEffect(() => {
    if (!isDoctor) return
    const fetchUnread = () => {
      fetch('/api/unread', { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d) setUnreadCount(Number(d.notifications) || 0)
        })
        .catch(() => {})
    }
    fetchUnread()
    const interval = setInterval(fetchUnread, 60000)
    return () => clearInterval(interval)
  }, [isDoctor, pathname])

  // Close mobile drawer on route transition
  useEffect(() => {
    setMobileMenuOpen(false)
  }, [pathname])

  if (isLoading || !isDoctor) {
    return (
      <div dir="rtl" className="grid min-h-screen place-items-center bg-bg-cream text-sm text-slate-500 font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-orange border-t-transparent" />
          <p className="font-semibold text-brand-navy">{t('instr.shell.loadingGateway')}</p>
        </div>
      </div>
    )
  }

  const isActive = (item: { href: string; exact: boolean }) =>
    item.exact ? pathname === item.href : !!pathname?.startsWith(item.href)

  const currentNav = NAV.find((n) => isActive(n)) || NAV[0]

  const signOut = async () => {
    await logout()
    router.replace('/auth/login')
  }

  return (
    <div dir="rtl" className="flex min-h-screen bg-bg-cream font-sans text-text-primary antialiased">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-brand-navy text-white shadow-xl md:flex">
        {/* Brand identity */}
        <div className="flex items-center gap-3 border-b border-white/10 px-6 py-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-orange text-sm font-black text-white shadow-md">
            ES
          </span>
          <div className="min-w-0">
            <p className="truncate text-base font-black tracking-tight text-white">Elite Synergy</p>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-orange">
              <GraduationCap className="h-3.5 w-3.5" />
              {t('instr.shell.role')}
            </p>
          </div>
        </div>

        {/* Navigation items */}
        <nav aria-label={t('instr.shell.mobileMenuLabel')} className="flex flex-1 flex-col gap-1.5 overflow-y-auto px-3 py-4">
          {NAV.map((item) => {
            const Icon = item.icon
            const active = isActive(item)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`group flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-bold transition-all duration-150 ${
                  active
                    ? 'bg-brand-orange text-white shadow-sm ring-1 ring-white/20'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className={`h-5 w-5 shrink-0 transition ${active ? 'text-white' : 'text-slate-400 group-hover:text-white'}`} aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </Link>
            )
          })}
        </nav>

        {/* Instructor Profile Card & Logout */}
        <div className="border-t border-white/10 p-4">
          <Link
            href="/instructor/profile"
            className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-white/5"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-orange text-sm font-bold text-white shadow">
              {initialsOf(user?.name ?? 'ES')}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white">{user?.name}</p>
              <p className="truncate text-xs text-slate-300">{user?.college || t('instr.shell.facultyMember')}</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={signOut}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-xs font-bold text-slate-300 transition hover:bg-rose-500/20 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            {t('instr.shell.signOut')}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar (Desktop & Tablet) */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="grid h-10 w-10 place-items-center rounded-xl text-slate-600 ring-1 ring-slate-200 md:hidden"
              aria-label={t('instr.shell.mobileMenuLabel')}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold text-brand-navy md:text-lg">
                {currentNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/instructor/notifications"
              className="relative grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 hover:text-brand-navy"
              aria-label={t('instr.shell.navNotifications')}
              title={t('instr.shell.notificationsTitle')}
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-orange px-1 text-[10px] font-black text-white shadow-sm ring-2 ring-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>
            <span className="hidden items-center gap-2 rounded-full bg-slate-100 px-3.5 py-1 text-xs font-bold text-slate-700 sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              {t('instr.shell.yearBadge')}
            </span>
            <div className="h-4 w-px bg-slate-200 hidden sm:block" />
            <span className="rounded-full bg-brand-orange/10 px-3 py-1 text-xs font-bold text-brand-orange">
              {user?.college || t('instr.shell.facultyMember')}
            </span>
          </div>
        </header>

        {/* Mobile slide-over drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-30 bg-brand-navy/60 backdrop-blur-sm md:hidden">
            <div className="fixed inset-y-0 right-0 w-64 bg-brand-navy p-5 shadow-2xl flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                  <span className="text-sm font-black text-white">{t('instr.shell.mobileTitle')}</span>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg p-1 text-slate-400 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <nav className="mt-4 flex flex-col gap-1">
                  {NAV.map((item) => {
                    const Icon = item.icon
                    const active = isActive(item)
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold ${
                          active ? 'bg-brand-orange text-white' : 'text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                        {item.label}
                      </Link>
                    )
                  })}
                </nav>
              </div>
              <button
                type="button"
                onClick={signOut}
                className="flex items-center justify-center gap-2 rounded-xl bg-white/10 p-3 text-sm font-bold text-slate-200"
              >
                <LogOut className="h-4 w-4" />
                {t('instr.shell.signOut')}
              </button>
            </div>
          </div>
        )}

        {/* Page Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">
          {children}
        </main>
      </div>
    </div>
  )
}
