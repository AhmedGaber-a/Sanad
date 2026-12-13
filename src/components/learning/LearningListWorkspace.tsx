// src/components/learning/LearningListWorkspace.tsx
'use client'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  BookMarked,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  FileText,
  Filter,
  FolderOpen,
  GraduationCap,
  Link2,
  PlayCircle,
  Search,
  Sparkles,
  AlertCircle,
  Briefcase,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Tabs } from '@/components/ui/Tabs'
import { EmptyState, ErrorState } from '@/components/ui/StateDisplay'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/lib/utils/cn'

export interface LearningCategoryMeta {
  key: string
  labelAr: string
  labelEn: string
}

export interface LearningListItem {
  id: string
  title: string
  titleEn: string | null
  description: string
  category: string
  learningObjective: string | null
  level: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | string
  durationLabel: string | null
  resourceType: 'LINK' | 'PDF' | 'DOCUMENT' | 'VIDEO' | 'TUTORIAL' | string
  resourceUrl: string
  isExternal: boolean
  courseCode: string | null
  academicOfferingId: string | null
  projectId: string | null
  ownerType: string
  publishedAt: string | null
  saved: boolean
  completed: boolean
  completedAt: string | null
}

export function LearningListWorkspace() {
  const { user, isAuthenticated } = useAuth()
  const { lang } = useLanguage()
  const { toast } = useToast()
  const isAr = lang === 'ar'
  const isStudent = isAuthenticated && user?.userRole === 'STUDENT'

  const [tab, setTab] = useState<'browse' | 'my'>('browse')
  const [items, setItems] = useState<LearningListItem[]>([])
  const [categories, setCategories] = useState<LearningCategoryMeta[]>([])
  const [savedCount, setSavedCount] = useState(0)
  const [completedCount, setCompletedCount] = useState(0)
  const [schemaPending, setSchemaPending] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [mutatingId, setMutatingId] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [scopeFilter, setScopeFilter] = useState<'ALL' | 'COLLEGE' | 'GENERAL'>('ALL')
  const [resourceType, setResourceType] = useState('ALL')
  const [courseFilter, setCourseFilter] = useState('')

  const loadList = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (resourceType !== 'ALL') params.set('resourceType', resourceType)
      if (courseFilter.trim()) params.set('courseCode', courseFilter.trim())
      if (search.trim()) params.set('search', search.trim())

      const res = await fetch(`/api/learning-list?${params.toString()}`, {
        credentials: 'include',
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || (isAr ? 'تعذر تحميل قائمة التعلم' : 'Failed to load Learning List'))
      }
      setItems(Array.isArray(data.items) ? data.items : [])
      setCategories(Array.isArray(data.categories) ? data.categories : [])
      setSavedCount(Number(data.savedCount || 0))
      setCompletedCount(Number(data.completedCount || 0))
      setSchemaPending(Boolean(data.schemaPending))
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : (isAr ? 'حدث خطأ غير متوقع' : 'Unexpected error'))
    } finally {
      setLoading(false)
    }
  }, [resourceType, courseFilter, search, isAr])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadList()
    }, 180)
    return () => clearTimeout(timer)
  }, [loadList])

  const categoryLabel = useCallback(
    (key: string) => {
      const found = categories.find((c) => c.key === key)
      if (!found) return key
      return isAr ? found.labelAr : found.labelEn
    },
    [categories, isAr]
  )

  const toggleSave = async (item: LearningListItem) => {
    if (!isStudent || mutatingId) return
    setMutatingId(item.id)
    try {
      if (item.saved) {
        const res = await fetch(`/api/learning-list/my?resourceId=${encodeURIComponent(item.id)}`, {
          method: 'DELETE',
          credentials: 'include',
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data.error || (isAr ? 'تعذر الحذف من قائمتك' : 'Remove failed'))
        setItems((prev) =>
          prev.map((x) => (x.id === item.id ? { ...x, saved: false, completed: false, completedAt: null } : x))
        )
        setSavedCount((c) => Math.max(0, c - 1))
        if (item.completed) setCompletedCount((c) => Math.max(0, c - 1))
        toast(isAr ? 'تمت الإزالة من قائمتك الشخصية' : 'Removed from your Learning List', 'info')
      } else {
        const res = await fetch('/api/learning-list/my', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ resourceId: item.id }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data.error || (isAr ? 'تعذر الحفظ' : 'Save failed'))
        setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, saved: true } : x)))
        setSavedCount((c) => c + 1)
        toast(isAr ? 'تمت الإضافة إلى قائمتك الشخصية' : 'Saved to your Learning List', 'success')
      }
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : (isAr ? 'تعذر تحديث القائمة' : 'Update failed'), 'error')
    } finally {
      setMutatingId(null)
    }
  }

  const toggleCompleted = async (item: LearningListItem) => {
    if (!isStudent || mutatingId) return
    setMutatingId(item.id)
    const nextCompleted = !item.completed
    try {
      const res = await fetch('/api/learning-list/my', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ resourceId: item.id, completed: nextCompleted }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || (isAr ? 'تعذر تحديث حالة الإنجاز' : 'Update failed'))
      setItems((prev) =>
        prev.map((x) =>
          x.id === item.id
            ? {
                ...x,
                saved: true,
                completed: nextCompleted,
                completedAt: nextCompleted ? new Date().toISOString() : null,
              }
            : x
        )
      )
      if (!item.saved) setSavedCount((c) => c + 1)
      setCompletedCount((c) => Math.max(0, c + (nextCompleted ? 1 : -1)))
      toast(
        nextCompleted
          ? isAr
            ? 'أحسنت! تم تعليم المورد كمكتمل'
            : 'Marked resource as completed'
          : isAr
            ? 'تمت إعادة المورد لقيد التعلّم'
            : 'Marked as in progress',
        'success'
      )
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : (isAr ? 'تعذر التحديث' : 'Update failed'), 'error')
    } finally {
      setMutatingId(null)
    }
  }

  const visibleItems = useMemo(() => {
    let list = tab === 'my' ? items.filter((item) => item.saved) : items
    if (scopeFilter === 'COLLEGE') {
      list = list.filter((item) => Boolean(item.courseCode || item.academicOfferingId))
    } else if (scopeFilter === 'GENERAL') {
      list = list.filter((item) => !item.courseCode && !item.academicOfferingId)
    }
    return list
  }, [items, tab, scopeFilter])

  const nextToStudy = useMemo(
    () => items.filter((item) => item.saved && !item.completed).slice(0, 3),
    [items]
  )

  const courseCodesAvailable = useMemo(() => {
    const codes = new Set<string>()
    for (const item of items) {
      if (item.courseCode) codes.add(item.courseCode)
    }
    return Array.from(codes).sort()
  }, [items])

  const levelMeta = (level: string) => {
    if (level === 'ADVANCED') return { label: isAr ? 'متقدم' : 'Advanced', variant: 'orange' as const }
    if (level === 'INTERMEDIATE') return { label: isAr ? 'متوسط' : 'Intermediate', variant: 'blue' as const }
    return { label: isAr ? 'مبتدئ' : 'Beginner', variant: 'green' as const }
  }

  const resourceTypeMeta = (rt: string) => {
    switch (rt) {
      case 'PDF':
        return { label: 'PDF', icon: FileText }
      case 'DOCUMENT':
        return { label: isAr ? 'مستند' : 'Document', icon: FileText }
      case 'VIDEO':
        return { label: isAr ? 'فيديو تعليمي' : 'Video', icon: PlayCircle }
      case 'TUTORIAL':
        return { label: isAr ? 'شرح تطبيقي' : 'Tutorial', icon: BookOpen }
      default:
        return { label: isAr ? 'رابط تعليمي' : 'External Link', icon: Link2 }
    }
  }

  return (
    <AppLayout>
      <div className="bg-sanad-bg min-h-[82vh] py-8 sm:py-10">
        <div className="section-container space-y-6">
          <PageHeader
            tone="blue"
            badge={
              <Badge variant="orange">
                <BookMarked size={13} />
                <span>{isAr ? 'قائمة التعلم والتطوير العملي' : 'Applied Learning Library'}</span>
              </Badge>
            }
            title={isAr ? 'قائمة التعلم — Learning List' : 'Learning List'}
            subtitle={
              isAr
                ? 'مصادر مهارية ومواد علمية مراجعة ومرتبطة بالمقررات والحالات العملية لتحديد ما تحتاجه وبناء جاهزيتك للتطبيق.'
                : 'Reviewed learning resources aligned with your courses and practical cases so you know what to study before building.'
            }
            actions={
              isStudent ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="rounded-xl bg-white border border-sanad-silver px-3.5 py-2 text-center shadow-sanad">
                    <div className="text-base font-bold text-sanad-navy tabular-nums">{savedCount}</div>
                    <div className="text-[11px] text-text-muted">{isAr ? 'في قائمتي' : 'Saved'}</div>
                  </div>
                  <div className="rounded-xl bg-white border border-sanad-silver px-3.5 py-2 text-center shadow-sanad">
                    <div className="text-base font-bold text-sanad-success tabular-nums">{completedCount}</div>
                    <div className="text-[11px] text-text-muted">{isAr ? 'مكتمل' : 'Completed'}</div>
                  </div>
                </div>
              ) : !isAuthenticated ? (
                <Link href="/auth/login">
                  <Button variant="primary" size="md">
                    <span>{isAr ? 'سجّل الدخول لحفظ قائمتك' : 'Sign In to Save List'}</span>
                  </Button>
                </Link>
              ) : null
            }
          />

          {schemaPending && (
            <div className="rounded-2xl border border-[#E5C98E] bg-[#FDF8EC] p-4 flex items-start gap-3 text-sm text-[#7A5616]">
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <div className="space-y-1 min-w-0">
                <p className="font-bold">
                  {isAr
                    ? 'جداول قائمة التعلم بانتظار اعتماد الترحيل في قاعدة البيانات'
                    : 'Learning List database migration pending approval'}
                </p>
                <p className="text-xs leading-relaxed">
                  {isAr
                    ? 'تم تجهيز واجهة المنصة وواجهة الـ ERP بنجاح، وبمجرد تشغيل ترحيل قاعدة البيانات المعتمد ستظهر المصادر المنشورة هنا تلقائياً دون أي بيانات وهمية.'
                    : 'The UI and ERP workflow are ready; published resources will appear automatically once the additive migration is approved and deployed.'}
                </p>
              </div>
            </div>
          )}

          {/* Student Personal Focus Card: What should I study next? */}
          {isStudent && nextToStudy.length > 0 && (
            <Card variant="softBeige" padding="md" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sanad-navy font-bold text-sm">
                  <Sparkles size={16} className="text-sanad-orange shrink-0" />
                  <span>{isAr ? 'ماذا أدرس تالياً؟ — من قائمتك المحفوظة' : 'What Should I Study Next?'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('my')}
                  className="text-xs font-semibold text-sanad-navy hover:text-sanad-orange-dark transition-colors"
                >
                  {isAr ? 'عرض كل قائمتي' : 'View Full Personal List'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {nextToStudy.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-white border border-sanad-silver p-3.5 flex flex-col justify-between gap-2 min-w-0"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="blue" size="sm">
                          {categoryLabel(item.category)}
                        </Badge>
                        {item.courseCode && (
                          <Badge variant="navy" size="sm">
                            {item.courseCode}
                          </Badge>
                        )}
                      </div>
                      <h4 className="font-bold text-xs sm:text-sm text-sanad-navy break-words">
                        {isAr ? item.title : item.titleEn || item.title}
                      </h4>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-sanad-silver/60">
                      <a
                        href={item.resourceUrl}
                        target={item.isExternal ? '_blank' : undefined}
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-sanad-navy hover:underline inline-flex items-center gap-1"
                      >
                        <span>{isAr ? 'فتح المورد' : 'Open'}</span>
                        <ExternalLink size={12} />
                      </a>
                      <button
                        type="button"
                        onClick={() => toggleCompleted(item)}
                        disabled={mutatingId === item.id}
                        className="text-xs font-semibold text-sanad-success hover:underline inline-flex items-center gap-1"
                      >
                        <CheckCircle2 size={13} />
                        <span>{isAr ? 'إتمام' : 'Complete'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Controls: Tabs + Search + Category/Type/Course Filters */}
          <Card variant="elevated" padding="md" className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              {isStudent ? (
                <Tabs
                  value={tab}
                  onChange={setTab}
                  options={[
                    {
                      key: 'browse',
                      label: isAr ? 'استكشاف المكتبة' : 'Browse Library',
                      icon: <BookOpen size={15} />,
                      badge: items.length,
                    },
                    {
                      key: 'my',
                      label: isAr ? 'قائمتي الشخصية' : 'My Learning List',
                      icon: <BookmarkCheck size={15} />,
                      badge: savedCount,
                    },
                  ]}
                />
              ) : (
                <div className="flex items-center gap-2 text-sm font-bold text-sanad-navy">
                  <BookOpen size={17} className="text-sanad-orange" />
                  <span>{isAr ? 'المكتبة التعليمية المنشورة' : 'Published Resource Library'}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full md:w-auto md:min-w-[440px]">
                <div className="relative sm:col-span-2">
                  <Search
                    size={16}
                    className="absolute top-1/2 -translate-y-1/2 start-3 text-text-muted pointer-events-none"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={isAr ? 'ابحث بالعنوان أو رقم المقرر (مثال BIS414)...' : 'Search title or course code...'}
                    className="w-full ps-9 pe-3 py-2 text-sm rounded-xl border border-sanad-silver bg-sanad-bg focus:bg-white focus:border-sanad-navy focus:outline-none"
                  />
                </div>
                <select
                  value={resourceType}
                  onChange={(e) => setResourceType(e.target.value)}
                  aria-label={isAr ? 'نوع المورد' : 'Resource Type'}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-sanad-silver bg-sanad-bg focus:bg-white focus:border-sanad-navy focus:outline-none"
                >
                  <option value="ALL">{isAr ? 'كل الصيغ' : 'All Formats'}</option>
                  <option value="LINK">{isAr ? 'رابط خارجي' : 'Link'}</option>
                  <option value="PDF">PDF</option>
                  <option value="DOCUMENT">{isAr ? 'مستند' : 'Document'}</option>
                  <option value="VIDEO">{isAr ? 'فيديو' : 'Video'}</option>
                  <option value="TUTORIAL">{isAr ? 'شرح تطبيقي' : 'Tutorial'}</option>
                </select>
              </div>
            </div>

            {/* Scope filter: College Courses vs General Skills */}
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-sanad-silver/70">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-muted me-1">
                <Filter size={13} />
                <span>{isAr ? 'التصنيف:' : 'Track:'}</span>
              </span>
              {[
                { key: 'ALL' as const, label: isAr ? 'الكل' : 'All' },
                { key: 'COLLEGE' as const, label: isAr ? 'الكلية (مقرراتي الحالية والسابقة)' : 'College Courses' },
                { key: 'GENERAL' as const, label: isAr ? 'مهارات عامة (برمجة، مهارات ناعمة...)' : 'General Skills' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setScopeFilter(opt.key)}
                  className={cn(
                    'px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors',
                    scopeFilter === opt.key
                      ? 'bg-sanad-navy text-white'
                      : 'bg-sanad-bg text-text-body border border-sanad-silver hover:bg-sanad-blue-soft'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {courseCodesAvailable.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-muted">
                  <GraduationCap size={13} />
                  <span>{isAr ? 'رقم معرف المادة:' : 'Course ID:'}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setCourseFilter('')}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors',
                    !courseFilter
                      ? 'bg-sanad-blue-soft border-sanad-navy text-sanad-navy'
                      : 'bg-white border-sanad-silver text-text-body'
                  )}
                >
                  {isAr ? 'كل المقررات' : 'All Courses'}
                </button>
                {courseCodesAvailable.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setCourseFilter(courseFilter === code ? '' : code)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-xs font-mono font-bold border transition-colors',
                      courseFilter === code
                        ? 'bg-sanad-orange-soft border-sanad-orange text-[#9B4C1D]'
                        : 'bg-white border-sanad-silver text-sanad-navy hover:bg-sanad-bg'
                    )}
                  >
                    {code}
                  </button>
                ))}
              </div>
            )}
          </Card>

          {/* Content Grid */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((idx) => (
                <div key={idx} className="h-60 rounded-2xl bg-white border border-sanad-silver animate-pulse" />
              ))}
            </div>
          ) : error ? (
            <ErrorState description={error} onRetry={loadList} />
          ) : visibleItems.length === 0 ? (
            <EmptyState
              icon={FolderOpen}
              title={
                tab === 'my'
                  ? isAr
                    ? 'قائمتك الشخصية فارغة حالياً'
                    : 'Your Personal List Is Empty'
                  : isAr
                    ? 'لا توجد مصادر مطابقة للبحث الحالي'
                    : 'No Matching Resources Yet'
              }
              description={
                tab === 'my'
                  ? isAr
                    ? 'احفظ أي مصدر تعليمي من المكتبة لمتابعته لاحقاً وتحديد ما أكملته.'
                    : 'Save any published learning resource from the library to track what to study next.'
                  : isAr
                    ? 'تظهر هنا المصادر والمواد المعتمدة فور مراجعتها ونشرها من الشركة أو أعضاء هيئة التدريس.'
                    : 'Approved guides and skill resources appear here once reviewed and published.'
              }
              action={
                tab === 'my' ? (
                  <Button variant="primary" onClick={() => setTab('browse')}>
                    <BookOpen size={16} />
                    <span>{isAr ? 'استكشف المكتبة' : 'Browse Library'}</span>
                  </Button>
                ) : (
                  <Link href="/practical">
                    <Button variant="primary">
                      <Briefcase size={16} />
                      <span>{isAr ? 'استكشف المشاريع العملية' : 'Explore Practical Projects'}</span>
                    </Button>
                  </Link>
                )
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {visibleItems.map((item) => {
                const lvl = levelMeta(item.level)
                const rt = resourceTypeMeta(item.resourceType)
                const TypeIcon = rt.icon
                return (
                  <Card
                    key={item.id}
                    variant="elevated"
                    padding="md"
                    className="flex flex-col justify-between gap-4 hover:border-sanad-blue/45 transition-all"
                  >
                    <div className="space-y-3 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="blue" size="sm">
                          {categoryLabel(item.category)}
                        </Badge>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={lvl.variant} size="sm">
                            {lvl.label}
                          </Badge>
                          <Badge variant={item.isExternal ? 'slate' : 'green'} size="sm">
                            {item.isExternal
                              ? isAr
                                ? 'مصدر خارجي'
                                : 'External'
                              : isAr
                                ? 'مستضاف في سند'
                                : 'Hosted on Sanad'}
                          </Badge>
                        </div>
                      </div>

                      <div className="space-y-1.5 min-w-0">
                        <h3 className="heading-card break-words">
                          {isAr ? item.title : item.titleEn || item.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-text-body leading-relaxed line-clamp-3 break-words">
                          {item.description}
                        </p>
                      </div>

                      {item.learningObjective && (
                        <div className="rounded-xl bg-sanad-bg border border-sanad-silver/80 p-3 text-xs text-sanad-navy leading-relaxed break-words">
                          <span className="font-bold block mb-0.5 text-sanad-blue">
                            {isAr ? 'هدف التعلّم:' : 'Learning Objective:'}
                          </span>
                          <span>{item.learningObjective}</span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sanad-bg border border-sanad-silver">
                          <TypeIcon size={13} className="text-sanad-navy shrink-0" />
                          <span>{rt.label}</span>
                        </span>
                        {item.durationLabel && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sanad-bg border border-sanad-silver">
                            <Clock size={13} className="text-sanad-navy shrink-0" />
                            <span>{item.durationLabel}</span>
                          </span>
                        )}
                        {item.courseCode && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sanad-orange-soft text-[#9B4C1D] font-mono font-bold">
                            <GraduationCap size={13} className="shrink-0" />
                            <span>{item.courseCode}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-sanad-silver space-y-2.5">
                      {item.projectId && (
                        <Link
                          href={`/practical/${item.projectId}`}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-sanad-blue hover:underline"
                        >
                          <Briefcase size={13} />
                          <span>{isAr ? 'الانتقال إلى المشروع العملي المرتبط' : 'Open Linked Practical Project'}</span>
                        </Link>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {item.resourceType === 'VIDEO' ||
                        /youtube\.com|youtu\.be|\.(mp4|webm|mov)(\?|$)/i.test(item.resourceUrl) ? (
                          <Link
                            href={`/learning-list/${item.id}`}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sanad-navy text-white text-xs font-semibold hover:bg-sanad-blue transition-colors"
                          >
                            <PlayCircle size={14} />
                            <span>{isAr ? 'مشاهدة الدروس والامتحان' : 'Watch & Exam'}</span>
                          </Link>
                        ) : (
                          <a
                            href={item.resourceUrl}
                            target={item.isExternal ? '_blank' : undefined}
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sanad-navy text-white text-xs font-semibold hover:bg-sanad-blue transition-colors"
                          >
                            <span>{isAr ? 'فتح المورد' : 'Open Resource'}</span>
                            <ExternalLink size={13} />
                          </a>
                        )}

                        {isStudent && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleSave(item)}
                              disabled={mutatingId === item.id}
                              aria-label={item.saved ? 'إزالة من القائمة' : 'حفظ في قائمتي'}
                              className={cn(
                                'inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border text-xs font-semibold transition-colors',
                                item.saved
                                  ? 'bg-sanad-blue-soft border-sanad-navy/30 text-sanad-navy'
                                  : 'bg-white border-sanad-silver text-text-body hover:bg-sanad-bg'
                              )}
                            >
                              {item.saved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                              <span>{item.saved ? (isAr ? 'محفوظ' : 'Saved') : (isAr ? 'حفظ' : 'Save')}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => toggleCompleted(item)}
                              disabled={mutatingId === item.id}
                              aria-label={item.completed ? 'مكتمل' : 'تحديد كمكتمل'}
                              className={cn(
                                'inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border text-xs font-semibold transition-colors',
                                item.completed
                                  ? 'bg-[#EDF5F1] border-sanad-success/40 text-[#3F6C57]'
                                  : 'bg-white border-sanad-silver text-text-body hover:bg-sanad-bg'
                              )}
                            >
                              {item.completed ? <CheckCircle2 size={14} /> : <Circle size={14} />}
                              <span>{item.completed ? (isAr ? 'مكتمل' : 'Done') : (isAr ? 'إكمال' : 'Complete')}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
