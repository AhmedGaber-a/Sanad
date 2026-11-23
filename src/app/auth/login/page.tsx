// src/app/auth/login/page.tsx
'use client';
import React, { useState, useEffect, Suspense } from 'react';
import { useLanguage } from '@/lib/context/LanguageContext';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { Mail, Lock, Eye, EyeOff, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/lib/context/AuthContext';
import { safeRedirectPath } from '@/lib/utils/sanitize';

function LoginForm() {
  const { login, user, isLoading: authLoading } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get('redirect');
  const redirectTo = safeRedirectPath(rawRedirect, '/');
  const hasExplicitValidRedirect = !!rawRedirect && safeRedirectPath(rawRedirect, '') !== '';
  const isVerifiedParam = searchParams.get('verified') === 'true';
  const isResetParam = searchParams.get('reset') === 'true';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [notRegistered, setNotRegistered] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);

  // A user who is already signed in should not see the login form again.
  // replace() (not push) keeps this page out of the browser history, so Back does not return here.
  useEffect(() => {
    if (authLoading || !user || isVerifiedParam || isResetParam) return;
    const dest = user.userRole === 'INSTRUCTOR' && !hasExplicitValidRedirect ? '/instructor/grading' : redirectTo;
    router.replace(dest);
  }, [authLoading, user, isVerifiedParam, isResetParam, redirectTo, hasExplicitValidRedirect, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError(t('login.fillAll'));
      return;
    }
    setIsLoading(true);
    setError('');
    setNotRegistered(false);
    setUnverifiedEmail(null);

    const result = await login(email, password);

    if (result.mustChangePassword) {
      router.replace(`/auth/change-password?email=${encodeURIComponent(email.toLowerCase().trim())}`);
      return;
    }

    if (result.success) {
      // Doctors land on their dashboard unless the page was opened with an explicit valid ?redirect=.
      const destination = result.role === 'INSTRUCTOR' && !hasExplicitValidRedirect ? '/instructor/grading' : redirectTo;
      router.replace(destination);
    } else {
      setError(result.error || t('login.failed'));
      setNotRegistered(!!result.notRegistered);
      if (result.unverified) {
        setUnverifiedEmail(email.toLowerCase().trim());
      }
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left form panel */}
      <div className="flex-1 flex items-center justify-center bg-bg-cream p-6">
        <div className="w-full max-w-sm">
          <h2 className="text-3xl font-extrabold text-text-primary mb-2 text-center">{t('login.title')}</h2>
          <p className="text-center text-xs text-text-muted mb-6">{t('login.sub')}</p>

          {isResetParam && (
            <div className="bg-green-50 border border-green-200 text-green-700 p-3.5 rounded-2xl text-xs mb-5 flex items-start gap-2">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
              <span>{t('login.resetDone')}</span>
            </div>
          )}

          {isVerifiedParam && (
            <div className="bg-green-50 border border-green-200 text-green-700 p-3.5 rounded-2xl text-xs mb-5 flex items-start gap-2">
              <CheckCircle2 size={16} className="mt-0.5 flex-shrink-0 text-green-600" />
              <span>{t('login.verifiedDone')}</span>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 p-3.5 rounded-2xl text-xs mb-5 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle size={16} className="mt-0.5 flex-shrink-0 text-red-500" />
                <span className="font-semibold leading-relaxed">{error}</span>
              </div>

              {notRegistered && (
                <div className="pt-2">
                  <Link
                    href={`/onboarding/register?email=${encodeURIComponent(email)}`}
                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 bg-brand-orange text-white rounded-xl font-bold text-xs hover:bg-brand-orange-dark transition-all shadow-md"
                  >
                    {t('login.signUp')} <ArrowRight size={14} />
                  </Link>
                </div>
              )}

              {unverifiedEmail && (
                <div className="pt-2 border-t border-red-200/60">
                  <Link
                    href={`/auth/verify?email=${encodeURIComponent(unverifiedEmail)}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-orange hover:underline bg-white px-3 py-1.5 rounded-lg border border-red-200 shadow-sm"
                  >
                    {t('login.verifyNow')} <ArrowRight size={13} />
                  </Link>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label={t('login.email')}
              type="email"
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('login.emailPh')}
              leftIcon={<Mail size={16} />}
              className="text-left"
              autoComplete="email"
            />
            <Input
              label={t('login.password')}
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('login.passwordPh')}
              leftIcon={<Lock size={16} />}
              rightIcon={
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              }
              autoComplete="current-password"
            />

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 cursor-pointer text-text-muted">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="rounded text-brand-orange focus:ring-brand-orange"
                />
                {t('login.remember')}
              </label>
              <Link href="/auth/forgot" className="text-brand-orange hover:underline font-semibold">
                {t('login.forgot')}
              </Link>
            </div>

            <Button type="submit" variant="primary" fullWidth isLoading={isLoading} size="lg" className="rounded-xl h-11 font-bold">
              {t('login.submit')}
            </Button>

            <p className="text-center text-xs text-text-muted mt-5">
              {t('login.noAccount')}{' '}
              <Link href="/onboarding/register" className="text-brand-orange hover:underline font-bold">
                {t('login.createNow')}
              </Link>
            </p>
          </form>
        </div>
      </div>

      {/* Right branding panel (Clean Logo Only - No subtitle text) */}
      <div className="hidden lg:flex w-[45%] bg-bg-cream flex-col items-center justify-center p-12 border-l border-orange-100">
        <div className="relative w-full max-w-md aspect-[16/9]">
          <Image src="/assets/logo.png" alt="Elite Synergy Logo" fill className="object-contain" priority />
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const { t } = useLanguage();
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">{t('login.loading')}</div>}>
      <LoginForm />
    </Suspense>
  );
}
