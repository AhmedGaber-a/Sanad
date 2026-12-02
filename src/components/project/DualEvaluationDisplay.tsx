'use client'
import React, { useEffect, useState } from 'react'
import { GraduationCap, Briefcase, ShieldCheck, CheckCircle2, Clock, Star, Award } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { LoadingState, ErrorState } from '@/components/ui/StateDisplay'
import { useLanguage } from '@/lib/context/LanguageContext'
import { cn } from '@/lib/utils/cn'

interface AcademicEvaluation {
  status: 'EVALUATED' | 'DRAFT' | 'PENDING'
  score: number | null
  maxScore: number
  feedback: string | null
  evaluatorName: string | null
  evaluatorCollege?: string | null
  evaluatedAt: string | null
  message?: string
}

interface CompanyEvaluation {
  status: 'EVALUATED' | 'PENDING'
  assessmentStatus?: string | null
  solutionQuality?: number | null
  implementationQuality?: number | null
  professionalStandards?: number | null
  marketRelevance?: number | null
  feedback?: string | null
  evaluatorName?: string | null
  evaluatedAt?: string | null
  message?: string
}

interface EvaluationsResponse {
  projectId: string
  studentId: string
  academicEvaluation: AcademicEvaluation
  companyEvaluation: CompanyEvaluation
}

const ASSESSMENT_STATUS_LABELS: Record<string, { ar: string; en: string; variant: 'emerald' | 'blue' | 'orange' | 'silver' }> = {
  VERIFIED_PRACTICAL: { ar: 'معتمد عمليًا', en: 'Verified Practical', variant: 'emerald' },
  HIGH_POTENTIAL: { ar: 'إمكانات واعدة', en: 'High Potential', variant: 'blue' },
  NEEDS_IMPROVEMENT: { ar: 'يحتاج تطويرًا', en: 'Needs Improvement', variant: 'orange' },
  PENDING_REVIEW: { ar: 'قيد المراجعة', en: 'Pending Review', variant: 'silver' },
}

function MetricRow({ label, value }: { label: string; value?: number | null }) {
  if (typeof value !== 'number') return null
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 border-b border-sanad-silver/50 last:border-b-0">
      <span className="text-xs font-medium text-text-body">{label}</span>
      <div className="flex items-center gap-1 text-amber-500">
        {Array.from({ length: 5 }).map((_, idx) => (
          <Star
            key={idx}
            size={13}
            className={cn(idx < Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-slate-300')}
          />
        ))}
        <span className="text-xs font-bold text-sanad-navy ms-1 tabular-nums">{value}/5</span>
      </div>
    </div>
  )
}

/**
 * Strictly separates Academic Evaluation (Instructor-owned, /20) from
 * Independent Professional Evaluation (Industry review) — never combining scores.
 */
export function DualEvaluationDisplay({ projectId }: { projectId: string }) {
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  const [data, setData] = useState<EvaluationsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    if (!projectId) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/projects/${projectId}/evaluations`, {
        credentials: 'include',
        cache: 'no-store',
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        setError(d.error || (isAr ? 'تعذر تحميل بيانات التقييم.' : 'Failed to load evaluations.'))
        return
      }
      setData(await res.json())
    } catch {
      setError(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [projectId])

  if (loading) {
    return <LoadingState label={isAr ? 'جارٍ تحميل التقييمات...' : 'Loading evaluations...'} />
  }

  if (error) {
    return <ErrorState description={error} onRetry={load} />
  }

  if (!data) return null

  const ac = data.academicEvaluation
  const co = data.companyEvaluation
  const statusMeta =
    (co.assessmentStatus && ASSESSMENT_STATUS_LABELS[co.assessmentStatus]) || null

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-sanad-blue-soft/60 border border-sanad-blue/20 px-4 py-3 flex items-center gap-2.5 text-xs text-sanad-navy">
        <ShieldCheck size={17} className="text-sanad-blue shrink-0" />
        <span>
          {isAr
            ? 'يحافظ سند على استقلالية التقييم الأكاديمي لعضو هيئة التدريس عن التقييم المهني التطبيقي دون أي دمج أو احتساب معدل تراكمي.'
            : 'Sanad preserves strict independence between faculty academic evaluation and external professional assessment with no combined score.'}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Track 1: Academic Evaluation */}
        <Card padding="lg" className="border-t-4 border-t-sanad-blue flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-sanad-blue-soft text-sanad-blue flex items-center justify-center shrink-0">
                  <GraduationCap size={22} />
                </div>
                <div>
                  <h3 className="font-kufi text-base sm:text-lg font-bold text-sanad-navy">
                    {isAr ? 'التقييم الأكاديمي' : 'Academic Evaluation'}
                  </h3>
                  <p className="text-xs text-text-muted">
                    {isAr ? 'مسؤولية عضو هيئة التدريس بالمقرر' : 'Course Instructor Assessment'}
                  </p>
                </div>
              </div>

              {ac.status === 'EVALUATED' ? (
                <Badge variant="emerald">
                  <CheckCircle2 size={13} />
                  <span>{isAr ? 'مُعتمد' : 'Evaluated'}</span>
                </Badge>
              ) : (
                <Badge variant="silver">
                  <Clock size={13} />
                  <span>
                    {ac.status === 'DRAFT'
                      ? isAr
                        ? 'قيد المراجعة'
                        : 'Draft'
                      : isAr
                        ? 'في الانتظار'
                        : 'Pending'}
                  </span>
                </Badge>
              )}
            </div>

            {ac.status === 'EVALUATED' ? (
              <div className="space-y-4">
                <div className="rounded-2xl bg-sanad-bg border border-sanad-silver/80 p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-text-muted">
                      {isAr ? 'درجة المشروع الأكاديمية' : 'Academic Project Score'}
                    </p>
                    <p className="font-kufi text-3xl font-extrabold text-sanad-navy mt-1 tabular-nums">
                      {ac.score ?? '—'}{' '}
                      <span className="text-base font-semibold text-text-muted">
                        / {ac.maxScore || 20}
                      </span>
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-white border border-sanad-silver flex items-center justify-center text-sanad-blue">
                    <Award size={24} />
                  </div>
                </div>

                {ac.feedback && (
                  <div className="rounded-2xl bg-white border border-sanad-silver/80 p-4">
                    <p className="text-xs font-bold text-sanad-navy mb-1.5">
                      {isAr ? 'ملاحظات عضو هيئة التدريس:' : 'Instructor Feedback:'}
                    </p>
                    <p className="text-sm text-text-body leading-relaxed whitespace-pre-line">
                      {ac.feedback}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-sanad-bg border border-dashed border-sanad-silver p-6 text-center text-sm text-text-muted">
                {ac.message ||
                  (isAr
                    ? 'لم يصدر التقييم الأكاديمي بعد لهذا المشروع.'
                    : 'Academic evaluation has not been published yet.')}
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-sanad-silver/60 flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
            <span>
              {ac.evaluatorName
                ? `${isAr ? 'المُقيّم:' : 'Evaluator:'} ${ac.evaluatorName}`
                : isAr
                  ? 'دكتور المقرر'
                  : 'Course Instructor'}
            </span>
            {ac.evaluatedAt && (
              <span className="tabular-nums">
                {new Date(ac.evaluatedAt).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')}
              </span>
            )}
          </div>
        </Card>

        {/* Track 2: Professional Evaluation */}
        <Card padding="lg" className="border-t-4 border-t-sanad-orange flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-orange-50 text-sanad-orange-dark flex items-center justify-center shrink-0">
                  <Briefcase size={22} />
                </div>
                <div>
                  <h3 className="font-kufi text-base sm:text-lg font-bold text-sanad-navy">
                    {isAr ? 'التقييم المهني' : 'Professional Evaluation'}
                  </h3>
                  <p className="text-xs text-text-muted">
                    {isAr ? 'مراجعة تطبيقية مستقلة وفق معايير السوق' : 'Independent Practical Review'}
                  </p>
                </div>
              </div>

              {co.status === 'EVALUATED' ? (
                <Badge variant={statusMeta?.variant || 'orange'}>
                  {statusMeta ? (isAr ? statusMeta.ar : statusMeta.en) : isAr ? 'مُقيّم مهنيًا' : 'Reviewed'}
                </Badge>
              ) : (
                <Badge variant="silver">
                  <Clock size={13} />
                  <span>{isAr ? 'في الانتظار' : 'Pending'}</span>
                </Badge>
              )}
            </div>

            {co.status === 'EVALUATED' ? (
              <div className="space-y-4">
                <div className="rounded-2xl bg-sanad-bg border border-sanad-silver/80 p-4 space-y-1">
                  <MetricRow
                    label={isAr ? 'جودة الحل المقترح' : 'Solution Quality'}
                    value={co.solutionQuality}
                  />
                  <MetricRow
                    label={isAr ? 'جودة التنفيذ التطبيقي' : 'Implementation Quality'}
                    value={co.implementationQuality}
                  />
                  <MetricRow
                    label={isAr ? 'الالتزام بالمعايير المهنية' : 'Professional Standards'}
                    value={co.professionalStandards}
                  />
                  <MetricRow
                    label={isAr ? 'الملاءمة لمتطلبات السوق' : 'Market Relevance'}
                    value={co.marketRelevance}
                  />
                </div>

                {co.feedback && (
                  <div className="rounded-2xl bg-white border border-sanad-silver/80 p-4">
                    <p className="text-xs font-bold text-sanad-navy mb-1.5">
                      {isAr ? 'التوصيات والملاحظات المهنية:' : 'Professional Feedback:'}
                    </p>
                    <p className="text-sm text-text-body leading-relaxed whitespace-pre-line">
                      {co.feedback}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-sanad-bg border border-dashed border-sanad-silver p-6 text-center text-sm text-text-muted">
                {co.message ||
                  (isAr
                    ? 'لم تصدر المراجعة المهنية بعد لهذا المشروع.'
                    : 'Professional review has not been published yet.')}
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-sanad-silver/60 flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
            <span>
              {isAr ? 'جهة التقييم: هيئة المراجعة المهنية المستقلة' : 'Evaluator: Independent Professional Review'}
            </span>
            {co.evaluatedAt && (
              <span className="tabular-nums">
                {new Date(co.evaluatedAt).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')}
              </span>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
