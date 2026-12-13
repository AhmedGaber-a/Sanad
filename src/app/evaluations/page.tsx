'use client'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { Award, ShieldCheck, Briefcase, RefreshCw, ArrowLeft, ArrowRight } from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { LoadingState, EmptyState } from '@/components/ui/StateDisplay'
import { DualEvaluationDisplay } from '@/components/project/DualEvaluationDisplay'
import { EvaluationVisual } from '@/components/visuals/EvaluationVisual'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'
import { cn } from '@/lib/utils/cn'

interface ProjectSummary {
  id: string
  title: string
  type: string
  courseCode?: string | null
  courseName?: string | null
  domain?: string
}

interface SkillLearnedItem {
  id: string
  skill: string
  score: number
  teacher?: { name: string } | null
}

interface PointsPayload {
  points: number
  skillsLearned: SkillLearnedItem[]
  skillsTaught: Array<{ id: string; skill: string; status: string; learner?: { name: string } | null }>
}

export default function EvaluationsPage() {
  const { user, isLoading: authLoading } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight

  const [projects, setProjects] = useState<ProjectSummary[]>([])
  const [selectedId, setSelectedId] = useState<string>('')
  const [pointsData, setPointsData] = useState<PointsPayload | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (authLoading || !user) return
    let cancelled = false

    const load = async () => {
      setLoading(true)
      const [projRes, ptsRes] = await Promise.all([
        fetch('/api/projects', { credentials: 'include', cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/points', { credentials: 'include', cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ])

      if (cancelled) return

      const list: ProjectSummary[] = Array.isArray(projRes?.projects) ? projRes.projects : []
      setProjects(list)
      if (list.length > 0) setSelectedId(list[0].id)
      if (ptsRes) setPointsData(ptsRes)
      setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [authLoading, user])

  return (
    <AppLayout>
      <div className="bg-sanad-bg min-h-screen py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {/* Calm Editorial Header */}
          <Card variant="softBlue" padding="lg">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="min-w-0">
                <Badge variant="orange" className="mb-3">
                  <ShieldCheck size={13} />
                  <span>{isAr ? 'مساران مستقلان للتقييم' : 'Two Independent Evaluation Tracks'}</span>
                </Badge>
                <h1 className="heading-page">
                  {isAr ? 'التقييمات الأكاديمية والمهنية' : 'Academic & Professional Evaluations'}
                </h1>
                <p className="text-xs sm:text-sm text-text-body mt-1.5 max-w-2xl">
                  {isAr
                    ? 'استعرض تقييم عضو هيئة التدريس الأكاديمي (/20) لكل مشروع بشكل مستقل عن التقييم المهني التطبيقي.'
                    : 'Review instructor academic grading (/20) independently alongside practical industry assessments.'}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="hidden md:block">
                  <EvaluationVisual tone="light" size="sm" />
                </div>
                <Link href="/practical">
                  <Button variant="ghost" size="sm">
                    <Briefcase size={15} />
                    <span>{isAr ? 'الانتقال للمشروعات' : 'Go to Projects'}</span>
                    <ArrowIcon size={15} />
                  </Button>
                </Link>
              </div>
            </div>
          </Card>

          {loading ? (
            <LoadingState label={isAr ? 'جارٍ تحميل سجل التقييمات...' : 'Loading evaluations...'} />
          ) : (
            <>
              {/* Project Evaluations Selector & Dual Display */}
              {projects.length === 0 ? (
                <EmptyState
                  icon={Award}
                  title={isAr ? 'لا توجد مشروعات مرتبطة بك بعد' : 'No Linked Projects Yet'}
                  description={
                    isAr
                      ? 'عند مشاركتك في المشروعات العملية المرتبطة بمقرراتك ستظهر تقييماتك الأكاديمية والمهنية هنا.'
                      : 'Once you join course projects, your independent evaluations will display here.'
                  }
                  action={
                    <Link href="/practical">
                      <Button variant="primary" size="md">
                        {isAr ? 'استكشاف المشروعات' : 'Explore Projects'}
                      </Button>
                    </Link>
                  }
                />
              ) : (
                <div className="space-y-5">
                  <Card padding="md">
                    <p className="text-xs font-bold text-text-muted mb-3">
                      {isAr ? 'اختر مشروعًا لعرض تقييميه الأكاديمي والمهني:' : 'Select a project to inspect its evaluations:'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {projects.map((p) => {
                        const active = p.id === selectedId
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setSelectedId(p.id)}
                            className={cn(
                              'inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all text-start',
                              active
                                ? 'border-sanad-blue bg-sanad-blue text-white shadow-sm'
                                : 'border-sanad-silver bg-white text-sanad-navy hover:border-sanad-blue/50'
                            )}
                          >
                            {p.courseCode && (
                              <span
                                dir="ltr"
                                className={cn(
                                  'font-mono text-[11px] px-1.5 py-0.5 rounded-md border',
                                  active
                                    ? 'bg-white/15 border-white/30 text-white'
                                    : 'bg-sanad-blue/10 border-sanad-blue/20 text-sanad-blue'
                                )}
                              >
                                {p.courseCode}
                              </span>
                            )}
                            <span>{p.title}</span>
                          </button>
                        )
                      })}
                    </div>
                  </Card>

                  {selectedId && <DualEvaluationDisplay projectId={selectedId} />}
                </div>
              )}

              {/* Verified Skill Exchange Outcomes */}
              <Card padding="lg">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-sanad-blue-soft text-sanad-blue flex items-center justify-center shrink-0">
                      <RefreshCw size={20} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-kufi text-lg font-bold text-sanad-navy leading-[1.55]">
                        {isAr ? 'نتائج تبادل المهارات الموثقة' : 'Verified Skill Exchange Outcomes'}
                      </h2>
                      <p className="text-xs text-text-muted">
                        {isAr
                          ? 'مهارات اكتسبتها أو شاركتها مع زملائك واجتزت تقييمها بنجاح.'
                          : 'Skills learned or taught through peer skill exchange.'}
                      </p>
                    </div>
                  </div>
                  <Link href="/learning">
                    <Button variant="ghost" size="sm">
                      {isAr ? 'تبادل المهارات' : 'Skill Exchange'}
                    </Button>
                  </Link>
                </div>

                {!pointsData || (pointsData.skillsLearned.length === 0 && pointsData.skillsTaught.length === 0) ? (
                  <p className="text-sm text-text-muted rounded-2xl bg-sanad-bg p-5 text-center">
                    {isAr
                      ? 'لا توجد جلسات تبادل مهارات مقيمة بعد.'
                      : 'No evaluated skill exchange sessions recorded yet.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2.5">
                      <p className="text-xs font-bold text-sanad-navy">
                        {isAr ? 'مهارات مكتسبة:' : 'Skills Learned:'}
                      </p>
                      {pointsData.skillsLearned.length === 0 ? (
                        <p className="text-xs text-text-muted">{isAr ? 'لا يوجد بعد.' : 'None yet.'}</p>
                      ) : (
                        pointsData.skillsLearned.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl bg-sanad-bg border border-sanad-silver/80 px-4 py-3 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-bold text-sanad-navy truncate">{item.skill}</p>
                              {item.teacher?.name && (
                                <p className="text-xs text-text-muted">
                                  {isAr ? `مع ${item.teacher.name}` : `With ${item.teacher.name}`}
                                </p>
                              )}
                            </div>
                            <Badge variant="emerald">{item.score}%</Badge>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="space-y-2.5">
                      <p className="text-xs font-bold text-sanad-navy">
                        {isAr ? 'مهارات قمت بمشاركتها:' : 'Skills Shared:'}
                      </p>
                      {pointsData.skillsTaught.length === 0 ? (
                        <p className="text-xs text-text-muted">{isAr ? 'لا يوجد بعد.' : 'None yet.'}</p>
                      ) : (
                        pointsData.skillsTaught.slice(0, 6).map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl bg-sanad-bg border border-sanad-silver/80 px-4 py-3 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-bold text-sanad-navy truncate">{item.skill}</p>
                              {item.learner?.name && (
                                <p className="text-xs text-text-muted">
                                  {isAr ? `المتعلم: ${item.learner.name}` : `Learner: ${item.learner.name}`}
                                </p>
                              )}
                            </div>
                            <Badge variant={item.status === 'PASSED' ? 'blue' : 'silver'}>
                              {item.status}
                            </Badge>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
