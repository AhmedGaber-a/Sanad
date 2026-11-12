// src/app/doctor/layout.tsx
'use client';
import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { LogOut, ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/lib/context/AuthContext';

export default function DoctorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col text-slate-800">
      {/* Isolated Doctor Header - Strictly separates faculty from student navigation */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/doctor" className="flex items-center gap-3">
              <Image
                src="/icon.png"
                alt="Elite Synergy Logo"
                width={140}
                height={50}
                priority
                unoptimized
                className="object-contain h-8 w-auto"
              />
            </Link>
            <span className="hidden sm:inline-block h-5 w-[1px] bg-gray-300" />
            <div className="flex items-center gap-1.5 bg-slate-100 text-slate-700 px-3 py-1 rounded-full text-xs font-semibold border border-slate-200">
              <ShieldCheck size={14} className="text-brand-orange" />
              <span>بوابة أعضاء هيئة التدريس (Doctor Portal)</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {user && (
              <div className="text-end hidden md:block">
                <p className="text-xs font-bold text-slate-900">{user.fullName || user.name}</p>
                <p className="text-[11px] text-slate-500 font-mono">{user.email}</p>
              </div>
            )}

            {/* Back to student platform if admin */}
            {user?.userRole === 'ADMIN' && (
              <Link
                href="/"
                className="text-xs font-medium text-slate-600 hover:text-brand-orange flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <span>منصة الطلاب</span>
                <ArrowRight size={13} className="rtl:rotate-180" />
              </Link>
            )}

            <button
              onClick={logout}
              className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700 px-3 py-1.5 rounded-lg hover:bg-rose-50 transition-colors border border-rose-100"
              aria-label="تسجيل الخروج"
            >
              <LogOut size={14} />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area - Intentionally clean and isolated */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {children}
      </main>
    </div>
  );
}
