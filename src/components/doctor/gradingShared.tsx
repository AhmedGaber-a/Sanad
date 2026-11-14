'use client';
// src/components/doctor/gradingShared.tsx
// Pieces shared by the doctor's two grading pages: projects and skill exchange.
import React from 'react';
import { useAuth } from '@/lib/context/AuthContext';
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

export const COLOR_CLASS: Record<BonusColor, string> = {
  green: 'bg-green-100 text-green-800 border-green-300',
  blue: 'bg-blue-100 text-blue-800 border-blue-300',
  amber: 'bg-amber-100 text-amber-800 border-amber-300',
  red: 'bg-red-100 text-red-700 border-red-300',
  gray: 'bg-gray-100 text-gray-600 border-gray-300',
};

export function parseGrade(raw: string, max: number): number | null {
  if (raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : null;
}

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
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="number"
        min={0}
        max={max}
        step={1}
        inputMode="numeric"
        value={draft.grade}
        onChange={(e) => onChange({ grade: e.target.value })}
        aria-label={`الدرجة من ${max}`}
        className="w-20 rounded-lg border border-gray-300 px-2 py-1 text-center"
      />
      <span className="text-sm text-gray-500">/ {max}</span>
      <input
        value={draft.feedback}
        onChange={(e) => onChange({ feedback: e.target.value })}
        placeholder="ملاحظات (اختياري)"
        className="min-w-[160px] flex-1 rounded-lg border border-gray-300 px-2 py-1 text-sm"
      />
      <button
        type="button"
        onClick={onSave}
        disabled={saving}
        className="rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-bold text-white disabled:opacity-50"
      >
        {saving ? 'بيتحفظ...' : 'حفظ'}
      </button>
    </div>
  );
}

/** Sign-in / doctor check. `gate` is a ready message when the page must not render, otherwise null. */
export function useDoctorGate() {
  const { user, isAuthenticated } = useAuth();
  const isDoctor = user?.userRole === 'INSTRUCTOR';
  const gate = !isAuthenticated ? (
    <p className="rounded-2xl bg-white p-6 text-center">سجّل دخولك عشان تشوف لوحة الدكتور.</p>
  ) : !isDoctor ? (
    <p className="rounded-2xl bg-white p-6 text-center">الصفحة دي للدكاترة بس.</p>
  ) : null;
  return { isAuthenticated, isDoctor, gate };
}

export function NoticeBar({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return (
    <div
      role="status"
      className={`mb-4 rounded-xl px-4 py-2 text-sm ${
        notice.type === 'ok' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'
      }`}
    >
      {notice.text}
    </div>
  );
}
