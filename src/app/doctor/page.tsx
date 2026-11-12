// src/app/doctor/page.tsx
'use client';
import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/context/AuthContext';
import { ShieldCheck, Info } from 'lucide-react';

export default function DoctorPortalPage() {
  const { user, isLoading, isAuthenticated } = useAuth();
  const router = useRouter();

  // Defense-in-depth client verification
  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        router.replace('/auth/login?redirect=/doctor');
      } else if (user?.userRole !== 'INSTRUCTOR' && user?.userRole !== 'ADMIN') {
        router.replace('/?denied=doctor_area_restricted');
      }
    }
  }, [isLoading, isAuthenticated, user, router]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="w-8 h-8 border-3 border-brand-orange border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Intentionally Empty Workspace Canvas for Faculty Engineering Team
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center">
      <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 p-8 text-center shadow-sm">
        <div className="w-14 h-14 bg-orange-50 text-brand-orange rounded-2xl flex items-center justify-center mx-auto mb-4 border border-orange-100">
          <ShieldCheck size={28} />
        </div>
        <h1 className="text-xl font-black text-slate-900 mb-2">
          بوابة أعضاء هيئة التدريس
        </h1>
        <p className="text-xs text-slate-500 mb-6 leading-relaxed">
          Faculty & Academic Supervisor Portal
        </p>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-start flex items-start gap-3">
          <Info size={18} className="text-slate-400 shrink-0 mt-0.5" />
          <p className="text-xs text-slate-600 leading-relaxed">
            تم تخصيص وعزل هذه المساحة مع معايير الصلاحيات والحماية اللازمة. تم إبقاء هذا القسم فارغاً وجاهزاً للتنفيذ والتطوير من قِبل الفريق البرمجي المخصص لاحقاً.
          </p>
        </div>
      </div>
    </div>
  );
}
