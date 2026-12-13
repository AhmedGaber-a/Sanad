'use client'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  BookOpen,
  Bell,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  FolderKanban,
  BookMarked,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/Avatar'
import { LoadingState, EmptyState } from '@/components/ui/StateDisplay'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

interface EnrolledCourse {
  id: string
  offeringId: string
  courseName: string
  courseCode?: string | null
  department: string
  instructorName?: string | null
  academicYear: number
  term: number
  groupName: string
  projectsCount: number
}

interface PracticalProject {
  id: string
  slug?: string
  title: string
  description: string
  type: 'TEAM' | 'SOLO' | string
  domain?: string
  courseName?: string | null
  courseCode?: string | null
  doctor?: string | null
}

interface LearningSummaryItem {
  id: string
  title: string
  titleEn?: string | null
  category: string
  courseCode?: string | null
  saved?: boolean
  completed?: boolean
}

interface SwapSuggestion {
  peer: { id: string; name: string; fullName?: string | null }
  giveSkill: string
  takeSkill: string
}

interface NotificationItem {
  id: string
  title?: string
  text: string
  textAr?: string
  unread?: boolean
  timeAgoAr?: string
  timeAgo?: string
}

interface CommunityPost {
  id: string
  author: string
  text: string
  textAr?: string
  category?: string
  timeAgoAr?: string
  timeAgo?: string
}

export default function StudentDashboardPage() {
  const { user, isLoading: authLoading } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight

  const [loading, setLoading] = useState(true)
  const [enrolledCourses, setEnrolledCourses] = useState<EnrolledCourse[]>([])
  const [skills, setSkills] = useState<string[]>([])
  const [myTeams, setMyTeams] = useState<Array<{ id: string; name: string; projectId?: string; projectTitle?: string }>>([])
  const [projects, setProjects] = useState<PracticalProject[]>([])
  const [swaps, setSwaps] = useState<SwapSuggestion[]>([])
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [posts, setPosts] = useState<CommunityPost[]>([])
  const [learningItems, setLearningItems] = useState<LearningSummaryItem[]>([])
  const [learningSavedCount, setLearningSavedCount] = useState(0)
  const [learningCompletedCount, setLearningCompletedCount] = useState(0)
  const [points, setPoints] = useState<number>(0)

  useEffect(() => {
    if (authLoading || !user) return
    let cancelled = false

    const loadAll = async () => {
      setLoading(true)
      const [profRes, projRes, swapRes, notifRes, commRes, learnRes] = await Promise.all([
        fetch('/api/profile', { credentials: 'include', cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/projects', { credentials: 'include', cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/learning/swaps', { credentials: 'include', cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/notifications', { credentials: 'include', cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/community?limit=3', { credentials: 'include', cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/learning-list?limit=3', { credentials: 'include', cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ])

      if (cancelled) return

      if (profRes) {
        setEnrolledCourses(Array.isArray(profRes.enrolledCourses) ? profRes.enrolledCourses : [])
        setSkills(Array.isArray(profRes.skills) ? profRes.skills : [])
        setMyTeams(Array.isArray(profRes.teams) ? profRes.teams : [])
        setPoints(Number(profRes.points) || user.points || 0)
      }
      if (projRes && Array.isArray(projRes.projects)) {
        setProjects(projRes.projects.slice(0, 4))
      }
      if (swapRes && Array.isArray(swapRes.suggestions)) {
        setSwaps(swapRes.suggestions.slice(0, 3))
      }
      if (notifRes && Array.isArray(notifRes.notifications)) {
        setNotifications(notifRes.notifications.slice(0, 4))
      }
      if (Array.isArray(commRes)) {
        setPosts(commRes.slice(0, 3))
      } else if (commRes && Array.isArray(commRes.posts)) {
        setPosts(commRes.posts.slice(0, 3))
      }
      if (learnRes && Array.isArray(learnRes.items)) {
        setLearningItems(learnRes.items.slice(0, 3))
        setLearningSavedCount(Number(learnRes.savedCount) || 0)
        setLearningCompletedCount(Number(learnRes.completedCount) || 0)
      }
      setLoading(false)
    }

    loadAll()
    return () => {
      cancelled = true
    }
  }, [authLoading, user])

  const displayName = user?.fullName || user?.name || (isAr ? 'الطالب' : 'Student')

  return (
    <AppLayout>
      <div className="bg-sanad-bg min-h-screen py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Calm Student Workspace Header Card */}
          <Card variant="outlined" padding="lg">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="flex items-start sm:items-center gap-4 min-w-0">
                <Avatar
                  src={user?.avatar || undefined}
                  name={displayName}
                  avatarType={user?.avatarType || undefined}
                  size="lg"
                />
                <div className="min-w-0">
                  <Badge variant="orange" className="mb-2">
                    <Sparkles size={13} />
                    <span>{isAr ? 'لوحة الطالب التطبيقية' : 'Student Workspace'}</span>
                  </Badge>
                  <h1 className="heading-page break-words">
                    {isAr ? `أهلًا بك، ${displayName}` : `Welcome back, ${displayName}`}
                  </h1>
                  <p className="text-xs sm:text-sm text-text-body mt-1">
                    {user?.college || (isAr ? 'طالب جامعي' : 'University Student')}
                    {user?.academicYear
                      ? ` • ${isAr ? `الفرقة ${user.academicYear}` : `Year ${user.academicYear}`}`
                      : ''}
                  </p>
                </div>
              </div>

              {/* Practical Summary Counters (Strictly non-SIS: NO GPA or graduation tracking) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: isAr ? 'المقررات المسجلة' : 'Courses', value: enrolledCourses.length },
                  { label: isAr ? 'العملي المتاح' : 'Practical', value: projects.length },
                  { label: isAr ? 'فرق العمل' : 'My Teams', value: myTeams.length },
                  { label: isAr ? 'نقاط المهارات' : 'Skill Points', value: points },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl bg-sanad-bg border border-sanad-silver px-4 py-3 text-center"
                  >
                    <p className="font-kufi text-xl sm:text-2xl font-extrabold text-sanad-navy tabular-nums">
                      {stat.value}
                    </p>
                    <p className="text-[11px] text-text-muted mt-0.5">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {loading ? (
            <LoadingState label={isAr ? 'جارٍ تجهيز مساحتك...' : 'Loading your workspace...'} />
          ) : (
            <>
              {/* Enrolled Courses + Recent Relevant Projects */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Enrolled Courses Column */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-kufi text-lg font-bold text-sanad-navy">
                      {isAr ? 'مقرراتك المسجلة' : 'Your Enrolled Courses'}
                    </h2>
                  </div>

                  {enrolledCourses.length === 0 ? (
                    <EmptyState
                      icon={BookOpen}
                      title={isAr ? 'لا توجد مقررات مسجلة بعد' : 'No Enrolled Courses Yet'}
                      description={
                        isAr
                          ? 'تظهر مقرراتك المسجلة ومشروعاتها هنا فور تفعيل التسجيل الأكاديمي.'
                          : 'Your enrolled courses will appear here once synced.'
                      }
                    />
                  ) : (
                    <div className="space-y-3">
                      {enrolledCourses.map((course) => (
                        <Card key={course.id} hover padding="sm">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-1">
                                <Badge variant="blue">
                                  {isAr ? `الفرقة ${course.academicYear}` : `Year ${course.academicYear}`}
                                </Badge>
                                {course.courseCode && (
                                  <span className="text-[11px] font-mono text-text-muted">
                                    {course.courseCode}
                                  </span>
                                )}
                              </div>
                              <h3 className="font-kufi text-sm font-bold text-sanad-navy truncate">
                                {course.courseName}
                              </h3>
                              <p className="text-xs text-text-muted mt-0.5 truncate">
                                {course.instructorName || course.department}
                              </p>
                            </div>
                            <Link href={`/practical?offering=${encodeURIComponent(course.offeringId)}`}>
                              <Button variant="secondary" size="sm">
                                {isAr
                                  ? `${course.projectsCount} مشروعات`
                                  : `${course.projectsCount} projects`}
                              </Button>
                            </Link>
                          </div>
                        </Card>
                      ))}
                    </div>
                  )}

                </div>

                {/* Practical Projects Column */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-kufi text-lg font-bold text-sanad-navy">
                      {isAr ? 'العملي المتاح' : 'Relevant Practical Work'}
                    </h2>
                    <Link
                      href="/practical"
                      className="text-xs font-bold text-sanad-blue hover:text-sanad-navy inline-flex items-center gap-1"
                    >
                      <span>{isAr ? 'استكشف العملي' : 'Browse practical work'}</span>
                      <ArrowIcon size={14} />
                    </Link>
                  </div>

                  {projects.length === 0 ? (
                    <EmptyState
                      icon={FolderKanban}
                      title={isAr ? 'لا توجد مشروعات منشورة حاليًا' : 'No Published Projects Yet'}
                      description={
                        isAr
                          ? 'عندما ينشر عضو هيئة التدريس مشروعات لمقرراتك، ستظهر هنا مباشرة.'
                          : 'Published projects linked to your courses will appear here.'
                      }
                    />
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {projects.map((p) => (
                        <Link key={p.id} href={`/practical/${p.id}`}>
                          <Card hover padding="md" className="h-full flex flex-col justify-between">
                            <div>
                              <div className="flex items-center justify-between gap-2 mb-2.5">
                                <Badge variant={p.type === 'TEAM' ? 'blue' : 'orange'}>
                                  {p.type === 'TEAM'
                                    ? isAr
                                      ? 'مشروع جماعي'
                                      : 'Team Project'
                                    : isAr
                                      ? 'مشروع فردي'
                                      : 'Solo Project'}
                                </Badge>
                                {p.domain && (
                                  <span className="text-[11px] font-semibold text-text-muted truncate">
                                    {p.domain}
                                  </span>
                                )}
                              </div>
                              <h3 className="font-kufi text-sm sm:text-base font-bold text-sanad-navy leading-[1.55] line-clamp-2 mb-1.5">
                                {p.title}
                              </h3>
                              <p className="text-xs text-text-body line-clamp-2 leading-relaxed">
                                {p.description}
                              </p>
                            </div>
                            <div className="mt-4 pt-3 border-t border-sanad-silver/60 flex items-center justify-between gap-2 text-[11px] text-text-muted">
                              <span className="truncate">
                                {p.courseCode ? `[${p.courseCode}] ` : ''}
                                {p.courseName || p.doctor || 'Sanad'}
                              </span>
                              <span className="font-bold text-sanad-blue inline-flex items-center gap-1 shrink-0">
                                {isAr ? 'دخول' : 'Open'}
                                <ArrowIcon size={12} />
                              </span>
                            </div>
                          </Card>
                        </Link>
                      ))}
                    </div>
                  )}

                {/* Recent Activity & Community Preview */}
                <Card padding="md" className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-kufi text-base font-bold text-sanad-navy">
                        {isAr ? 'آخر النشاط والمجتمع' : 'Recent Activity'}
                      </h3>
                      <Link
                        href="/notification"
                        className="text-xs font-semibold text-sanad-blue hover:underline"
                      >
                        {isAr ? 'الإشعارات' : 'Notifications'}
                      </Link>
                    </div>

                    {notifications.length > 0 ? (
                      <div className="space-y-2 mb-4">
                        {notifications.slice(0, 3).map((n) => (
                          <div
                            key={n.id}
                            className="rounded-xl bg-sanad-bg border border-sanad-silver/70 p-2.5 flex items-start gap-2.5"
                          >
                            <Bell size={14} className="text-sanad-blue shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <p className="text-xs text-sanad-navy line-clamp-2">
                                {isAr ? n.textAr || n.text : n.text}
                              </p>
                              {(n.timeAgoAr || n.timeAgo) && (
                                <p className="text-[10px] text-text-muted mt-0.5">
                                  {isAr ? n.timeAgoAr || n.timeAgo : n.timeAgo}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : posts.length > 0 ? (
                      <div className="space-y-2 mb-4">
                        {posts.slice(0, 2).map((p) => (
                          <div
                            key={p.id}
                            className="rounded-xl bg-sanad-bg border border-sanad-silver/70 p-2.5"
                          >
                            <p className="text-xs font-bold text-sanad-navy">{p.author}</p>
                            <p className="text-xs text-text-body line-clamp-2 mt-0.5">
                              {isAr ? p.textAr || p.text : p.text}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-text-muted rounded-xl bg-sanad-bg p-4">
                        {isAr ? 'لا توجد إشعارات أو مشاركات جديدة حاليًا.' : 'No recent updates yet.'}
                      </p>
                    )}
                  </div>

                  <Link href="/community" className="block">
                    <Button variant="ghost" size="sm" fullWidth>
                      {isAr ? 'الانتقال إلى المجتمع الطلابي' : 'Go to Student Community'}
                    </Button>
                  </Link>
                </Card>
                </div>
              </div>

              {/* Lower Row: Active Teams + Skill Exchange + Learning List */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Active Teams & Skills */}
                <Card padding="md" className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-kufi text-base font-bold text-sanad-navy">
                        {isAr ? 'مشاريعك ومهاراتك' : 'Your Teams & Skills'}
                      </h3>
                      <Link
                        href="/profile"
                        className="text-xs font-semibold text-sanad-blue hover:underline"
                      >
                        {isAr ? 'الملف الشخصي' : 'Profile'}
                      </Link>
                    </div>

                    {myTeams.length === 0 ? (
                      <p className="text-xs text-text-muted rounded-xl bg-sanad-bg p-3.5 mb-4">
                        {isAr
                          ? 'لم تنضم إلى فريق عمل بعد — استكشف المشروعات للانضمام أو تكوين فريق.'
                          : 'Not part of a project team yet.'}
                      </p>
                    ) : (
                      <div className="space-y-2 mb-4">
                        {myTeams.slice(0, 3).map((t) => (
                          <div
                            key={t.id}
                            className="rounded-xl bg-sanad-bg border border-sanad-silver/70 px-3.5 py-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-sanad-navy truncate">{t.name}</p>
                              {t.projectTitle && (
                                <p className="text-[11px] text-text-muted truncate">
                                  {t.projectTitle}
                                </p>
                              )}
                            </div>
                            <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                          </div>
                        ))}
                      </div>
                    )}

                    {skills.length > 0 && (
                      <div>
                        <p className="text-xs font-bold text-text-muted mb-2">
                          {isAr ? 'مهاراتك المسجلة:' : 'Your Skills:'}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {skills.slice(0, 6).map((s) => (
                            <Badge key={s} variant="silver">
                              {s}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </Card>

                {/* Skill Exchange Suggestions */}
                <Card padding="md" className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-kufi text-base font-bold text-sanad-navy">
                        {isAr ? 'فرص تبادل المهارات' : 'Skill Exchange Matches'}
                      </h3>
                      <Link
                        href="/learning"
                        className="text-xs font-semibold text-sanad-blue hover:underline"
                      >
                        {isAr ? 'المزيد' : 'Explore'}
                      </Link>
                    </div>

                    {swaps.length === 0 ? (
                      <p className="text-xs text-text-muted rounded-xl bg-sanad-bg p-4">
                        {isAr
                          ? 'أضف المهارات التي تتقنها والتي ترغب بتعلمها لاكتشاف مطابقات مع زملائك.'
                          : 'Update your skills & learning wants to find peer swap matches.'}
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {swaps.filter((sw) => sw?.peer).map((sw, i) => (
                          <div
                            key={`${sw.peer.id}-${i}`}
                            className="rounded-xl bg-sanad-bg border border-sanad-silver/70 p-3"
                          >
                            <p className="text-xs font-bold text-sanad-navy mb-1">
                              {sw.peer.fullName || sw.peer.name}
                            </p>
                            <p className="text-[11px] text-text-body">
                              {isAr
                                ? `تعطيه ${sw.giveSkill} ⇄ تتعلم منه ${sw.takeSkill}`
                                : `Teach ${sw.giveSkill} ⇄ Learn ${sw.takeSkill}`}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <Link href="/learning" className="mt-4 block">
                    <Button variant="secondary" size="sm" fullWidth>
                      {isAr ? 'فتح مركز تبادل المهارات' : 'Open Skill Exchange'}
                    </Button>
                  </Link>
                </Card>

                {/* Learning List Summary */}
                <Card padding="md" className="flex flex-col justify-between md:col-span-2 lg:col-span-1">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <h3 className="font-kufi text-base font-bold text-sanad-navy flex items-center gap-2 min-w-0">
                        <BookMarked size={16} className="text-sanad-orange shrink-0" />
                        <span className="truncate">{isAr ? 'قائمة التعلم' : 'Learning List'}</span>
                      </h3>
                      <Link
                        href="/learning-list"
                        className="text-xs font-semibold text-sanad-blue hover:underline shrink-0"
                      >
                        {isAr ? 'عرض الكل' : 'Browse all'}
                      </Link>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mb-3">
                      <div className="rounded-xl bg-sanad-bg border border-sanad-silver/70 px-3 py-2 text-center">
                        <p className="font-kufi text-base font-extrabold text-sanad-navy tabular-nums">
                          {learningSavedCount}
                        </p>
                        <p className="text-[11px] text-text-muted">{isAr ? 'محفوظة بقائمتك' : 'Saved'}</p>
                      </div>
                      <div className="rounded-xl bg-sanad-bg border border-sanad-silver/70 px-3 py-2 text-center">
                        <p className="font-kufi text-base font-extrabold text-[#3F6C57] tabular-nums">
                          {learningCompletedCount}
                        </p>
                        <p className="text-[11px] text-text-muted">{isAr ? 'موارد مكتملة' : 'Completed'}</p>
                      </div>
                    </div>

                    {learningItems.length === 0 ? (
                      <p className="text-xs text-text-muted rounded-xl bg-sanad-bg p-3.5">
                        {isAr
                          ? 'استكشف مصادر التعلم المعتمدة المرتبطة بمقرراتك وابدأ ببناء قائمتك الشخصية.'
                          : 'Discover approved learning materials linked to your courses and save what you need next.'}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {learningItems.slice(0, 2).map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl bg-sanad-bg border border-sanad-silver/70 px-3 py-2"
                          >
                            <p className="text-xs font-bold text-sanad-navy truncate">
                              {isAr ? item.title : item.titleEn || item.title}
                            </p>
                            {item.courseCode && (
                              <p className="text-[10px] font-mono text-sanad-blue mt-0.5" dir="ltr">
                                {item.courseCode}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <Link href="/learning-list" className="mt-4 block">
                    <Button variant="primary" size="sm" fullWidth>
                      {isAr ? 'فتح قائمة التعلم' : 'Open Learning List'}
                    </Button>
                  </Link>
                </Card>

              </div>
            </>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
