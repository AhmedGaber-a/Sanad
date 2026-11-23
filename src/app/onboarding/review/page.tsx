// src/app/onboarding/review/page.tsx
'use client';
import React, { useState } from 'react';
import { useLanguage } from '@/lib/context/LanguageContext';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle, FileText, Briefcase, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useOnboarding } from '@/lib/context/OnboardingContext';

export default function ReviewPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const { state, reset } = useOnboarding();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleFinish = async () => {
    setIsSubmitting(true);
    setError('');

    try {
      const allSkills = [...state.skills];
      if (state.customSkill && !allSkills.includes(state.customSkill)) {
        allSkills.push(state.customSkill);
      }

      const payload = {
        name: state.name || state.fullName?.split(' ')[0] || 'Student',
        fullName: state.fullName || 'Student',
        email: state.email,
        password: state.password || 'TemporaryPassword2026!',
        college: state.college || 'Computer Science',
        academicYear: state.academicYear,
        specialty: state.specialty || 'Cloud Architecture & Software Engineering',
        avatarType: state.avatarType === 'female' ? 'female' : 'male',
        skills: allSkills,
        languages: state.languages,
        bio: state.bio,
        resumeUrl: state.cvUrl || state.cvFilename || null,
        socialLinks: state.socialLinks,
        priorProjects: state.projects.map((p) => ({
          title: p.title,
          desc: p.description,
          skill: p.skill || allSkills[0] || 'General',
          fileUrl: p.fileUrl || p.filename || null,
        })),
      };

      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || t('onbRev.failed'));
        setIsSubmitting(false);
        return;
      }

      reset();
      const redirectTarget = data.redirectUrl || `/auth/verify?email=${encodeURIComponent(state.email)}`;
      router.push(redirectTarget);
    } catch {
      setError(t('verify.serverError'));
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg-cream flex flex-col items-center px-4 py-12">
      <div className="w-full max-w-2xl">
        <div className="mb-8">
          <p className="text-text-muted text-sm font-semibold uppercase tracking-wider mb-2">{t('onb.step5Of5')}</p>
          <h1 className="text-3xl md:text-5xl font-extrabold text-text-primary mb-4">{t('onbRev.title')}</h1>
          <p className="text-text-body">{t('onbRev.sub')}</p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-2xl text-sm mb-6 flex items-start gap-3">
            <AlertCircle size={20} className="flex-shrink-0 mt-0.5 text-red-500" />
            <p className="font-semibold">{error}</p>
          </div>
        )}

        <div className="bg-white rounded-3xl p-6 md:p-8 border border-gray-100 shadow-sm space-y-6 mb-8">
          {/* Account */}
          <div className="flex items-start justify-between border-b border-gray-100 pb-4">
            <div>
              <span className="text-xs font-bold text-text-muted uppercase tracking-wider block mb-1">{t('onbRev.account')}</span>
              <p className="text-text-primary font-bold">{state.fullName || t('onbRev.student')} ({state.email || t('login.emailPh')})</p>
              <p className="text-xs text-text-muted mt-0.5">{state.college}</p>
            </div>
            <button onClick={() => router.push('/onboarding/register')} className="text-xs text-brand-orange hover:underline font-semibold">
              {t('onbRev.edit')}
            </button>
          </div>

          {/* Skills */}
          <div className="border-b border-gray-100 pb-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-text-muted uppercase tracking-wider">{t('onbRev.skills')}</span>
              <button onClick={() => router.push('/onboarding/skills')} className="text-xs text-brand-orange hover:underline font-semibold">
                {t('onbRev.edit')}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {state.skills.map((s) => (
                <Badge key={s} variant="orange" className="text-xs">{s}</Badge>
              ))}
              {state.customSkill && (
                <Badge variant="navy" className="text-xs">{state.customSkill}</Badge>
              )}
              {state.skills.length === 0 && !state.customSkill && (
                <span className="text-xs text-text-muted">{t('onbRev.noSkills')}</span>
              )}
            </div>
          </div>

          {/* Projects */}
          <div className="border-b border-gray-100 pb-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-text-muted uppercase tracking-wider">{t('onbRev.projects')}</span>
              <button onClick={() => router.push('/onboarding/projects')} className="text-xs text-brand-orange hover:underline font-semibold">
                {t('onbRev.edit')}
              </button>
            </div>
            {state.projects.length === 0 ? (
              <p className="text-xs text-text-muted">{t('onbRev.noProjects')}</p>
            ) : (
              <div className="space-y-2">
                {state.projects.map((p, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl text-sm">
                    <Briefcase size={16} className="text-brand-orange" />
                    <span className="font-semibold text-text-primary">{p.title || t('onbRev.untitled')}</span>
                    {p.filename && <span className="text-xs text-text-muted">({p.filename})</span>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* CV */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-text-muted uppercase tracking-wider">{t('onbRev.cv')}</span>
              <button onClick={() => router.push('/onboarding/cv')} className="text-xs text-brand-orange hover:underline font-semibold">
                {t('onbRev.edit')}
              </button>
            </div>
            {state.cvFilename ? (
              <div className="flex items-center gap-2 p-3 bg-green-50 text-green-800 rounded-xl text-sm font-medium">
                <FileText size={16} />
                <span>{state.cvFilename}</span>
              </div>
            ) : (
              <p className="text-xs text-text-muted">{t('onbRev.noCv')}</p>
            )}
          </div>
        </div>

        {/* Navigation */}
        <div className="flex justify-between items-center border-t border-gray-200 pt-6">
          <Button variant="ghost" onClick={() => router.push('/onboarding/cv')}>
            <ArrowLeft size={16} className="me-2 rtl:rotate-180" /> {t('onbRev.back')}
          </Button>
          <Button
            variant="primary"
            size="lg"
            onClick={handleFinish}
            isLoading={isSubmitting}
            className="rounded-xl px-8"
          >
            Complete Setup & Verify <CheckCircle size={18} className="ml-2" />
          </Button>
        </div>
      </div>
    </div>
  );
}
