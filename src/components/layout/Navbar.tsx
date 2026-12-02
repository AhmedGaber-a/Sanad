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
  Home,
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

  const NAV_LINKS = isAuthenticated
    ? [
        { href: '/dashboard', label: isAr ? 'لوحة الطالب' : 'Dashboard' },
        { href: '/practical', label: isAr ? 'المشروعات' : 'Projects' },
        { href: '/courses', label: isAr ? 'المقررات' : 'My Courses' },
        { href: '/learning', label: isAr ? 'تبادل المهارات' : 'Skill Exchange' },
        { href: '/peers', label: isAr ? 'التعاون الطلابي' : 'Collaboration' },
        { href: '/community', label: isAr ? 'المجتمع الطلابي' : 'Community' },
      ]
    : [
        { href: '/', label: isAr ? 'الرئيسية' : 'Home' },
        { href: '/practical', label: isAr ? 'المشروعات' : 'Projects' },
        { href: '/courses', label: isAr ? 'المقررات' : 'Courses' },
        { href: '/community', label: isAr ? 'المجتمع الطلابي' : 'Community' },
        { href: '/about', label: isAr ? 'عن سند' : 'About Sanad' },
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
        'sticky top-0 z-50 transition-all duration-300 border-b',
        scrolled
          ? 'bg-white/95 backdrop-blur-md shadow-sanad border-sanad-silver/80'
          : 'bg-white/90 backdrop-blur-md border-sanad-silver/60'
      )}
    >
      <nav className="section-container" aria-label={isAr ? 'التنقل الرئيسي' : 'Main navigation'}>
        <div className="flex items-center justify-between h-16 md:h-20 gap-4">
          {/* Official Brand Logo */}
          <Link
            href="/"
            className="flex-shrink-0 flex items-center gap-2 rounded-xl px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sanad-blue"
            aria-label="سند | Sanad"
          >
            <SanadLogo variant="light" size="md" priority />
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden lg:flex items-center gap-1">
            {NAV_LINKS.map((link) => {
              const isActive =
                pathname === link.href || (link.href !== '/' && pathname.startsWith(link.href))
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'relative px-3.5 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-all duration-200',
                    isActive
                      ? 'text-sanad-blue bg-sanad-blue-soft font-bold'
                      : 'text-sanad-navy/80 hover:text-sanad-blue hover:bg-sanad-bg'
                  )}
                >
                  {link.label}
                  {isActive && (
                    <span className="absolute bottom-1 inset-x-3 h-0.5 rounded-full bg-sanad-orange" />
                  )}
                </Link>
              )
            })}
            {user?.userRole === 'INSTRUCTOR' && (
              <Link
                href="/instructor"
                className={cn(
                  'ms-1 text-sm font-bold whitespace-nowrap transition-all duration-200 py-2 px-3.5 rounded-xl border border-sanad-blue/30 text-sanad-blue bg-sanad-blue-soft hover:bg-sanad-blue hover:text-white',
                  pathname.startsWith('/instructor') && 'bg-sanad-blue text-white'
                )}
              >
                {t('nav.doctorDashboard')}
              </Link>
            )}
          </div>

          {/* Opposite Side Actions (Desktop) */}
          <div className="hidden lg:flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-sanad-navy bg-sanad-bg hover:bg-sanad-blue-soft hover:text-sanad-blue transition-colors border border-sanad-silver/80"
              title={t('nav.switchLang')}
              aria-label={t('nav.toggleLang')}
            >
              <Globe size={14} className="text-sanad-blue" />
              <span>{lang === 'en' ? 'العربية' : 'EN'}</span>
            </button>

            {isAuthenticated ? (
              <>
                <Link
                  href="/messages"
                  className={cn(
                    'relative p-2.5 rounded-xl transition-colors',
                    pathname.startsWith('/messages')
                      ? 'bg-sanad-blue-soft text-sanad-blue'
                      : 'text-text-body hover:text-sanad-blue hover:bg-sanad-bg'
                  )}
                  aria-label={t('nav.messages')}
                  title={t('nav.messages')}
                >
                  <MessageSquare size={19} />
                  {unread.messages > 0 && (
                    <span className="absolute top-1 end-1 min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full bg-sanad-orange text-[9px] font-bold text-white ring-2 ring-white">
                      {unread.messages > 9 ? '9+' : unread.messages}
                    </span>
                  )}
                </Link>

                <Link
                  href="/notification"
                  className={cn(
                    'relative p-2.5 rounded-xl transition-colors',
                    pathname.startsWith('/notification')
                      ? 'bg-sanad-blue-soft text-sanad-blue'
                      : 'text-text-body hover:text-sanad-blue hover:bg-sanad-bg'
                  )}
                  aria-label={t('nav.notifications')}
                  title={t('nav.notifications')}
                >
                  <Bell size={19} />
                  {unread.notifications > 0 && (
                    <span className="absolute top-1 end-1 min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full bg-sanad-orange text-[9px] font-bold text-white ring-2 ring-white">
                      {unread.notifications > 9 ? '9+' : unread.notifications}
                    </span>
                  )}
                </Link>

                {/* Profile Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setProfileOpen((o) => !o)}
                    className="flex items-center gap-2 bg-sanad-navy text-white ps-2 pe-3 py-1.5 rounded-xl hover:bg-sanad-blue transition-colors text-xs sm:text-sm font-semibold shadow-sm"
                    aria-label={t('nav.profileMenu')}
                    aria-expanded={profileOpen}
                  >
                    <Avatar
                      src={user?.avatar || user?.avatarUrl || ''}
                      avatarType={user?.avatarType}
                      name={user?.name || 'Student'}
                      size="xs"
                      className="border border-white/40"
                    />
                    <span className="max-w-[110px] truncate">{user?.name ?? t('common.profile')}</span>
                    <ChevronDown size={14} className={cn('transition-transform', profileOpen && 'rotate-180')} />
                  </button>

                  {profileOpen && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setProfileOpen(false)} />
                      <div className="absolute end-0 top-full mt-2 w-56 bg-white rounded-2xl shadow-sanad-lg border border-sanad-silver/80 overflow-hidden z-20 animate-in">
                        <div className="p-3.5 border-b border-sanad-silver/60 bg-sanad-bg/60 flex items-center gap-2.5">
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
                          {user?.userRole === 'INSTRUCTOR' && (
                            <Link
                              href="/instructor"
                              className="flex items-center gap-2 px-3 py-2 text-sm text-sanad-blue hover:bg-sanad-blue-soft rounded-xl transition-colors font-bold"
                            >
                              <LayoutDashboard size={15} />
                              {t('nav.doctorDashboard')}
                            </Link>
                          )}
                          <Link
                            href="/dashboard"
                            className="flex items-center gap-2 px-3 py-2 text-sm text-text-body hover:bg-sanad-bg hover:text-sanad-blue rounded-xl transition-colors font-medium"
                          >
                            <LayoutDashboard size={15} />
                            {isAr ? 'لوحة الطالب' : 'Student Dashboard'}
                          </Link>
                          <Link
                            href="/evaluations"
                            className="flex items-center gap-2 px-3 py-2 text-sm text-text-body hover:bg-sanad-bg hover:text-sanad-blue rounded-xl transition-colors font-medium"
                          >
                            <Award size={15} />
                            {isAr ? 'التقييمات' : 'Evaluations'}
                          </Link>
                          <Link
                            href="/profile"
                            className="flex items-center gap-2 px-3 py-2 text-sm text-text-body hover:bg-sanad-bg hover:text-sanad-blue rounded-xl transition-colors font-medium"
                          >
                            <User size={15} />
                            {t('nav.myProfile')}
                          </Link>
                          <Link
                            href="/"
                            className="flex items-center gap-2 px-3 py-2 text-sm text-text-body hover:bg-sanad-bg hover:text-sanad-blue rounded-xl transition-colors font-medium"
                          >
                            <Home size={15} />
                            {isAr ? 'الصفحة الرئيسية' : 'Public Home'}
                          </Link>
                          <div className="my-1 border-t border-sanad-silver/60" />
                          <button
                            type="button"
                            onClick={logout}
                            className="w-full flex items-center gap-2 text-start px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 rounded-xl transition-colors font-semibold"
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
              <div className="flex items-center gap-2">
                <Link href="/auth/login">
                  <Button variant="ghost" size="sm">
                    {isAr ? 'تسجيل الدخول' : 'Sign In'}
                  </Button>
                </Link>
                <Link href="/onboarding/register">
                  <Button variant="accent" size="sm" className="px-5">
                    {isAr ? 'إنشاء حساب' : 'Create Account'}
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
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-sanad-bg border border-sanad-silver rounded-xl text-xs font-bold text-sanad-navy"
              aria-label={t('nav.toggleLang')}
            >
              <Globe size={13} className="text-sanad-blue" />
              <span>{lang === 'en' ? 'AR' : 'EN'}</span>
            </button>

            {isAuthenticated && (
              <>
                <Link
                  href="/messages"
                  className="relative p-2 text-sanad-navy hover:bg-sanad-bg rounded-xl"
                  aria-label={t('nav.messages')}
                >
                  <MessageSquare size={19} />
                  {unread.messages > 0 && (
                    <span className="absolute top-1 end-1 min-w-[14px] h-3.5 px-0.5 flex items-center justify-center rounded-full bg-sanad-orange text-[8px] font-bold text-white">
                      {unread.messages > 9 ? '9+' : unread.messages}
                    </span>
                  )}
                </Link>
                <Link
                  href="/notification"
                  className="relative p-2 text-sanad-navy hover:bg-sanad-bg rounded-xl"
                  aria-label={t('nav.notifications')}
                >
                  <Bell size={19} />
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
              className="p-2 text-sanad-navy hover:bg-sanad-bg rounded-xl border border-sanad-silver/70 transition-colors"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label={t('nav.openMenu')}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-white border-t border-sanad-silver shadow-xl animate-in">
          <div className="section-container py-4 flex flex-col gap-1">
            {NAV_LINKS.map((link) => {
              const isActive =
                pathname === link.href || (link.href !== '/' && pathname.startsWith(link.href))
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'text-sm font-semibold py-3 px-4 rounded-xl transition-colors flex items-center justify-between',
                    isActive
                      ? 'bg-sanad-blue text-white font-bold'
                      : 'text-sanad-navy hover:bg-sanad-bg hover:text-sanad-blue'
                  )}
                >
                  <span>{link.label}</span>
                </Link>
              )
            })}

            <div className="border-t border-sanad-silver/70 mt-2 pt-3 space-y-1.5">
              {isAuthenticated ? (
                <>
                  <div className="px-3 py-2 flex items-center gap-3 rounded-xl bg-sanad-bg">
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
                  {user?.userRole === 'INSTRUCTOR' && (
                    <Link
                      href="/instructor"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center justify-between text-sm font-bold py-2.5 px-4 rounded-xl bg-sanad-blue-soft text-sanad-blue"
                    >
                      <span>{t('nav.doctorDashboard')}</span>
                    </Link>
                  )}
                  <Link
                    href="/evaluations"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-between text-sm font-semibold py-2.5 px-4 rounded-xl hover:bg-sanad-bg text-sanad-navy"
                  >
                    <span>{isAr ? 'التقييمات الأكاديمية والمهنية' : 'Evaluations'}</span>
                  </Link>
                  <Link
                    href="/profile"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-between text-sm font-semibold py-2.5 px-4 rounded-xl hover:bg-sanad-bg text-sanad-navy"
                  >
                    <span>{t('nav.myProfile')}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout()
                      setMobileOpen(false)
                    }}
                    className="w-full text-start text-sm font-semibold py-2.5 px-4 rounded-xl text-rose-600 hover:bg-rose-50 transition-colors"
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
                      {isAr ? 'إنشاء حساب' : 'Create Account'}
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
