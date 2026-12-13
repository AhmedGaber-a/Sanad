'use client'
import React, { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useSearchParams, useRouter } from 'next/navigation'
import {
  Briefcase,
  Search,
  Users,
  UserCheck,
  Clock,
  Sparkles,
  BookOpen,
  ArrowLeft,
  ArrowRight,
  X,
  FolderKanban,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Tabs } from '@/components/ui/Tabs'
import { Modal } from '@/components/ui/Modal'
import { LoadingState, EmptyState, ErrorState } from '@/components/ui/StateDisplay'
import { PracticalProjectVisual } from '@/components/visuals/PracticalProjectVisual'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'
import { cn } from '@/lib/utils/cn'

interface PracticalProjectItem {
  id: string
  slug: string
  title: string
  description: string
  type: 'TEAM' | 'SOLO' | string
  maxTeams: number
  teamsCount: number
  availableTeamsCount: number
  domain: string
  level: string
  doctor?: string | null
  completionTime?: string | null
  maxSlots: number
  isMega?: boolean
  academicOfferingId?: string | null
  courseName?: string | null
  courseCode?: string | null
  submissionsCount?: number
}

interface ProjectMatchResponse {
  studentName: string
  source?: 'AI' | 'GROUNDED_MATCH'
  recommendations: Array<{
    projectId: string
    projectTitle: string
    matchScore: number
    reasons: string[]
    skillsMatched: string[]
  }>
  overallAdvice: string
}

interface MatchResult {
  topRecommendation?: {
    teamId: string
    teamName: string
    matchScore: number
    recommendedRole: string
    synergyAnalysis: string
  } | null
  allMatches?: Array<{
    teamId: string
    teamName: string
    matchScore: number
    recommendedRole: string
    synergyAnalysis: string
  }>
  overallAdvice?: string
}

function PracticalProjectsContent() {
  const { user, isLoading: authLoading } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight

  const searchParams = useSearchParams()
  const router = useRouter()
  const offeringFilter = searchParams.get('offering') || ''

  const [projects, setProjects] = useState<PracticalProjectItem[]>([])
  const [enrolledOfferingsCount, setEnrolledOfferingsCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [typeTab, setTypeTab] = useState<'ALL' | 'TEAM' | 'SOLO'>('ALL')
  // Scope: ALL = all authorized projects; COURSES = course-linked grouped by subject; GENERAL = general
  const [scope, setScope] = useState<'ALL' | 'COURSES' | 'GENERAL'>(
    offeringFilter ? 'COURSES' : 'ALL'
  )
  const [domainFilter, setDomainFilter] = useState<string>('ALL')

  useEffect(() => {
    if (offeringFilter) {
      setScope('COURSES')
    }
  }, [offeringFilter])

  // AI project suggestion state (suggests PROJECTS matched to skills and enrolled subjects)
  const [matchOpen, setMatchOpen] = useState(false)
  const [matchLoading, setMatchLoading] = useState(false)
  const [matchResult, setMatchResult] = useState<ProjectMatchResponse | null>(null)
  const [matchError, setMatchError] = useState('')

  const loadProjects = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/projects', {
        credentials: 'include',
        cache: 'no-store',
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        setError(d.error || (isAr ? 'تعذر تحميل المشروعات.' : 'Failed to load projects.'))
        return
      }
      const data = await res.json()
      setProjects(Array.isArray(data.projects) ? data.projects : [])
      setEnrolledOfferingsCount(Number(data.enrolledOfferingsCount) || 0)
    } catch {
      setError(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!authLoading && user) {
      loadProjects()
    }
  }, [authLoading, user])

  const domains = useMemo(() => {
    const set = new Set<string>()
    projects.forEach((p) => {
      if (p.domain) set.add(p.domain)
    })
    return Array.from(set)
  }, [projects])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return projects.filter((p) => {
      if (offeringFilter && p.academicOfferingId !== offeringFilter) return false
      if (scope === 'GENERAL' && p.academicOfferingId) return false
      if (scope === 'COURSES' && !p.academicOfferingId) return false
      if (typeTab !== 'ALL' && p.type !== typeTab) return false
      if (domainFilter !== 'ALL' && p.domain !== domainFilter) return false
      if (q) {
        const hay = `${p.title} ${p.description} ${p.domain || ''} ${p.courseName || ''} ${p.courseCode || ''} ${p.doctor || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [projects, offeringFilter, typeTab, domainFilter, search, scope])

  // Course/All view: group filtered projects by subject name (each subject once, in its own block)
  const courseGroups = useMemo(() => {
    const map = new Map<string, PracticalProjectItem[]>()
    filtered.forEach((p) => {
      const key = p.courseName
        ? `${p.courseName}${p.courseCode ? ` (${p.courseCode})` : ''}`
        : (isAr ? 'مشروعات عامة' : 'General Projects')
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(p)
    })
    return Array.from(map.entries())
  }, [filtered, isAr])

  const runAiMatch = async () => {
    setMatchOpen(true)
    setMatchLoading(true)
    setMatchError('')
    try {
      const res = await fetch('/api/ai/match-project', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({}),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMatchError(json.error || (isAr ? 'تعذر تشغيل مطابقة الفرق.' : 'Matching unavailable.'))
        return
      }
      setMatchResult(json)
    } catch {
      setMatchError(isAr ? 'تعذر الاتصال بخدمة المطابقة.' : 'Network error.')
    } finally {
      setMatchLoading(false)
    }
  }

  return (
    <div className="bg-sanad-bg min-h-screen py-8 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Calm Editorial Header */}
        <Card variant="outlined" padding="lg">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <Badge variant="orange" className="mb-3">
                <Briefcase size={13} />
                <span>{isAr ? 'المشروعات والتحديات العملية' : 'Practical Projects Hub'}</span>
              </Badge>
              <h1 className="heading-page">
                {isAr ? 'المشروعات العملية المرتبطة بمقرراتك' : 'Course-Aligned Practical Projects'}
              </h1>
              <p className="text-xs sm:text-sm text-text-body mt-2 leading-relaxed">
                {isAr
                  ? 'اختر مشروعًا فرديًا أو جماعيًا مرتبطًا بمقرراتك المسجلة، كوّن فريقك أو انضم لزملائك، وابدأ التنفيذ التطبيقي.'
                  : 'Explore course-linked individual and team projects, collaborate in dedicated workspaces, and submit real deliverables.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div className="hidden lg:block">
                <PracticalProjectVisual tone="blue" size="sm" />
              </div>
              <div className="rounded-xl bg-sanad-bg border border-sanad-silver px-4 py-2.5 text-center">
                <p className="font-kufi text-xl font-extrabold text-sanad-navy tabular-nums">
                  {projects.length}
                </p>
                <p className="text-[11px] text-text-muted">
                  {isAr ? 'مشروع متاح لك' : 'Available Projects'}
                </p>
              </div>
              <div className="rounded-xl bg-sanad-bg border border-sanad-silver px-4 py-2.5 text-center">
                <p className="font-kufi text-xl font-extrabold text-sanad-navy tabular-nums">
                  {enrolledOfferingsCount}
                </p>
                <p className="text-[11px] text-text-muted">
                  {isAr ? 'مقررات مرتبطة' : 'Course Offerings'}
                </p>
              </div>
              <Button variant="accent" size="md" onClick={runAiMatch}>
                <Sparkles size={16} />
                <span>{isAr ? 'اقتراح مشروعات بالذكاء الاصطناعي' : 'AI Project Match'}</span>
              </Button>
            </div>
          </div>
        </Card>

        {/* Search + Filters */}
        <Card padding="md" className="space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 min-w-0">
            <div className="w-full xl:flex-1 xl:max-w-md min-w-0">
              <Input
                placeholder={
                  isAr
                    ? 'ابحث بعنوان المشروع، المقرر، المجال أو الدكتور...'
                    : 'Search by project title, course, domain, instructor...'
                }
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search size={16} />}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 min-w-0">
              <Tabs
                value={scope}
                onChange={(v) => setScope(v as 'ALL' | 'COURSES' | 'GENERAL')}
                options={[
                  {
                    key: 'ALL',
                    label: isAr ? 'الكل' : 'All',
                    badge: projects.length,
                  },
                  {
                    key: 'COURSES',
                    label: isAr ? 'مشروعات المواد' : 'Course Projects',
                    badge: projects.filter((p) => !!p.academicOfferingId).length,
                  },
                  {
                    key: 'GENERAL',
                    label: isAr ? 'عام' : 'General',
                    badge: projects.filter((p) => !p.academicOfferingId).length,
                  },
                ]}
              />

              <Tabs
                value={typeTab}
                onChange={setTypeTab}
                options={[
                  { key: 'ALL', label: isAr ? 'الكل' : 'All', badge: projects.length },
                  {
                    key: 'TEAM',
                    label: isAr ? 'مشروعات فرق' : 'Team',
                    badge: projects.filter((p) => p.type === 'TEAM').length,
                  },
                  {
                    key: 'SOLO',
                    label: isAr ? 'مشروعات فردية' : 'Solo',
                    badge: projects.filter((p) => p.type === 'SOLO').length,
                  },
                ]}
              />
            </div>
          </div>

          {(domains.length > 1 || offeringFilter) && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-sanad-silver/60">
              {offeringFilter && (
                <button
                  type="button"
                  onClick={() => router.replace('/practical')}
                  className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 text-sanad-orange-dark border border-orange-200 px-3 py-1 text-xs font-bold"
                >
                  <span>{isAr ? 'مُصفّى حسب المقرر' : 'Filtered by Course'}</span>
                  <X size={13} />
                </button>
              )}

              {domains.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setDomainFilter('ALL')}
                    className={cn(
                      'rounded-full px-3 py-1 text-xs font-semibold transition-all',
                      domainFilter === 'ALL'
                        ? 'bg-sanad-navy text-white'
                        : 'bg-sanad-bg text-sanad-navy hover:bg-sanad-blue-soft'
                    )}
                  >
                    {isAr ? 'كل المجالات' : 'All Domains'}
                  </button>
                  {domains.map((dom) => (
                    <button
                      key={dom}
                      type="button"
                      onClick={() => setDomainFilter(dom)}
                      className={cn(
                        'rounded-full px-3 py-1 text-xs font-semibold transition-all',
                        domainFilter === dom
                          ? 'bg-sanad-blue text-white'
                          : 'bg-sanad-bg text-sanad-navy hover:bg-sanad-blue-soft'
                      )}
                    >
                      {dom}
                    </button>
                  ))}
                </>
              )}
            </div>
          )}
        </Card>

        {/* Projects Grid */}
        {loading ? (
          <LoadingState label={isAr ? 'جارٍ تحميل المشروعات...' : 'Loading practical projects...'} />
        ) : error ? (
          <ErrorState description={error} onRetry={loadProjects} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title={isAr ? 'لا توجد مشروعات مطابقة حاليًا' : 'No Matching Projects'}
            description={
              isAr
                ? 'لم يتم نشر مشروعات تطابق خيارات التصفية الحالية أو مقرراتك المسجلة بعد.'
                : 'No published projects match your filters or current course enrollments.'
            }
            action={
              offeringFilter || search || typeTab !== 'ALL' || domainFilter !== 'ALL' ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch('')
                    setTypeTab('ALL')
                    setDomainFilter('ALL')
                    if (offeringFilter) router.replace('/practical')
                  }}
                >
                  {isAr ? 'إعادة ضبط التصفية' : 'Reset Filters'}
                </Button>
              ) : (
                <Link href="/dashboard">
                  <Button variant="primary">{isAr ? 'العودة للوحة التحكم' : 'Back to Dashboard'}</Button>
                </Link>
              )
            }
          />
        ) : (
          <div className="space-y-10">
          {(scope === 'GENERAL'
            ? [['', filtered] as [string, PracticalProjectItem[]]]
            : courseGroups
          ).map(([groupName, items]) => (
          <section key={groupName || 'general'} className="space-y-4">
            {scope !== 'GENERAL' && groupName && (
              <h2 className="font-kufi text-lg font-extrabold text-sanad-navy">{groupName}</h2>
            )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((project) => (
              <Card key={project.id} hover padding="lg" className="flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                    <Badge variant={project.type === 'TEAM' ? 'blue' : 'orange'}>
                      {project.type === 'TEAM'
                        ? isAr
                          ? 'مشروع جماعي (TEAM)'
                          : 'Team Project'
                        : isAr
                          ? 'مشروع فردي (SOLO)'
                          : 'Solo Project'}
                    </Badge>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {project.courseCode && (
                        <Badge variant="navy">
                          <span dir="ltr" className="font-mono tracking-wide">{project.courseCode}</span>
                        </Badge>
                      )}
                      <Badge variant="silver">{project.domain || 'Practical'}</Badge>
                    </div>
                  </div>

                  <h2 className="heading-card leading-[1.55] mb-2 break-words">
                    {project.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-text-body line-clamp-3 leading-relaxed">
                    {project.description}
                  </p>

                  <div className="mt-4 pt-3.5 border-t border-sanad-silver/60 space-y-1.5 text-xs text-text-muted">
                    {project.courseName && (
                      <div className="flex items-center gap-2 text-sanad-navy font-semibold">
                        <BookOpen size={14} className="text-sanad-blue shrink-0" />
                        <span className="truncate">
                          {project.courseName}
                          {project.courseCode ? ` (${project.courseCode})` : ''}
                        </span>
                      </div>
                    )}
                    {project.doctor && (
                      <div className="flex items-center gap-2">
                        <UserCheck size={14} className="text-sanad-blue shrink-0" />
                        <span className="truncate">{project.doctor}</span>
                      </div>
                    )}
                    {project.type === 'TEAM' && (
                      <div className="flex items-center gap-2">
                        <Users size={14} className="text-sanad-blue shrink-0" />
                        <span>
                          {isAr
                            ? `الفرق المسجلة: ${project.teamsCount} / ${project.maxTeams} (متاح ${project.availableTeamsCount})`
                            : `Teams: ${project.teamsCount}/${project.maxTeams} (${project.availableTeamsCount} open)`}
                        </span>
                      </div>
                    )}
                    {project.completionTime && (
                      <div className="flex items-center gap-2">
                        <Clock size={14} className="text-sanad-blue shrink-0" />
                        <span>{project.completionTime}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-sanad-silver/60">
                  <Link href={`/practical/${project.id}`} className="block">
                    <Button variant="primary" size="md" fullWidth>
                      <span>{isAr ? 'دخول مساحة المشروع' : 'Open Project Workspace'}</span>
                      <ArrowIcon size={16} />
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
          </section>
          ))}
          </div>
        )}
      </div>

      {/* AI Project Match Modal */}
      {matchOpen && (
        <Modal
          open={matchOpen}
          onClose={() => setMatchOpen(false)}
          title={isAr ? 'مشروعات مقترحة لمهاراتك ومقرراتك' : 'Suggested Projects for Your Skills and Subjects'}
        >
          {matchLoading ? (
            <LoadingState label={isAr ? 'جارٍ تحليل مهاراتك ومقرراتك...' : 'Analyzing your skills and subjects...'} />
          ) : matchError ? (
            <ErrorState description={matchError} onRetry={runAiMatch} />
          ) : !matchResult || matchResult.recommendations.length === 0 ? (
            <p className="text-sm text-text-body leading-relaxed">
              {matchResult?.overallAdvice ||
                (isAr ? 'لا توجد مشروعات مقترحة حالياً.' : 'No suggested projects right now.')}
            </p>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl bg-sanad-blue-soft/70 border border-sanad-silver px-3.5 py-2.5 text-xs text-sanad-navy flex flex-wrap items-center justify-between gap-2">
                <span>
                  {isAr
                    ? 'اقتراح استرشادي مبني على مهاراتك ومقرراتك المسجلة فعلياً، وليس تقييماً رسمياً.'
                    : 'Advisory suggestions grounded in your declared skills and enrolled courses only.'}
                </span>
                <Badge variant={matchResult.source === 'AI' ? 'blue' : 'silver'} size="sm">
                  {matchResult.source === 'AI'
                    ? isAr ? 'ترشيح ذكي' : 'AI Match'
                    : isAr ? 'تطابق البيانات' : 'Grounded Match'}
                </Badge>
              </div>
              {matchResult.overallAdvice && (
                <p className="text-sm text-text-body leading-relaxed bg-sanad-bg rounded-xl p-3">
                  {matchResult.overallAdvice}
                </p>
              )}
              {matchResult.recommendations.map((rec) => (
                <Card key={rec.projectId} variant="outlined" padding="sm">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <h4 className="font-kufi text-sm font-bold text-sanad-navy">{rec.projectTitle}</h4>
                    <Badge variant="emerald">{rec.matchScore}%</Badge>
                  </div>
                  {rec.skillsMatched.length > 0 && (
                    <p className="text-xs font-semibold text-sanad-blue mb-1">
                      {isAr ? `مهاراتك المطابقة: ${rec.skillsMatched.join(', ')}` : `Matched skills: ${rec.skillsMatched.join(', ')}`}
                    </p>
                  )}
                  {rec.reasons.map((r) => (
                    <p key={r} className="text-xs text-text-body leading-relaxed">{r}</p>
                  ))}
                  <div className="mt-2">
                    <Link href={`/practical/${rec.projectId}`}>
                      <Button variant="secondary" size="sm">
                        {isAr ? 'عرض المشروع' : 'View project'}
                      </Button>
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </Modal>
      )}
    </div>
  )
}

export default function PracticalPage() {
  return (
    <AppLayout>
      <Suspense
        fallback={
          <div className="min-h-screen bg-sanad-bg flex items-center justify-center">
            <LoadingState />
          </div>
        }
      >
        <PracticalProjectsContent />
      </Suspense>
    </AppLayout>
  )
}
