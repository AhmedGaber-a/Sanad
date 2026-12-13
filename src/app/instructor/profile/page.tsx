'use client';
// src/app/instructor/profile/page.tsx
// Instructor Academic Profile & Account Settings (Section 11.2 & 11.4).
import React, { useEffect, useState } from 'react';
import {
  UserCircle,
  GraduationCap,
  Mail,
  ShieldCheck,
  BookOpen,
  Users,
  Save,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import Link from 'next/link';
import { DoctorShell } from '@/components/doctor/DoctorShell';
import { Card, useDoctorGate } from '@/components/doctor/gradingShared';
import { useLanguage } from '@/lib/context/LanguageContext';

type ProfileData = {
  id: string;
  email: string;
  name: string;
  fullName: string;
  role: string;
  userRole: string;
  college: string;
  specialty: string;
  bio: string | null;
  assignedCoursesCount: number;
  studentsUnderCareCount: number;
  joinedAt: string;
};

export default function InstructorProfilePage() {
  const { isAuthenticated, isDoctor, gate } = useDoctorGate();
  const { t } = useLanguage();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !isDoctor) return;
    setLoading(true);
    fetch('/api/instructor/profile')
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'تعذر تحميل الملف الأكاديمي');
        setProfile(data.profile);
        setName(data.profile.name || '');
        setBio(data.profile.bio || '');
        setErrorMsg('');
      })
      .catch((err) => setErrorMsg(err.message))
      .finally(() => setLoading(false));
  }, [isAuthenticated, isDoctor]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg('');
    setErrorMsg('');

    try {
      const res = await fetch('/api/instructor/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, bio }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t('instr.profile.saveFail'));
      setSuccessMsg(t('instr.profile.saveOk'));
      if (profile) {
        setProfile({ ...profile, name: data.profile.name, bio: data.profile.bio });
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DoctorShell>
      {gate ?? (
        <div className="flex flex-col gap-6">
          {/* Header */}
          <div className="min-w-0">
            <h1 className="heading-page">{t('instr.profile.title')}</h1>
            <p className="mt-1 text-sm text-slate-500">
              {t('instr.profile.subtitle')}
            </p>
          </div>

          {loading ? (
            <Card className="animate-pulse p-8">
              <div className="h-6 w-1/3 rounded bg-slate-200" />
              <div className="mt-4 h-4 w-1/2 rounded bg-slate-200" />
            </Card>
          ) : profile ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Left Column: Academic Identity Card */}
              <Card className="p-6 lg:col-span-1 flex flex-col justify-between">
                <div>
                  <div className="flex flex-col items-center text-center pb-6 border-b border-slate-100">
                    <span className="grid h-20 w-20 place-items-center rounded-3xl bg-sanad-blue text-2xl font-black text-white shadow-lg mb-4">
                      {profile.name.slice(0, 2)}
                    </span>
                    <h2 className="font-kufi text-xl leading-[1.55] font-extrabold text-sanad-navy break-words">{profile.fullName || profile.name}</h2>
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {t('instr.profile.verifiedBadge')}
                    </span>
                  </div>

                  <div className="mt-6 space-y-3.5 text-xs">
                    <div className="flex items-center gap-2.5 text-slate-600 min-w-0">
                      <Mail className="h-4 w-4 text-sanad-orange shrink-0" />
                      <span dir="ltr" className="font-semibold text-slate-700 truncate min-w-0">{profile.email}</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-slate-600 min-w-0">
                      <GraduationCap className="h-4 w-4 text-sanad-orange shrink-0" />
                      <span className="break-words min-w-0">{profile.college}</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-slate-600 min-w-0">
                      <BookOpen className="h-4 w-4 text-sanad-orange shrink-0" />
                      <span className="break-words min-w-0">{t('instr.profile.specialty')}: {profile.specialty}</span>
                    </div>
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-3 pt-6 border-t border-slate-100 text-center">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <span className="block text-2xl font-black text-sanad-navy tabular-nums">
                        {profile.assignedCoursesCount}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">{t('instr.profile.assignedCourses')}</span>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <span className="block text-2xl font-black text-sanad-navy tabular-nums">
                        {profile.studentsUnderCareCount}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">{t('instr.profile.studentsUnder')}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100">
                  <Link
                    href={`/auth/change-password?email=${encodeURIComponent(profile.email)}`}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-sanad-silver bg-white p-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                  >
                    <Lock className="h-3.5 w-3.5 text-slate-400" />
                    {t('instr.profile.changePassword')}
                  </Link>
                </div>
              </Card>

              {/* Right Column: Editable Profile Details */}
              <Card className="p-6 lg:col-span-2">
                <h3 className="text-lg font-extrabold text-sanad-navy mb-4">{t('instr.profile.accountSettings')}</h3>

                {successMsg && (
                  <div className="mb-4 flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    {successMsg}
                  </div>
                )}

                {errorMsg && (
                  <div className="mb-4 rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-600">
                    {errorMsg}
                  </div>
                )}

                <form onSubmit={handleSave} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      {t('instr.profile.displayName')}
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      className="w-full rounded-xl border border-sanad-silver bg-white p-3 text-sm text-slate-800 outline-none focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/20 transition"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      {t('instr.profile.email')}
                    </label>
                    <input
                      type="text"
                      value={profile.email}
                      disabled
                      className="w-full rounded-xl border border-sanad-silver bg-slate-100 p-3 text-sm text-slate-500 font-mono cursor-not-allowed"
                    />
                    <p className="mt-1 text-[11px] text-slate-400">
                      {t('instr.profile.passwordNote')}
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      {t('instr.profile.bioLabel')}
                    </label>
                    <textarea
                      rows={4}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder={t('instr.profile.bioPh')}
                      className="w-full rounded-xl border border-sanad-silver bg-white p-3 text-sm text-slate-800 outline-none focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/20 transition resize-none"
                    />
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex items-center gap-2 rounded-xl bg-sanad-blue px-6 py-2.5 text-sm font-bold text-white shadow transition hover:bg-sanad-blue/90 disabled:opacity-50"
                    >
                      <Save className="h-4 w-4" />
                      {saving ? t('instr.profile.saving') : t('instr.profile.saveBtn')}
                    </button>
                  </div>
                </form>
              </Card>
            </div>
          ) : null}
        </div>
      )}
    </DoctorShell>
  );
}
