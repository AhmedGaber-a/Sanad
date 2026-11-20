// src/components/project/DualEvaluationDisplay.tsx
/**
 * DualEvaluationDisplay Component (Section 6 & 11)
 *
 * Renders the two strictly independent evaluation systems:
 *  1. Academic Evaluation — Course Instructor (Max 20 points, educational concepts)
 *  2. Professional Evaluation — Elite Synergy Company (Practical solution quality, real-world standards)
 *
 * Guaranteed architectural separation:
 *  - Separate cards, separate evaluators, separate criteria.
 *  - Zero combined scores.
 *  - Clear pending states when an evaluation is awaiting review.
 */
import React, { useEffect, useState } from 'react';
import { Award, Briefcase, CheckCircle2, Clock, ShieldCheck, User } from 'lucide-react';

interface AcademicEvalData {
  status: 'EVALUATED' | 'PENDING';
  score?: number | null;
  maxScore: number;
  feedback?: string | null;
  evaluatorName?: string;
  evaluatorCollege?: string | null;
  evaluatedAt?: string;
  message?: string;
}

interface CompanyEvalData {
  status: 'EVALUATED' | 'PENDING';
  assessmentStatus?: string;
  solutionQuality?: string | null;
  implementationQuality?: string | null;
  professionalStandards?: string | null;
  marketRelevance?: string | null;
  feedback?: string | null;
  evaluatorName?: string;
  evaluatedAt?: string;
  message?: string;
}

interface EvaluationsResponse {
  academicEvaluation: AcademicEvalData;
  companyEvaluation: CompanyEvalData;
}

export function DualEvaluationDisplay({ projectId }: { projectId: string }) {
  const [data, setData] = useState<EvaluationsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    fetch(`/api/projects/${projectId}/evaluations`, {
      credentials: 'include',
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (isMounted && json) setData(json);
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [projectId]);

  if (loading) {
    return (
      <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3 text-slate-400 text-xs">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-brand-orange border-t-transparent" />
          <span>جاري تحميل تقييمات المشروع...</span>
        </div>
      </div>
    );
  }

  const academic = data?.academicEvaluation;
  const company = data?.companyEvaluation;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-black text-brand-navy">تقييمات المشروع العملية</h3>
          <p className="text-xs text-slate-500">
            يخضع كل مشروع لمسارين مستقلين للتقييم: مسار أكاديمي ومسار مهني معتمد.
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600">
          مساران مستقلان
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Card 1: Academic Evaluation (Instructor) */}
        <div className="flex flex-col justify-between rounded-3xl border border-blue-100 bg-gradient-to-b from-blue-50/40 to-white p-6 shadow-xs">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-blue-100/60">
              <div className="flex items-center gap-2 text-brand-navy font-bold text-sm">
                <Award className="h-5 w-5 text-blue-600" />
                <span>التقييم الأكاديمي</span>
              </div>
              <span className="rounded-full bg-blue-100/80 px-2.5 py-0.5 text-[11px] font-extrabold text-blue-700">
                أستاذ المقرر
              </span>
            </div>

            <div className="mt-4">
              {academic?.status === 'EVALUATED' && academic.score !== null ? (
                <div className="space-y-3">
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-black text-brand-navy">{academic.score}</span>
                    <span className="text-xs font-bold text-slate-400">/ 20 درجة</span>
                    <span className="me-auto inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" /> تم الاعتماد
                    </span>
                  </div>

                  {academic.feedback && (
                    <div className="rounded-2xl border border-blue-100 bg-white p-3 text-xs text-slate-700 leading-relaxed">
                      <p className="font-semibold text-slate-500 text-[10px] mb-1">ملاحظات الأستاذ:</p>
                      {academic.feedback}
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-2 text-[11px] text-slate-400">
                    <User className="h-3.5 w-3.5" />
                    <span>المقيم: {academic.evaluatorName}</span>
                    {academic.evaluatedAt && (
                      <span className="ms-auto text-[10px]">
                        {new Date(academic.evaluatedAt).toLocaleDateString('ar-EG')}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-6 text-center text-slate-400 space-y-2">
                  <Clock className="h-7 w-7 text-blue-300 animate-pulse" />
                  <p className="text-xs font-bold text-slate-600">قيد المراجعة الأكاديمية</p>
                  <p className="text-[11px] text-slate-400 max-w-xs">
                    سيظهر تقييم أستاذ المقرر (بحد أقصى 20 درجة) فور اكتمال مراجعة التسليمات.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Card 2: Professional Evaluation (Elite Synergy Company) */}
        <div className="flex flex-col justify-between rounded-3xl border border-orange-100 bg-gradient-to-b from-orange-50/40 to-white p-6 shadow-xs">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-orange-100/60">
              <div className="flex items-center gap-2 text-brand-navy font-bold text-sm">
                <Briefcase className="h-5 w-5 text-brand-orange" />
                <span>التقييم المهني والتطبيقي</span>
              </div>
              <span className="rounded-full bg-orange-100/80 px-2.5 py-0.5 text-[11px] font-extrabold text-brand-orange">
                شركة Elite Synergy
              </span>
            </div>

            <div className="mt-4">
              {company?.status === 'EVALUATED' ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-700">
                      <ShieldCheck className="h-4 w-4" /> معتمد مهنياً ({company.assessmentStatus})
                    </span>
                    {company.evaluatedAt && (
                      <span className="text-[10px] text-slate-400">
                        {new Date(company.evaluatedAt).toLocaleDateString('ar-EG')}
                      </span>
                    )}
                  </div>

                  {/* Qualitative Dimension Indicators */}
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    {company.solutionQuality && (
                      <div className="rounded-xl bg-white p-2 border border-orange-100/60">
                        <span className="text-slate-400 block text-[10px]">جودة الحل:</span>
                        <span className="font-bold text-slate-700">{company.solutionQuality}</span>
                      </div>
                    )}
                    {company.professionalStandards && (
                      <div className="rounded-xl bg-white p-2 border border-orange-100/60">
                        <span className="text-slate-400 block text-[10px]">معايير السوق:</span>
                        <span className="font-bold text-slate-700">{company.professionalStandards}</span>
                      </div>
                    )}
                  </div>

                  {company.feedback && (
                    <div className="rounded-2xl border border-orange-100 bg-white p-3 text-xs text-slate-700 leading-relaxed">
                      <p className="font-semibold text-slate-500 text-[10px] mb-1">تقرير الخبراء:</p>
                      {company.feedback}
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-2 text-[11px] text-slate-400">
                    <ShieldCheck className="h-3.5 w-3.5 text-brand-orange" />
                    <span>جهة الاعتماد: {company.evaluatorName}</span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-6 text-center text-slate-400 space-y-2">
                  <Clock className="h-7 w-7 text-orange-300 animate-pulse" />
                  <p className="text-xs font-bold text-slate-600">قيد التقييم المهني</p>
                  <p className="text-[11px] text-slate-400 max-w-xs">
                    يتم فحص الحلول المكتملة وتوثيقها مهنياً بواسطة خبراء شركة Elite Synergy عبر نظام الـ ERP.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
