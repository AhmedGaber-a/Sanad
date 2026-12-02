'use client'
import React, { useState } from 'react'
import Link from 'next/link'
import { Mail, AlertCircle, CheckCircle2, ArrowLeft, ArrowRight } from 'lucide-react'
import { AuthSplitShell } from '@/components/auth/AuthSplitShell'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useLanguage } from '@/lib/context/LanguageContext'

export default function ForgotPasswordPage() {
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight

  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sentMessage, setSentMessage] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSentMessage('')
    if (!email.trim()) {
      setError(isAr ? 'أدخل بريدك الجامعي.' : 'Please enter your university email.')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/auth/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || (isAr ? 'تعذر إرسال الطلب حاليًا.' : 'Request could not be processed.'))
        return
      }
      setSentMessage(
        data.message ||
          (isAr
            ? 'لو البريد مسجل عندنا ومفعل، سيصل كود استعادة كلمة المرور خلال دقائق.'
            : 'If your account exists and is verified, you will receive a reset code shortly.')
      )
    } catch {
      setError(isAr ? 'حدث خطأ في الاتصال بالخادم.' : 'Network error.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthSplitShell
      title={isAr ? 'استعادة كلمة المرور' : 'Reset Password'}
      subtitle={
        isAr
          ? 'أدخل بريدك الجامعي وسنرسل لك كودًا مؤقتًا لتعيين كلمة مرور جديدة.'
          : 'Enter your university email and we will send a 6-digit code to reset your password.'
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

      {sentMessage ? (
        <div className="space-y-5">
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3 text-sm text-emerald-900">
            <CheckCircle2 size={20} className="shrink-0 text-emerald-600 mt-0.5" />
            <p className="leading-relaxed">{sentMessage}</p>
          </div>
          <Link href={`/auth/reset?email=${encodeURIComponent(email.trim())}`} className="block">
            <Button variant="primary" size="lg" fullWidth>
              <span>{isAr ? 'إدخال كود الاستعادة' : 'Enter Reset Code'}</span>
              <ArrowIcon size={17} />
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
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
          <Button type="submit" variant="primary" size="lg" fullWidth isLoading={loading}>
            {isAr ? 'إرسال كود الاستعادة' : 'Send Reset Code'}
          </Button>
        </form>
      )}

      <div className="mt-6 pt-4 border-t border-sanad-silver/70 text-center text-xs">
        <Link href="/auth/login" className="font-semibold text-sanad-blue hover:text-sanad-navy">
          {isAr ? 'العودة لتسجيل الدخول' : 'Back to Sign In'}
        </Link>
      </div>
    </AuthSplitShell>
  )
}
