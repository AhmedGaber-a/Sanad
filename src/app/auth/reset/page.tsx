'use client'
import React, { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Mail, KeyRound, Lock, Eye, EyeOff, AlertCircle } from 'lucide-react'
import { AuthSplitShell } from '@/components/auth/AuthSplitShell'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useLanguage } from '@/lib/context/LanguageContext'

function ResetFormContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  const [email, setEmail] = useState(searchParams.get('email') || '')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const q = searchParams.get('email')
    if (q) setEmail(q)
  }, [searchParams])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (password.length < 8) {
      setError(
        isAr
          ? 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.'
          : 'Password must be at least 8 characters.'
      )
      return
    }
    if (password !== confirmPassword) {
      setError(isAr ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/auth/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), code: code.trim(), password }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || (isAr ? 'تعذر إعادة تعيين كلمة المرور.' : 'Reset failed.'))
        return
      }
      router.replace('/auth/login?reset=1')
    } catch {
      setError(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthSplitShell
      title={isAr ? 'تعيين كلمة مرور جديدة' : 'Set New Password'}
      subtitle={
        isAr
          ? 'أدخل الكود المرسل إلى بريدك ثم اختر كلمة مرور جديدة لا تقل عن 8 أحرف.'
          : 'Enter the emailed code and choose a new password (at least 8 characters).'
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-800"
        >
          <AlertCircle size={18} className="shrink-0 mt-0.5 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          type="email"
          dir="ltr"
          required
          label={isAr ? 'البريد الجامعي' : 'University Email'}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          leftIcon={<Mail size={16} />}
        />

        <Input
          type="text"
          dir="ltr"
          inputMode="numeric"
          maxLength={6}
          required
          label={isAr ? 'كود الاستعادة (6 أرقام)' : 'Reset Code (6 digits)'}
          placeholder="000000"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          leftIcon={<KeyRound size={16} />}
          className="tracking-[0.35em] font-mono font-bold text-center"
        />

        <Input
          type={showPass ? 'text' : 'password'}
          dir="ltr"
          required
          label={isAr ? 'كلمة المرور الجديدة' : 'New Password'}
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          leftIcon={<Lock size={16} />}
          rightIcon={
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              aria-label={showPass ? 'إخفاء' : 'إظهار'}
            >
              {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          }
        />

        <Input
          type={showPass ? 'text' : 'password'}
          dir="ltr"
          required
          label={isAr ? 'تأكيد كلمة المرور الجديدة' : 'Confirm Password'}
          placeholder="••••••••"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          leftIcon={<Lock size={16} />}
        />

        <Button type="submit" variant="primary" size="lg" fullWidth isLoading={loading}>
          {isAr ? 'حفظ كلمة المرور الجديدة' : 'Save New Password'}
        </Button>
      </form>

      <div className="mt-5 pt-4 border-t border-sanad-silver/70 flex items-center justify-between text-xs">
        <Link href="/auth/forgot" className="font-semibold text-sanad-blue hover:text-sanad-navy">
          {isAr ? 'طلب كود جديد' : 'Request new code'}
        </Link>
        <Link href="/auth/login" className="font-semibold text-text-muted hover:text-sanad-navy">
          {isAr ? 'تسجيل الدخول' : 'Sign In'}
        </Link>
      </div>
    </AuthSplitShell>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-sanad-bg flex items-center justify-center">
          <div className="h-10 w-10 rounded-2xl bg-sanad-blue-soft animate-pulse" />
        </div>
      }
    >
      <ResetFormContent />
    </Suspense>
  )
}
