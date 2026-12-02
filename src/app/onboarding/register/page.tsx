'use client'
import React, { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Mail, Lock, User, Building2, GraduationCap, Link2, Eye, EyeOff, AlertCircle, ArrowLeft, ArrowRight } from 'lucide-react'
import { OnboardingShell } from '@/components/onboarding/OnboardingShell'
import { Input, Select } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useOnboarding } from '@/lib/context/OnboardingContext'
import { useLanguage } from '@/lib/context/LanguageContext'
import { EGYPT_FACULTIES } from '@/lib/data/egyptFaculties'
import { cn } from '@/lib/utils/cn'

function RegisterStepContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { state, updateState } = useOnboarding()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const NextArrow = isAr ? ArrowLeft : ArrowRight

  const queryEmail = searchParams.get('email') || ''
  const [email, setEmail] = useState(queryEmail || state.email || '')
  const [fullName, setFullName] = useState(state.fullName || '')
  const [avatarType, setAvatarType] = useState<'male' | 'female'>(state.avatarType || 'male')
  const [college, setCollege] = useState(state.college || '')
  const [facultyChoice, setFacultyChoice] = useState(
    state.college && (EGYPT_FACULTIES as readonly string[]).includes(state.college)
      ? state.college
      : state.college
        ? '__other__'
        : ''
  )
  const [academicYear, setAcademicYear] = useState<number | null>(state.academicYear ?? null)
  const [password, setPassword] = useState(state.password || '')
  const [confirmPassword, setConfirmPassword] = useState(state.password || '')
  const [showPass, setShowPass] = useState(false)
  const [linkedin, setLinkedin] = useState(state.socialLinks?.linkedin || '')
  const [twitter, setTwitter] = useState(state.socialLinks?.twitter || '')
  const [facebook, setFacebook] = useState(state.socialLinks?.facebook || '')
  const [error, setError] = useState('')

  useEffect(() => {
    if (queryEmail) setEmail(queryEmail)
  }, [queryEmail])

  const finalFaculty =
    facultyChoice === '__other__' ? college.trim() : facultyChoice || college.trim()

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!fullName.trim() || fullName.trim().length < 2) {
      setError(isAr ? 'يرجى إدخال الاسم الكامل.' : 'Please enter your full name.')
      return
    }
    if (!email.trim() || !email.includes('@')) {
      setError(isAr ? 'يرجى إدخال بريد إلكتروني صحيح.' : 'Please enter a valid email address.')
      return
    }
    if (!finalFaculty || !academicYear) {
      setError(
        isAr
          ? 'يرجى اختيار الكلية / التخصص والسنة الدراسية.'
          : 'Please select your faculty/department and academic year.'
      )
      return
    }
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

    updateState({
      name: fullName.trim().split(' ')[0] || fullName.trim(),
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      password,
      avatarType,
      college: finalFaculty,
      academicYear,
      specialty: finalFaculty,
      socialLinks: {
        ...(linkedin.trim() ? { linkedin: linkedin.trim() } : {}),
        ...(twitter.trim() ? { twitter: twitter.trim() } : {}),
        ...(facebook.trim() ? { facebook: facebook.trim() } : {}),
      },
    })

    router.push('/onboarding/skills')
  }

  return (
    <OnboardingShell
      step={1}
      title={isAr ? 'إنشاء حساب طالب جديد' : 'Create Student Account'}
      subtitle={
        isAr
          ? 'أدخل بياناتك الأكاديمية الأساسية لربط ملفك بمقرراتك ومشروعاتك العملية داخل منصة سند.'
          : 'Enter your academic details to connect your profile with your enrolled courses and practical projects.'
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-800"
        >
          <AlertCircle size={18} className="shrink-0 mt-0.5 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleContinue} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            required
            label={isAr ? 'الاسم الكامل' : 'Full Name'}
            placeholder={isAr ? 'مثال: أحمد محمد حسن' : 'e.g. Ahmed Mohamed'}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            leftIcon={<User size={16} />}
          />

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
        </div>

        {/* Gender / Avatar Style */}
        <div>
          <span className="block text-sm font-semibold text-sanad-navy mb-2">
            {isAr ? 'الصورة الرمزية للملف' : 'Profile Avatar'}
          </span>
          <div className="grid grid-cols-2 gap-3">
            {[
              { id: 'male' as const, label: isAr ? 'طالب' : 'Male Student' },
              { id: 'female' as const, label: isAr ? 'طالبة' : 'Female Student' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAvatarType(opt.id)}
                className={cn(
                  'rounded-xl border px-4 py-3 text-sm font-semibold transition-all',
                  avatarType === opt.id
                    ? 'border-sanad-blue bg-sanad-blue-soft text-sanad-blue ring-2 ring-sanad-blue/20'
                    : 'border-sanad-silver bg-white text-sanad-navy hover:border-sanad-blue/40'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Faculty & Academic Year */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select
            required
            label={isAr ? 'الكلية / التخصص' : 'Faculty / Department'}
            value={facultyChoice}
            onChange={(e) => {
              const val = e.target.value
              setFacultyChoice(val)
              if (val !== '__other__') setCollege(val)
              else setCollege('')
            }}
          >
            <option value="">{isAr ? 'اختر الكلية أو التخصص...' : 'Select faculty...'}</option>
            {EGYPT_FACULTIES.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
            <option value="__other__">{isAr ? 'أخرى (تحديد يدوي)' : 'Other (specify)'}</option>
          </Select>

          <Select
            required
            label={isAr ? 'الفرقة الدراسية' : 'Academic Year'}
            value={academicYear ?? ''}
            onChange={(e) => setAcademicYear(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">{isAr ? 'اختر الفرقة...' : 'Select year...'}</option>
            <option value="1">{isAr ? 'الفرقة الأولى' : 'Year 1'}</option>
            <option value="2">{isAr ? 'الفرقة الثانية' : 'Year 2'}</option>
            <option value="3">{isAr ? 'الفرقة الثالثة' : 'Year 3'}</option>
            <option value="4">{isAr ? 'الفرقة الرابعة' : 'Year 4'}</option>
          </Select>
        </div>

        {facultyChoice === '__other__' && (
          <Input
            required
            label={isAr ? 'اسم الكلية أو القسم' : 'Specify Faculty / Department'}
            placeholder={isAr ? 'أدخل اسم الكلية أو الشعبة' : 'Enter department name'}
            value={college}
            onChange={(e) => setCollege(e.target.value)}
            leftIcon={<Building2 size={16} />}
          />
        )}

        {/* Password */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            type={showPass ? 'text' : 'password'}
            dir="ltr"
            required
            label={isAr ? 'كلمة المرور' : 'Password'}
            placeholder="••••••••"
            hint={isAr ? '8 أحرف على الأقل' : 'Minimum 8 characters'}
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
            label={isAr ? 'تأكيد كلمة المرور' : 'Confirm Password'}
            placeholder="••••••••"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            leftIcon={<Lock size={16} />}
          />
        </div>

        {/* Optional Social Profiles */}
        <div className="pt-3 border-t border-sanad-silver/70">
          <div className="flex items-center gap-2 text-xs font-bold text-sanad-navy mb-3">
            <GraduationCap size={15} className="text-sanad-blue" />
            <span>
              {isAr
                ? 'روابط مهنية إضافية (اختياري)'
                : 'Optional Professional Links'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              type="url"
              dir="ltr"
              placeholder="LinkedIn URL"
              value={linkedin}
              onChange={(e) => setLinkedin(e.target.value)}
              leftIcon={<Link2 size={14} />}
            />
            <Input
              type="url"
              dir="ltr"
              placeholder="X / Twitter URL"
              value={twitter}
              onChange={(e) => setTwitter(e.target.value)}
              leftIcon={<Link2 size={14} />}
            />
            <Input
              type="url"
              dir="ltr"
              placeholder="GitHub / Portfolio URL"
              value={facebook}
              onChange={(e) => setFacebook(e.target.value)}
              leftIcon={<Link2 size={14} />}
            />
          </div>
        </div>

        <div className="pt-4 flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
          <Link
            href="/auth/login"
            className="text-xs font-semibold text-text-muted hover:text-sanad-navy"
          >
            {isAr ? 'مسجّل بالفعل؟ تسجيل الدخول' : 'Already registered? Sign in'}
          </Link>
          <Button type="submit" variant="primary" size="lg" className="w-full sm:w-auto">
            <span>{isAr ? 'التالي: اختيار المهارات' : 'Next: Select Skills'}</span>
            <NextArrow size={17} />
          </Button>
        </div>
      </form>
    </OnboardingShell>
  )
}

export default function OnboardingRegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-sanad-bg flex items-center justify-center">
          <div className="h-10 w-10 rounded-2xl bg-sanad-blue-soft animate-pulse" />
        </div>
      }
    >
      <RegisterStepContent />
    </Suspense>
  )
}
