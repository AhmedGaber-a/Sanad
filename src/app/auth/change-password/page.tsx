'use client'
import React, { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Mail, Lock, KeyRound, Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react'
import { AuthSplitShell } from '@/components/auth/AuthSplitShell'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useLanguage } from '@/lib/context/LanguageContext'

function ChangePasswordContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  const [step, setStep] = useState<'start' | 'confirm'>('start')
  const [email, setEmail] = useState(searchParams.get('email') || '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  useEffect(() => {
    const q = searchParams.get('email')
    if (q) setEmail(q)
  }, [searchParams])

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setInfo('')
    if (!email.trim() || !currentPassword) {
      setError(
        isAr
          ? 'يرجى إدخال البريد وكلمة المرور المؤقتة.'
          : 'Enter your email and temporary password.'
      )
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/auth/change-password/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), currentPassword }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || (isAr ? 'بيانات الدخول غير صحيحة.' : 'Invalid credentials.'))
        return
      }
      setInfo(
        data.message ||
          (isAr
            ? 'تم إرسال كود التأكيد إلى بريدك الجامعي.'
            : 'Confirmation code sent to your university email.')
      )
      setStep('confirm')
    } catch {
      setError(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      setLoading(false)
    }
  }

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (newPassword.length < 8) {
      setError(
        isAr ? 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.' : 'Password must be at least 8 characters.'
      )
      return
    }
    if (newPassword !== confirmPassword) {
      setError(isAr ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/auth/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          code: code.trim(),
          password: newPassword,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || (isAr ? 'تعذر تغيير كلمة المرور.' : 'Password change failed.'))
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
      title={isAr ? 'تغيير كلمة المرور الإلزامي' : 'Required Password Update'}
      subtitle={
        step === 'start'
          ? isAr
            ? 'لأول تسجيل دخول بكلمة مرور مؤقتة، أكد كلمة المرور الحالية لإرسال كود التفعيل.'
            : 'Confirm your temporary password to receive an email verification code.'
          : isAr
            ? 'أدخل الكود المرسل إلى بريدك وكلمة المرور الجديدة.'
            : 'Enter the emailed code and your new password.'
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

      {step === 'start' ? (
        <form onSubmit={handleStart} className="space-y-4">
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
            type={showPass ? 'text' : 'password'}
            dir="ltr"
            required
            label={isAr ? 'كلمة المرور المؤقتة' : 'Temporary Password'}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            leftIcon={<Lock size={16} />}
            rightIcon={
              <button type="button" onClick={() => setShowPass((v) => !v)}>
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            }
          />
          <Button type="submit" variant="primary" size="lg" fullWidth isLoading={loading}>
            {isAr ? 'إرسال كود التأكيد' : 'Send Confirmation Code'}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleConfirm} className="space-y-4">
          <Input
            type="text"
            dir="ltr"
            inputMode="numeric"
            maxLength={6}
            required
            label={isAr ? 'كود التأكيد (6 أرقام)' : 'Confirmation Code (6 digits)'}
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
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            leftIcon={<Lock size={16} />}
            rightIcon={
              <button type="button" onClick={() => setShowPass((v) => !v)}>
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            }
          />
          <Input
            type={showPass ? 'text' : 'password'}
            dir="ltr"
            required
            label={isAr ? 'تأكيد كلمة المرور' : 'Confirm Password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            leftIcon={<Lock size={16} />}
          />
          <Button type="submit" variant="primary" size="lg" fullWidth isLoading={loading}>
            {isAr ? 'اعتماد كلمة المرور الجديدة' : 'Confirm New Password'}
          </Button>
        </form>
      )}

      <div className="mt-5 pt-4 border-t border-sanad-silver/70 text-center text-xs">
        <Link href="/auth/login" className="font-semibold text-sanad-blue hover:text-sanad-navy">
          {isAr ? 'العودة لتسجيل الدخول' : 'Back to Sign In'}
        </Link>
      </div>
    </AuthSplitShell>
  )
}

export default function ChangePasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-sanad-bg flex items-center justify-center">
          <div className="h-10 w-10 rounded-2xl bg-sanad-blue-soft animate-pulse" />
        </div>
      }
    >
      <ChangePasswordContent />
    </Suspense>
  )
}
