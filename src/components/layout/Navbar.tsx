// src/components/layout/Navbar.tsx
'use client'
import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Menu,
  X,
  Bell,
  MessageSquare,
  ChevronDown,
  Globe,
  LogOut,
  User,
  LayoutDashboard,
  Award,
  BookMarked,
  Sun,
  Moon,
} from 'lucide-react'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'
import { cn } from '@/lib/utils/cn'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/Avatar'
import { SanadLogo } from '@/components/brand/SanadLogo'

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth()
  const { lang, t, toggleLang } = useLanguage()
  const isAr = lang === 'ar'
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [darkMode, setDarkMode] = useState(false)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('sanad-theme')
      const isDark = saved === 'dark'
      setDarkMode(isDark)
      document.documentElement.classList.toggle('dark', isDark)
    } catch {}
  }, [])

  const toggleTheme = () => {
    const next = !darkMode
    setDarkMode(next)
    document.documentElement.classList.toggle('dark', next)
    try {
      localStorage.setItem('sanad-theme', next ? 'dark' : 'light')
    } catch {}
  }
  const [profileOpen, setProfileOpen] = useState(false)
  const [unread, setUnread] = useState({ messages: 0, notifications: 0 })

  useEffect(() => {
    if (!isAuthenticated) {
      setUnread({ messages: 0, notifications: 0 })
      return
    }
    let cancelled = false
    const load = () => {
      fetch('/api/unread', { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!cancelled && d) {
            setUnread({
              messages: Number(d.messages) || 0,
              notifications: Number(d.notifications) || 0,
            })
          }
        })
        .catch(() => {})
    }
    load()
    const interval = setInterval(load, 120000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [isAuthenticated, pathname])

  const NAV_LINKS = [
    { href: '/', label: isAr ? 'الصفحة الرئيسية' : 'Home', icon: null },
    ...(isAuthenticated
      ? [{ href: '/dashboard', label: isAr ? 'لوحة الطالب' : 'Dashboard', icon: null }]
      : []),
    { href: '/practical', label: isAr ? 'العملي' : 'Practical', icon: null },
    { href: '/peers', label: isAr ? 'التعاون الطلابي' : 'Collaboration', icon: null },
    { href: '/learning', label: isAr ? 'تبادل المهارات' : 'Skill Exchange', icon: null },
    { href: '/community', label: isAr ? 'المجتمع الطلابي' : 'Community', icon: null },
    { href: '/learning-list', label: isAr ? 'قائمة التعلم' : 'Learning List', icon: BookMarked },
  ]

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    setMobileOpen(false)
    setProfileOpen(false)
  }, [pathname])

  return (
    <header
      className={cn(
        'sticky top-0 z-50 bg-white border-b border-sanad-silver transition-shadow duration-200',
        scrolled && 'shadow-sanad'
      )}
    >
      <nav className="section-container" aria-label={isAr ? 'التنقل الرئيسي' : 'Main navigation'}>
        <div className="flex items-center justify-between h-16 md:h-[70px] gap-1.5 xl:gap-4 min-w-0">
          {/* Official Brand Logo with generous clear space */}
          <Link
            href="/"
            className="flex-shrink-0 flex items-center gap-2 rounded-xl px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sanad-navy"
            aria-label="سند | Sanad"
          >
            <SanadLogo variant="light" size="sm" className="xl:h-11" priority />
          </Link>

          {/* Desktop Navigation Links (6 unified routes) */}
          <div className="hidden lg:flex items-center gap-0.5 xl:gap-1 min-w-0">
            {NAV_LINKS.map((link) => {
              const Icon = link.icon
              const isActive =
                pathname === link.href ||
                (link.href !== '/' &&
                  (pathname === link.href ||
                    pathname.startsWith(`${link.href}/`) ||
                    (link.href === '/learning-list' && pathname.startsWith('/resources'))))
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'relative inline-flex items-center gap-1 xl:gap-1.5 px-2 xl:px-3 py-1.5 xl:py-2 rounded-lg text-xs xl:text-sm whitespace-nowrap transition-colors duration-150',
                    isActive
                      ? 'text-sanad-navy font-bold bg-sanad-blue-soft/80'
                      : 'text-text-body font-medium hover:text-sanad-navy hover:bg-sanad-bg'
                  )}
                >
                  {Icon && (
                    <Icon
                      size={15}
                      className={cn('hidden xl:inline-block shrink-0', isActive ? 'text-sanad-orange' : 'text-sanad-blue')}
                      aria-hidden="true"
                    />
                  )}
                  <span>{link.label}</span>
                  {isActive && (
                    <span className="absolute bottom-0.5 inset-x-2 xl:inset-x-2.5 h-0.5 rounded-full bg-sanad-orange" />
                  )}
                </Link>
              )
            })}
            {user?.userRole === 'INSTRUCTOR' && (
              <Link
                href="/instructor"
                className={cn(
                  'ms-0.5 xl:ms-1 text-xs xl:text-sm font-semibold whitespace-nowrap transition-colors py-1.5 px-2 xl:px-3 rounded-lg border border-sanad-silver text-sanad-navy bg-sanad-blue-soft hover:bg-sanad-navy hover:text-white',
                  pathname.startsWith('/instructor') && 'bg-sanad-navy text-white border-sanad-navy'
                )}
              >
                {t('nav.doctorDashboard')}
              </Link>
            )}
          </div>

          {/* Right/End Utility & Auth Actions (Desktop) */}
          <div className="hidden lg:flex items-center gap-1.5 xl:gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg text-sanad-navy bg-sanad-bg hover:bg-sanad-blue-soft transition-colors border border-sanad-silver shrink-0"
              title={darkMode ? (isAr ? 'الوضع الفاتح' : 'Light Mode') : (isAr ? 'الوضع الداكن' : 'Dark Mode')}
              aria-label={darkMode ? (isAr ? 'الوضع الفاتح' : 'Light Mode') : (isAr ? 'الوضع الداكن' : 'Dark Mode')}
            >
              {darkMode ? <Sun size={15} className="text-sanad-orange" /> : <Moon size={15} className="text-sanad-blue" />}
            </button>
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1 xl:gap-1.5 px-2 xl:px-3 py-1.5 rounded-lg text-xs font-semibold text-sanad-navy bg-sanad-bg hover:bg-sanad-blue-soft transition-colors border border-sanad-silver whitespace-nowrap shrink-0"
              title={t('nav.switchLang')}
              aria-label={t('nav.toggleLang')}
            >
              <Globe size={14} className="text-sanad-blue shrink-0" />
              <span>{lang === 'en' ? 'العربية' : 'EN'}</span>
            </button>

            {isAuthenticated ? (
              <>
                <Link
                  href="/messages"
                  className={cn(
                    'relative p-1.5 xl:p-2 rounded-lg transition-colors border border-transparent shrink-0',
                    pathname.startsWith('/messages')
                      ? 'bg-sanad-blue-soft text-sanad-navy border-sanad-silver'
                      : 'text-text-body hover:text-sanad-navy hover:bg-sanad-bg'
                  )}
                  aria-label={t('nav.messages')}
                  title={t('nav.messages')}
                >
                  <MessageSquare size={18} />
                  {unread.messages > 0 && (
                    <span className="absolute top-1 end-1 min-w-[15px] h-3.5 px-1 flex items-center justify-center rounded-full bg-sanad-orange text-[9px] font-bold text-white ring-2 ring-white">
                      {unread.messages > 9 ? '9+' : unread.messages}
                    </span>
                  )}
                </Link>

                <Link
                  href="/notification"
                  className={cn(
                    'relative p-1.5 xl:p-2 rounded-lg transition-colors border border-transparent shrink-0',
                    pathname.startsWith('/notification')
                      ? 'bg-sanad-blue-soft text-sanad-navy border-sanad-silver'
                      : 'text-text-body hover:text-sanad-navy hover:bg-sanad-bg'
                  )}
                  aria-label={t('nav.notifications')}
                  title={t('nav.notifications')}
                >
                  <Bell size={18} />
                  {unread.notifications > 0 && (
                    <span className="absolute top-1 end-1 min-w-[15px] h-3.5 px-1 flex items-center justify-center rounded-full bg-sanad-orange text-[9px] font-bold text-white ring-2 ring-white">
                      {unread.notifications > 9 ? '9+' : unread.notifications}
                    </span>
                  )}
                </Link>

                {/* User Profile Menu */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setProfileOpen((o) => !o)}
                    className="flex items-center gap-1.5 xl:gap-2 bg-white border border-sanad-silver text-sanad-navy ps-1.5 pe-2 xl:ps-2 xl:pe-3 py-1.5 rounded-lg hover:bg-sanad-bg transition-colors text-xs xl:text-sm font-semibold whitespace-nowrap"
                    aria-label={t('nav.profileMenu')}
                    aria-expanded={profileOpen}
                  >
                    <Avatar
                      src={user?.avatar || user?.avatarUrl || ''}
                      avatarType={user?.avatarType}
                      name={user?.name || 'Student'}
                      size="xs"
                    />
                    <span className="max-w-[76px] xl:max-w-[110px] truncate">{user?.name ?? t('common.profile')}</span>
                    <ChevronDown size={14} className={cn('text-text-muted transition-transform shrink-0', profileOpen && 'rotate-180')} />
                  </button>

                  {profileOpen && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setProfileOpen(false)} />
                      <div className="absolute end-0 top-full mt-2 w-56 bg-white rounded-xl shadow-sanad-lg border border-sanad-silver overflow-hidden z-20 animate-in">
                        <div className="p-3.5 border-b border-sanad-silver bg-sanad-bg flex items-center gap-2.5">
                          <Avatar
                            src={user?.avatar || user?.avatarUrl || ''}
                            avatarType={user?.avatarType}
                            name={user?.name || 'Student'}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-sanad-navy truncate">
                              {user?.fullName || user?.name}
                            </p>
                            <p className="text-[11px] text-text-muted truncate">
                              {user?.college || (isAr ? 'طالب' : 'Student')}
                            </p>
                          </div>
                        </div>
                        <div className="p-1.5 space-y-0.5">
                          <Link
                            href="/dashboard"
                            className="flex items-center gap-2 px-3 py-2 text-sm text-sanad-navy hover:bg-sanad-blue-soft rounded-lg transition-colors font-semibold"
                          >
                            <LayoutDashboard size={15} className="text-sanad-orange" />
                            {t('nav.dashboard')}
                          </Link>
                          {user?.userRole === 'INSTRUCTOR' && (
                            <Link
                              href="/instructor"
                              className="flex items-center gap-2 px-3 py-2 text-sm text-sanad-navy hover:bg-sanad-blue-soft rounded-lg transition-colors font-semibold"
                            >
                              <LayoutDashboard size={15} />
                              {t('nav.doctorDashboard')}
                            </Link>
                          )}
                          <Link
                            href="/evaluations"
                            className="flex items-center gap-2 px-3 py-2 text-sm text-text-primary hover:bg-sanad-bg rounded-lg transition-colors font-medium"
                          >
                            <Award size={15} className="text-sanad-blue" />
                            {isAr ? 'التقييمات' : 'Evaluations'}
                          </Link>
                          <Link
                            href="/profile"
                            className="flex items-center gap-2 px-3 py-2 text-sm text-text-primary hover:bg-sanad-bg rounded-lg transition-colors font-medium"
                          >
                            <User size={15} className="text-sanad-blue" />
                            {t('nav.myProfile')}
                          </Link>
                          <Link
                            href="/support"
                            className="flex items-center gap-2 px-3 py-2 text-sm text-text-primary hover:bg-sanad-bg rounded-lg transition-colors font-medium"
                          >
                            <MessageSquare size={15} className="text-sanad-orange" />
                            {isAr ? 'الدعم والتذاكر' : 'Support Tickets'}
                          </Link>
                          <div className="my-1 border-t border-sanad-silver" />
                          <button
                            type="button"
                            onClick={logout}
                            className="w-full flex items-center gap-2 text-start px-3 py-2 text-sm text-[#9E4747] hover:bg-[#FAEEEE] rounded-lg transition-colors font-semibold"
                          >
                            <LogOut size={15} />
                            {t('nav.signOut')}
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-1.5 xl:gap-2 shrink-0">
                <Link
                  href="/auth/login"
                  className="text-xs xl:text-sm font-semibold text-sanad-navy hover:text-sanad-blue px-2 xl:px-3 py-1.5 xl:py-2 rounded-lg transition-colors whitespace-nowrap"
                >
                  {isAr ? 'تسجيل الدخول' : 'Sign In'}
                </Link>
                <Link href="/onboarding/register" className="shrink-0">
                  <Button variant="accent" size="sm" className="whitespace-nowrap px-2.5 xl:px-3.5">
                    {isAr ? 'انضم إلى سند' : 'Join Sanad'}
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Controls */}
          <div className="lg:hidden flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-sanad-bg border border-sanad-silver rounded-lg text-xs font-semibold text-sanad-navy"
              aria-label={t('nav.toggleLang')}
            >
              <Globe size={13} className="text-sanad-blue" />
              <span>{lang === 'en' ? 'AR' : 'EN'}</span>
            </button>

            {isAuthenticated && (
              <>
                <Link
                  href="/messages"
                  className="relative p-2 text-sanad-navy hover:bg-sanad-bg rounded-lg"
                  aria-label={t('nav.messages')}
                >
                  <MessageSquare size={18} />
                  {unread.messages > 0 && (
                    <span className="absolute top-1 end-1 min-w-[14px] h-3.5 px-0.5 flex items-center justify-center rounded-full bg-sanad-orange text-[8px] font-bold text-white">
                      {unread.messages > 9 ? '9+' : unread.messages}
                    </span>
                  )}
                </Link>
                <Link
                  href="/notification"
                  className="relative p-2 text-sanad-navy hover:bg-sanad-bg rounded-lg"
                  aria-label={t('nav.notifications')}
                >
                  <Bell size={18} />
                  {unread.notifications > 0 && (
                    <span className="absolute top-1 end-1 min-w-[14px] h-3.5 px-0.5 flex items-center justify-center rounded-full bg-sanad-orange text-[8px] font-bold text-white ring-1 ring-white">
                      {unread.notifications > 9 ? '9+' : unread.notifications}
                    </span>
                  )}
                </Link>
              </>
            )}

            <button
              type="button"
              className="p-2 text-sanad-navy hover:bg-sanad-bg rounded-lg border border-sanad-silver transition-colors"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label={t('nav.openMenu')}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-white border-t border-sanad-silver shadow-sanad-lg animate-in">
          <div className="section-container py-4 flex flex-col gap-1">
            {NAV_LINKS.map((link) => {
              const Icon = link.icon
              const isActive =
                pathname === link.href ||
                (link.href !== '/' &&
                  (pathname === link.href ||
                    pathname.startsWith(`${link.href}/`) ||
                    (link.href === '/learning-list' && pathname.startsWith('/resources'))))
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'text-sm font-semibold py-2.5 px-3.5 rounded-lg transition-colors flex items-center justify-between',
                    isActive
                      ? 'bg-sanad-blue-soft text-sanad-navy font-bold'
                      : 'text-text-primary hover:bg-sanad-bg'
                  )}
                >
                  <span className="inline-flex items-center gap-2">
                    {Icon && <Icon size={16} className={isActive ? 'text-sanad-orange' : 'text-sanad-blue'} />}
                    <span>{link.label}</span>
                  </span>
                  {isActive && <span className="w-1.5 h-1.5 rounded-full bg-sanad-orange" />}
                </Link>
              )
            })}

            <div className="border-t border-sanad-silver mt-2 pt-3 space-y-1.5">
              {isAuthenticated ? (
                <>
                  <div className="px-3 py-2 flex items-center gap-3 rounded-lg bg-sanad-bg border border-sanad-silver">
                    <Avatar
                      src={user?.avatar || user?.avatarUrl || ''}
                      avatarType={user?.avatarType}
                      name={user?.name || 'Student'}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-sanad-navy truncate">
                        {user?.fullName || user?.name || 'Student'}
                      </p>
                      <p className="text-xs text-text-muted truncate">{user?.college || 'Student'}</p>
                    </div>
                  </div>
                  <Link
                    href="/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-between text-sm font-semibold py-2.5 px-3.5 rounded-lg hover:bg-sanad-blue-soft text-sanad-navy"
                  >
                    <span>{t('nav.dashboard')}</span>
                  </Link>
                  {user?.userRole === 'INSTRUCTOR' && (
                    <Link
                      href="/instructor"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center justify-between text-sm font-semibold py-2.5 px-3.5 rounded-lg bg-sanad-blue-soft text-sanad-navy"
                    >
                      <span>{t('nav.doctorDashboard')}</span>
                    </Link>
                  )}
                  <Link
                    href="/evaluations"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-between text-sm font-medium py-2.5 px-3.5 rounded-lg hover:bg-sanad-bg text-text-primary"
                  >
                    <span>{isAr ? 'التقييمات الأكاديمية والمهنية' : 'Evaluations'}</span>
                  </Link>
                  <Link
                    href="/profile"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-between text-sm font-medium py-2.5 px-3.5 rounded-lg hover:bg-sanad-bg text-text-primary"
                  >
                    <span>{t('nav.myProfile')}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout()
                      setMobileOpen(false)
                    }}
                    className="w-full text-start text-sm font-semibold py-2.5 px-3.5 rounded-lg text-[#9E4747] hover:bg-[#FAEEEE] transition-colors"
                  >
                    {t('nav.signOut')}
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <Link href="/auth/login" onClick={() => setMobileOpen(false)}>
                    <Button variant="ghost" fullWidth>
                      {isAr ? 'تسجيل الدخول' : 'Sign In'}
                    </Button>
                  </Link>
                  <Link href="/onboarding/register" onClick={() => setMobileOpen(false)}>
                    <Button variant="accent" fullWidth>
                      {isAr ? 'انضم إلى سند' : 'Join Sanad'}
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
