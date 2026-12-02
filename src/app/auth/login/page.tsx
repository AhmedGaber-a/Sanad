'use client'
import React, { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Mail, Lock, Eye, EyeOff, CheckCircle2, AlertCircle, LogIn } from 'lucide-react'
import { AuthSplitShell } from '@/components/auth/AuthSplitShell'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'
import { safeRedirectPath } from '@/lib/utils/sanitize'

function LoginFormContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user, isLoading: authLoading, login } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  const rawRedirect = searchParams.get('redirect')
  const redirectTo = safeRedirectPath(rawRedirect, '/dashboard')
  const hasExplicitValidRedirect = !!rawRedirect && safeRedirectPath(rawRedirect, '') !== ''
  const isVerifiedParam = searchParams.get('verified') === '1' || searchParams.get('verified') === 'true'
  const isResetParam = searchParams.get('reset') === '1' || searchParams.get('reset') === 'true'
  const isExpiredParam = searchParams.get('expired') === '1'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (authLoading || !user || isVerifiedParam || isResetParam) return
    const dest =
      user.userRole === 'INSTRUCTOR' && !hasExplicitValidRedirect ? '/instructor' : redirectTo
    router.replace(dest)
  }, [authLoading, user, isVerifiedParam, isResetParam, redirectTo, hasExplicitValidRedirect, router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const trimmedEmail = email.trim()
    if (!trimmedEmail || !password) {
      setError(isAr ? 'يرجى إدخال البريد الإلكتروني وكلمة المرور.' : 'Please enter your email and password.')
      return
    }

    setLoading(true)
    try {
      const result = await login(trimmedEmail, password)

      if (result.mustChangePassword) {
        router.replace(`/auth/change-password?email=${encodeURIComponent(trimmedEmail)}`)
        return
      }
      if (result.unverified) {
        router.push(`/auth/verify?email=${encodeURIComponent(trimmedEmail)}`)
        return
      }
      if (!result.success) {
        setError(
          result.error ||
            (isAr ? 'البريد أو كلمة المرور غير صحيحة.' : 'Invalid email or password.')
        )
        return
      }

      const destination =
        result.role === 'INSTRUCTOR' && !hasExplicitValidRedirect ? '/instructor' : redirectTo
      router.replace(destination)
    } catch {
      setError(
        isAr
          ? 'حدث خطأ أثناء الاتصال بالخادم، يرجى المحاولة مرة أخرى.'
          : 'Network error while signing in. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthSplitShell
      title={isAr ? 'تسجيل الدخول إلى سند' : 'Sign in to Sanad'}
      subtitle={
        isAr
          ? 'أدخل بريدك الجامعي وكلمة المرور للوصول إلى مقرراتك ومشروعاتك.'
          : 'Enter your university email and password to access your courses and projects.'
      }
    >
      {isVerifiedParam && (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-800">
          <CheckCircle2 size={18} className="shrink-0 mt-0.5 text-emerald-600" />
          <span>
            {isAr
              ? 'تم تفعيل حسابك بنجاح! يمكنك تسجيل الدخول الآن.'
              : 'Your account has been verified. You can sign in now.'}
          </span>
        </div>
      )}

      {isResetParam && (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-800">
          <CheckCircle2 size={18} className="shrink-0 mt-0.5 text-emerald-600" />
          <span>
            {isAr
              ? 'تم تحديث كلمة المرور بنجاح! سجّل الدخول بكلمتك الجديدة.'
              : 'Your password was updated. Sign in with your new password.'}
          </span>
        </div>
      )}

      {isExpiredParam && (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs sm:text-sm text-amber-900">
          <AlertCircle size={18} className="shrink-0 mt-0.5 text-amber-600" />
          <span>
            {isAr
              ? 'انتهت صلاحية الجلسة السابقة. يرجى تسجيل الدخول مجددًا.'
              : 'Your session expired. Please sign in again.'}
          </span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-800"
        >
          <AlertCircle size={18} className="shrink-0 mt-0.5 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          type="email"
          dir="ltr"
          autoComplete="email"
          required
          label={isAr ? 'البريد الجامعي' : 'University Email'}
          placeholder="student@fa-hists.edu.eg"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          leftIcon={<Mail size={16} />}
          className="text-start"
        />

        <Input
          type={showPass ? 'text' : 'password'}
          dir="ltr"
          autoComplete="current-password"
          required
          label={isAr ? 'كلمة المرور' : 'Password'}
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          leftIcon={<Lock size={16} />}
          rightIcon={
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              aria-label={showPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
              className="text-text-muted hover:text-sanad-navy"
            >
              {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          }
          className="text-start"
        />

        <div className="flex items-center justify-between text-xs pt-1">
          <Link
            href="/auth/forgot"
            className="font-semibold text-sanad-blue hover:text-sanad-navy transition-colors"
          >
            {isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
          </Link>
          <Link
            href="/auth/verify"
            className="font-semibold text-text-muted hover:text-sanad-navy transition-colors"
          >
            {isAr ? 'تفعيل الحساب بكود' : 'Verify with code'}
          </Link>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          isLoading={loading}
          className="mt-2"
        >
          <LogIn size={18} />
          <span>{isAr ? 'تسجيل الدخول' : 'Sign In'}</span>
        </Button>
      </form>

      <div className="mt-6 pt-5 border-t border-sanad-silver/70 text-center text-sm text-text-muted">
        <span>{isAr ? 'طالب جديد في الأكاديمية؟ ' : 'New student? '}</span>
        <Link
          href="/onboarding/register"
          className="font-bold text-sanad-blue hover:text-sanad-navy transition-colors"
        >
          {isAr ? 'إنشاء حساب طالب' : 'Create Student Account'}
        </Link>
      </div>
    </AuthSplitShell>
  )
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-sanad-bg flex items-center justify-center">
          <div className="h-10 w-10 rounded-2xl bg-sanad-blue-soft animate-pulse" />
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  )
}
