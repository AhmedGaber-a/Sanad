'use client';
// src/components/doctor/gradingShared.tsx
// Shared building blocks for the doctor's grading pages: layout, controls and the grade editor.
// Colors come from the app's brand tokens (brand-navy, brand-orange, bg-cream) in tailwind.config.ts.
import React from 'react';
import { useAuth } from '@/lib/context/AuthContext';
import { useLanguage } from '@/lib/context/LanguageContext';
import type { BonusColor } from '@/lib/skillBonus';

export type Student = {
  id: string;
  name: string;
  fullName: string | null;
  college: string | null;
  academicYear: number | null;
};

export type Draft = { grade: string; feedback: string };
export type Notice = { type: 'ok' | 'err'; text: string } | null;

export function studentName(s: Student) {
  return s.fullName || s.name;
}

export async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'حصل خطأ، حاول تاني');
  return data;
}

export function parseGrade(raw: string, max: number): number | null {
  if (raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : null;
}

const TONE_CLASS: Record<BonusColor, string> = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  amber: 'bg-amber-50 text-amber-800 ring-amber-600/25',
  red: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  gray: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

export function Pill({
  tone = 'gray',
  children,
  className = '',
}: {
  tone?: BonusColor;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONE_CLASS[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('') || '؟';
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-brand-navy font-bold text-white ${
        size === 'md' ? 'h-10 w-10 text-sm' : 'h-8 w-8 text-xs'
      }`}
    >
      {initials}
    </span>
  );
}

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm ${className}`}>{children}</div>;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title?: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center justify-center py-12 text-center text-sm text-text-body">
      {Icon && <Icon className="h-10 w-10 text-slate-300 mb-3" />}
      {title && <p className="text-base font-extrabold text-brand-navy mb-1">{title}</p>}
      {description && <p className="max-w-md text-xs text-slate-500 leading-relaxed mb-2">{description}</p>}
      {children}
    </Card>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-text-body">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (next: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-xl bg-slate-100 p-1">
      {options.map(([id, text]) => {
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(id)}
            className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange ${
              active ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-600 hover:text-brand-navy'
            }`}
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-semibold text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tabular-nums text-brand-navy">{value}</p>
    </Card>
  );
}

export function NoticeBar({ notice }: { notice: Notice }) {
  if (!notice) return null;
  const ok = notice.type === 'ok';
  return (
    <div
      role="status"
      className={`mb-4 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ring-1 ring-inset ${
        ok ? 'bg-emerald-50 text-emerald-800 ring-emerald-600/20' : 'bg-rose-50 text-rose-700 ring-rose-600/20'
      }`}
    >
      <span aria-hidden="true">{ok ? '✓' : '!'}</span>
      {notice.text}
    </div>
  );
}

const INPUT_FOCUS = 'focus:border-brand-orange focus:outline-none focus:ring-2 focus:ring-brand-orange/30';

export function GradeEditor({
  max,
  draft,
  saving,
  onChange,
  onSave,
}: {
  max: number;
  draft: Draft;
  saving: boolean;
  onChange: (patch: Partial<Draft>) => void;
  onSave: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className={`flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 ${INPUT_FOCUS}`}>
        <input
          type="number"
          min={0}
          max={max}
          step={1}
          inputMode="numeric"
          value={draft.grade}
          onChange={(e) => onChange({ grade: e.target.value })}
          aria-label={`${t('instr.grading.gradeLabel')} ${max}`}
          className="w-12 bg-transparent text-center text-base font-bold tabular-nums text-brand-navy focus:outline-none"
        />
        <span className="text-sm text-slate-500">/ {max}</span>
      </label>
      <input
        value={draft.feedback}
        onChange={(e) => onChange({ feedback: e.target.value })}
        placeholder={t('instr.grading.feedbackPh')}
        className={`min-w-[160px] flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm ${INPUT_FOCUS}`}
      />
      <button
        type="button"
        onClick={onSave}
        disabled={saving}
        className="rounded-xl bg-brand-navy px-5 py-2 text-sm font-bold text-white transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange disabled:opacity-50"
      >
        {saving ? t('instr.grading.savingDraft') : t('instr.grading.saveDraft')}
      </button>
    </div>
  );
}

/** Sign-in / doctor check. `gate` is a ready message when the page must not render, otherwise null. */
export function useDoctorGate() {
  const { user, isAuthenticated } = useAuth();
  const { t } = useLanguage();
  const isDoctor = user?.userRole === 'INSTRUCTOR';
  const gate = !isAuthenticated ? (
    <EmptyState>{t('instr.gate.loginRequired')}</EmptyState>
  ) : !isDoctor ? (
    <EmptyState>{t('instr.gate.instructorOnly')}</EmptyState>
  ) : null;
  return { isAuthenticated, isDoctor, gate };
}
