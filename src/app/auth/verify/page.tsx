'use client'
import React, { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Mail, KeyRound, AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react'
import { AuthSplitShell } from '@/components/auth/AuthSplitShell'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useLanguage } from '@/lib/context/LanguageContext'

function VerifyFormContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  const [email, setEmail] = useState(searchParams.get('email') || '')
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  useEffect(() => {
    const qEmail = searchParams.get('email')
    if (qEmail) setEmail(qEmail)
  }, [searchParams])

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setInfo('')
    if (!email.trim() || !otp.trim()) {
      setError(isAr ? 'أدخل البريد الإلكتروني وكود التفعيل.' : 'Enter your email and verification code.')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), otp: otp.trim() }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || (isAr ? 'تعذر تفعيل الحساب، راجع الكود.' : 'Verification failed.'))
        return
      }
      router.replace('/auth/login?verified=1')
    } catch {
      setError(isAr ? 'تعذر الاتصال بالخادم، حاول مجددًا.' : 'Network error, please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    if (!email.trim() || cooldown > 0) return
    setError('')
    setInfo('')
    setResending(true)
    try {
      const res = await fetch('/api/auth/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || (isAr ? 'تعذر إعادة إرسال الكود.' : 'Could not resend code.'))
        return
      }
      setInfo(
        data.message ||
          (isAr
            ? 'إذا كانت البيانات صحيحة، سيصل كود تفعيل جديد إلى بريدك.'
            : 'If eligible, a new verification code has been sent.')
      )
      setCooldown(60)
    } catch {
      setError(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      setResending(false)
    }
  }

  return (
    <AuthSplitShell
      title={isAr ? 'تفعيل الحساب الجامعي' : 'Verify Your Account'}
      subtitle={
        isAr
          ? 'أدخل كود التفعيل المكوّن من 6 أرقام المرسل إلى بريدك الجامعي.'
          : 'Enter the 6-digit verification code sent to your university email.'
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

      {info && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-800">
          <CheckCircle2 size={18} className="shrink-0 mt-0.5 text-emerald-600" />
          <span>{info}</span>
        </div>
      )}

      <form onSubmit={handleVerify} className="space-y-4">
        <Input
          type="email"
          dir="ltr"
          required
          label={isAr ? 'البريد الجامعي' : 'University Email'}
          placeholder="student@fa-hists.edu.eg"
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
          label={isAr ? 'كود التفعيل (6 أرقام)' : 'Verification Code (6 digits)'}
          placeholder="000000"
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
          leftIcon={<KeyRound size={16} />}
          className="tracking-[0.35em] font-mono font-bold text-center text-base"
        />

        <Button type="submit" variant="primary" size="lg" fullWidth isLoading={loading}>
          {isAr ? 'تأكيد وتفعيل الحساب' : 'Verify Account'}
        </Button>
      </form>

      <div className="mt-5 pt-4 border-t border-sanad-silver/70 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <button
          type="button"
          onClick={handleResend}
          disabled={resending || cooldown > 0 || !email.trim()}
          className="inline-flex items-center gap-1.5 font-semibold text-sanad-blue hover:text-sanad-navy disabled:opacity-50"
        >
          <RefreshCw size={14} className={resending ? 'animate-spin' : ''} />
          <span>
            {cooldown > 0
              ? isAr
                ? `إعادة الإرسال بعد ${cooldown} ث`
                : `Resend in ${cooldown}s`
              : isAr
                ? 'إعادة إرسال كود التفعيل'
                : 'Resend verification code'}
          </span>
        </button>

        <Link
          href="/auth/login"
          className="font-semibold text-text-muted hover:text-sanad-navy transition-colors"
        >
          {isAr ? 'العودة لتسجيل الدخول' : 'Back to Sign In'}
        </Link>
      </div>
    </AuthSplitShell>
  )
}

export default function VerifyPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-sanad-bg flex items-center justify-center">
          <div className="h-10 w-10 rounded-2xl bg-sanad-blue-soft animate-pulse" />
        </div>
      }
    >
      <VerifyFormContent />
    </Suspense>
  )
}
