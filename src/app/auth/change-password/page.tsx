// src/app/auth/change-password/page.tsx
// Forced password change for a first login with a temporary password.
// Step 1: current password + new password. Step 2: the 6-digit code sent to the university email.
'use client';
import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

const COOLDOWN_SECONDS = 60;

function ChangePasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = (searchParams.get('email') || '').trim().toLowerCase();

  const [step, setStep] = useState<1 | 2>(1);
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const requestCode = async (): Promise<boolean> => {
    const res = await fetch('/api/auth/change-password/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, currentPassword }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || 'تعذر إرسال الكود، تأكد من كلمة المرور الحالية.');
      return false;
    }
    setInfo(data.message || 'تم إرسال الكود.');
    setCooldown(COOLDOWN_SECONDS);
    return true;
  };

  const submitStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!email) { setError('الإيميل مش موجود، ارجع لصفحة الدخول وحاول تاني.'); return; }
    if (!currentPassword) { setError('اكتب كلمة المرور الحالية.'); return; }
    if (password.length < 8) { setError('كلمة المرور الجديدة لازم تكون 8 أحرف على الأقل.'); return; }
    if (password !== confirm) { setError('كلمة المرور الجديدة وتأكيدها مش متطابقين.'); return; }
    if (password === currentPassword) { setError('كلمة المرور الجديدة لازم تكون غير الحالية.'); return; }

    setIsLoading(true);
    const sent = await requestCode();
    setIsLoading(false);
    if (sent) setStep(2);
  };

  const submitStep2 = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!/^\d{6}$/.test(code.trim())) { setError('الكود لازم يكون 6 أرقام.'); return; }

    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code: code.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'الكود غير صحيح أو منتهي.');
        return;
      }
      router.replace('/auth/login?reset=true');
    } catch {
      setError('حصلت مشكلة في الاتصال، حاول تاني.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-bg-cream p-6 items-center justify-center">
      <div className="w-full max-w-sm">
        <h2 className="text-3xl font-extrabold text-text-primary mb-2 text-center">تغيير كلمة المرور</h2>
        <p className="text-center text-xs text-text-muted mb-6">
          {step === 1
            ? 'عشان تكمل، غيّر كلمة المرور المؤقتة لكلمة مرور خاصة بيك.'
            : `اكتب الكود اللي وصلك على ${email}`}
        </p>

        {error && <div className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-2xl text-xs mb-5">{error}</div>}
        {info && <div className="bg-green-50 border border-green-200 text-green-700 p-3 rounded-2xl text-xs mb-5">{info}</div>}

        {step === 1 ? (
          <form onSubmit={submitStep1} className="space-y-4">
            <Input
              label="كلمة المرور الحالية (المؤقتة)"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              leftIcon={<Lock size={16} />}
              autoComplete="current-password"
            />
            <Input
              label="كلمة المرور الجديدة"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              leftIcon={<Lock size={16} />}
              autoComplete="new-password"
            />
            <Input
              label="تأكيد كلمة المرور الجديدة"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              leftIcon={<Lock size={16} />}
              autoComplete="new-password"
            />
            <Button type="submit" variant="primary" fullWidth isLoading={isLoading} size="lg" className="rounded-xl h-11 font-bold">
              إرسال الكود
            </Button>
          </form>
        ) : (
          <form onSubmit={submitStep2} className="space-y-4">
            <Input
              label="كود التأكيد"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
            />
            <Button type="submit" variant="primary" fullWidth isLoading={isLoading} size="lg" className="rounded-xl h-11 font-bold">
              تأكيد وتغيير كلمة المرور
            </Button>
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={async () => { setIsLoading(true); await requestCode(); setIsLoading(false); }}
                disabled={cooldown > 0 || isLoading}
                className="font-bold text-brand-orange hover:underline disabled:text-text-muted disabled:no-underline disabled:cursor-not-allowed"
              >
                {cooldown > 0 ? `إعادة الإرسال بعد ${cooldown} ثانية` : 'إعادة إرسال الكود'}
              </button>
              <button type="button" onClick={() => { setStep(1); setCode(''); setError(''); setInfo(''); }} className="font-bold text-brand-orange hover:underline">
                رجوع
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ChangePasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">...</div>}>
      <ChangePasswordForm />
    </Suspense>
  );
}
