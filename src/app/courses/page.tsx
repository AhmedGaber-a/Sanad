'use client'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { BookOpen, UserCheck, Briefcase, ArrowLeft, ArrowRight, CheckCircle2, Layers } from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { LoadingState, EmptyState, ErrorState } from '@/components/ui/StateDisplay'
import { ElectiveChoice } from '@/components/student/ElectiveChoice'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

interface EnrolledCourse {
  id: string
  offeringId: string
  courseName: string
  courseNameEn?: string | null
  courseCode?: string | null
  department: string
  facultyName?: string | null
  instructorName?: string | null
  academicYear: number
  term: number
  groupName: string
  yearCalendar?: string | null
  credits?: number | null
  isOfficial: boolean
  projectsCount: number
  projects: Array<{ id: string; slug: string; title: string; type: string }>
}

export default function StudentCoursesPage() {
  const { user, isLoading: authLoading } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight

  const [courses, setCourses] = useState<EnrolledCourse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/profile', {
        credentials: 'include',
        cache: 'no-store',
      })
      if (!res.ok) {
        setError(isAr ? 'تعذر تحميل المقررات المسجلة.' : 'Could not load enrolled courses.')
        return
      }
      const data = await res.json()
      setCourses(Array.isArray(data.enrolledCourses) ? data.enrolledCourses : [])
    } catch {
      setError(isAr ? 'حدث خطأ أثناء الاتصال بالخادم.' : 'Network error.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!authLoading && user) {
      load()
    }
  }, [authLoading, user])

  const totalProjects = courses.reduce((sum, c) => sum + (c.projectsCount || 0), 0)

  return (
    <AppLayout>
      <div className="bg-sanad-bg min-h-screen py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {/* Header Banner */}
          <Card variant="navy" padding="lg" className="relative overflow-hidden">
            <div className="absolute inset-0 sanad-geo-grid-dark pointer-events-none" />
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div>
                <Badge variant="blue" className="mb-3 bg-white/10 text-white ring-white/20">
                  <BookOpen size={13} />
                  <span>{isAr ? 'المقررات والمشروعات المرتبطة' : 'Course-Aligned Learning'}</span>
                </Badge>
                <h1 className="font-kufi text-2xl sm:text-3xl font-extrabold text-white">
                  {isAr ? 'مقرراتي الدراسية' : 'My Enrolled Courses'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 mt-1.5 max-w-2xl">
                  {isAr
                    ? 'عرض المقررات المسجلة لك رسميًا والمشروعات العملية المرتبطة بكل مقرر، لتطبيق مفاهيم الدراسة في سياق عملي.'
                    : 'View your officially enrolled courses and jump straight into each course’s practical projects.'}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="rounded-2xl bg-white/10 border border-white/15 px-4 py-3 text-center">
                  <p className="font-kufi text-2xl font-extrabold tabular-nums">{courses.length}</p>
                  <p className="text-[11px] text-slate-300">{isAr ? 'مقرر مسجل' : 'Enrolled'}</p>
                </div>
                <div className="rounded-2xl bg-white/10 border border-white/15 px-4 py-3 text-center">
                  <p className="font-kufi text-2xl font-extrabold tabular-nums">{totalProjects}</p>
                  <p className="text-[11px] text-slate-300">{isAr ? 'مشروع منشور' : 'Projects'}</p>
                </div>
              </div>
            </div>
          </Card>

          {/* BIS Year 4 Term 1 Elective Choice when eligible */}
          <ElectiveChoice />

          {loading ? (
            <LoadingState label={isAr ? 'جارٍ تحميل المقررات...' : 'Loading enrolled courses...'} />
          ) : error ? (
            <ErrorState description={error} onRetry={load} />
          ) : courses.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={isAr ? 'لا توجد مقررات مسجلة لك حاليًا' : 'No Enrolled Courses Found'}
              description={
                isAr
                  ? 'تظهر مقرراتك المسجلة رسميًا هنا بمجرد مزامنتها أو اختيارك للمقرر الاختياري.'
                  : 'Your officially registered courses will appear here once synced.'
              }
              action={
                <Link href="/practical">
                  <Button variant="primary" size="md">
                    <Briefcase size={16} />
                    <span>{isAr ? 'تصفح المشروعات المتاحة' : 'Browse Available Projects'}</span>
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {courses.map((course) => (
                <Card key={course.id} hover padding="lg" className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge variant="blue">
                          {isAr
                            ? `الفرقة ${course.academicYear} • الترم ${course.term}`
                            : `Y${course.academicYear} • T${course.term}`}
                        </Badge>
                        {course.courseCode && (
                          <Badge variant="silver">{course.courseCode}</Badge>
                        )}
                      </div>
                      {course.isOfficial && (
                        <Badge variant="emerald">
                          <CheckCircle2 size={12} />
                          <span>{isAr ? 'رسمي' : 'Official'}</span>
                        </Badge>
                      )}
                    </div>

                    <h2 className="font-kufi text-lg font-bold text-sanad-navy leading-snug">
                      {course.courseName}
                    </h2>
                    {course.courseNameEn && (
                      <p className="text-xs text-text-muted mt-0.5" dir="ltr">
                        {course.courseNameEn}
                      </p>
                    )}

                    <div className="mt-4 space-y-2 text-xs text-text-body border-t border-sanad-silver/60 pt-3.5">
                      <div className="flex items-center gap-2">
                        <UserCheck size={14} className="text-sanad-blue shrink-0" />
                        <span>
                          {course.instructorName
                            ? `${isAr ? 'د. ' : 'Dr. '}${course.instructorName}`
                            : isAr
                              ? 'عضو هيئة التدريس بالمقرر'
                              : 'Course Instructor'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Layers size={14} className="text-sanad-blue shrink-0" />
                        <span>
                          {course.facultyName || course.department}
                          {course.groupName ? ` • ${isAr ? 'مجموعة' : 'Group'} ${course.groupName}` : ''}
                        </span>
                      </div>
                    </div>

                    {course.projects && course.projects.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-sanad-silver/60 space-y-1.5">
                        <p className="text-[11px] font-bold text-text-muted">
                          {isAr ? 'المشروعات المرتبطة:' : 'Linked Practical Projects:'}
                        </p>
                        {course.projects.slice(0, 2).map((pr) => (
                          <Link
                            key={pr.id}
                            href={`/practical/${pr.id}`}
                            className="block rounded-xl bg-sanad-bg hover:bg-sanad-blue-soft/60 px-3 py-2 text-xs font-semibold text-sanad-navy truncate transition-colors"
                          >
                            {pr.title}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-5 pt-3 border-t border-sanad-silver/60">
                    <Link
                      href={`/practical?offering=${encodeURIComponent(course.offeringId)}`}
                      className="block"
                    >
                      <Button variant="primary" size="sm" fullWidth>
                        <Briefcase size={15} />
                        <span>
                          {isAr
                            ? `عرض مشروعات المقرر (${course.projectsCount})`
                            : `View Course Projects (${course.projectsCount})`}
                        </span>
                        <ArrowIcon size={15} />
                      </Button>
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
