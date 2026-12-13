'use client'
import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboard,
  BookOpen,
  Users,
  Briefcase,
  FileCheck2,
  ClipboardCheck,
  Repeat,
  Bell,
  UserCircle,
  BookMarked,
  Menu,
  X,
  LogOut,
  Globe,
  type LucideIcon,
} from 'lucide-react'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'
import { SanadLogo } from '@/components/brand/SanadLogo'
import { cn } from '@/lib/utils/cn'

interface NavItem {
  href: string
  labelAr: string
  labelEn: string
  icon: LucideIcon
}

const NAV_ITEMS: NavItem[] = [
  { href: '/instructor', labelAr: 'لوحة التحكم', labelEn: 'Dashboard', icon: LayoutDashboard },
  { href: '/instructor/courses', labelAr: 'مقرراتي', labelEn: 'My Courses', icon: BookOpen },
  { href: '/instructor/students', labelAr: 'الطلاب', labelEn: 'Students', icon: Users },
  { href: '/instructor/projects', labelAr: 'المشروعات', labelEn: 'Projects', icon: Briefcase },
  { href: '/instructor/submissions', labelAr: 'التسليمات', labelEn: 'Submissions', icon: FileCheck2 },
  { href: '/instructor/grading/projects', labelAr: 'تقييم المشروعات', labelEn: 'Project Grading', icon: ClipboardCheck },
  { href: '/instructor/grading/skills', labelAr: 'تقييم المهارات', labelEn: 'Skill Grading', icon: Repeat },
  { href: '/instructor/learning-list', labelAr: 'قائمة التعلم', labelEn: 'Learning List', icon: BookMarked },
  { href: '/instructor/notifications', labelAr: 'الإشعارات', labelEn: 'Notifications', icon: Bell },
  { href: '/instructor/profile', labelAr: 'الملف الشخصي', labelEn: 'Profile', icon: UserCircle },
]

export function DoctorShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth()
  const { lang, toggleLang } = useLanguage()
  const isAr = lang === 'ar'
  const pathname = usePathname()
  const router = useRouter()

  const [mobileOpen, setMobileOpen] = useState(false)
  const [unreadNotifications, setUnreadNotifications] = useState(0)

  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  useEffect(() => {
    if (isLoading) return
    if (!user) {
      router.replace(`/auth/login?redirect=${encodeURIComponent(pathname || '/instructor')}`)
      return
    }
    if (user.userRole !== 'INSTRUCTOR') {
      router.replace('/dashboard')
    }
  }, [isLoading, user, pathname, router])

  useEffect(() => {
    if (!user || user.userRole !== 'INSTRUCTOR') return
    fetch('/api/unread', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setUnreadNotifications(Number(d.notifications) || 0)
      })
      .catch(() => {})
  }, [user, pathname])

  const handleLogout = async () => {
    await logout()
    router.replace('/auth/login')
  }

  if (isLoading || !user || user.userRole !== 'INSTRUCTOR') {
    return (
      <div className="grid min-h-screen place-items-center bg-sanad-bg text-sm font-semibold text-text-muted">
        {isAr ? 'جارٍ تحميل بوابة عضو هيئة التدريس...' : 'Loading Instructor Portal...'}
      </div>
    )
  }

  const isActive = (href: string) =>
    href === '/instructor' ? pathname === '/instructor' : pathname.startsWith(href)

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-5 text-text-primary bg-white">
      <div className="space-y-6">
        {/* Official Sanad Logo Header */}
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-sanad-silver">
          <Link href="/instructor" className="flex items-center gap-3 min-w-0">
            <SanadLogo variant="light" size="sm" />
            <div className="min-w-0">
              <p className="font-kufi text-sm font-extrabold text-sanad-navy truncate">
                {isAr ? 'سند الأكاديمي' : 'Sanad Faculty'}
              </p>
              <p className="text-[11px] text-text-muted truncate">
                {isAr ? 'بوابة هيئة التدريس' : 'Instructor Portal'}
              </p>
            </div>
          </Link>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active = isActive(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'relative flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold transition-colors',
                  active
                    ? 'bg-sanad-blue-soft text-sanad-navy font-bold'
                    : 'text-text-body hover:bg-sanad-bg hover:text-sanad-navy'
                )}
              >
                <span className="flex items-center gap-3 min-w-0">
                  {active && (
                    <span className="w-1 h-4 rounded-full bg-sanad-orange shrink-0" aria-hidden="true" />
                  )}
                  <Icon size={17} className={active ? 'text-sanad-navy' : 'text-text-muted'} />
                  <span className="truncate">{isAr ? item.labelAr : item.labelEn}</span>
                </span>
                {item.href === '/instructor/notifications' && unreadNotifications > 0 && (
                  <span className="rounded-full bg-sanad-orange px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                    {unreadNotifications}
                  </span>
                )}
              </Link>
            )
          })}
        </nav>
      </div>

      {/* Instructor Summary & Logout */}
      <div className="pt-4 border-t border-sanad-silver space-y-3">
        <div className="rounded-xl bg-sanad-bg border border-sanad-silver p-3">
          <p className="font-kufi text-xs font-bold text-sanad-navy truncate">
            {user.fullName || user.name}
          </p>
          <p className="text-[11px] text-text-muted truncate mt-0.5">
            {user.college || (isAr ? 'عضو هيئة تدريس' : 'Instructor')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLang}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-sanad-silver bg-white hover:bg-sanad-blue-soft py-2 text-xs font-semibold text-sanad-navy transition-colors"
          >
            <Globe size={14} />
            <span>{isAr ? 'EN' : 'عربي'}</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FAEEEE] hover:bg-[#F4DFDF] border border-sanad-error/25 py-2 text-xs font-semibold text-[#9E4747] transition-colors"
          >
            <LogOut size={14} />
            <span>{isAr ? 'خروج' : 'Sign Out'}</span>
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-sanad-bg text-text-primary antialiased">
      {/* Desktop Fixed Light Sidebar */}
      <aside className="hidden lg:block w-72 shrink-0 bg-white border-e border-sanad-silver sticky top-0 h-screen overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-sanad-silver px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-xl border border-sanad-silver text-sanad-navy hover:bg-sanad-bg"
            >
              <Menu size={19} />
            </button>
            <div className="lg:hidden">
              <SanadLogo variant="light" size="xs" />
            </div>
            <span className="hidden sm:inline text-xs font-semibold text-text-muted">
              {isAr ? 'منصة سند — الإشراف والتقييم الأكاديمي' : 'Sanad — Academic Guidance & Evaluation'}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/instructor/notifications"
              className="relative p-2.5 rounded-xl border border-sanad-silver bg-white text-sanad-navy hover:border-sanad-blue transition-colors"
              aria-label={isAr ? 'الإشعارات' : 'Notifications'}
            >
              <Bell size={18} />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -end-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-sanad-orange px-1 text-[10px] font-bold text-white shadow-sm ring-2 ring-white tabular-nums">
                  {unreadNotifications}
                </span>
              )}
            </Link>
            <Link
              href="/instructor/profile"
              className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-sanad-silver bg-white px-3 py-1.5 text-xs font-bold text-sanad-navy hover:border-sanad-blue transition-colors"
            >
              <UserCircle size={16} className="text-sanad-blue" />
              <span className="max-w-[140px] truncate">{user.fullName || user.name}</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-sanad-navy/35 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="fixed inset-y-0 start-0 w-[min(18rem,85vw)] bg-white border-e border-sanad-silver shadow-2xl overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="absolute top-4 end-4 p-2 rounded-xl bg-sanad-bg text-sanad-navy hover:bg-sanad-blue-soft"
            >
              <X size={18} />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}
    </div>
  )
}
