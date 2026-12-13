// src/app/instructor/learning-list/page.tsx
'use client'
import React, { useCallback, useEffect, useState } from 'react'
import {
  BookMarked,
  BookOpen,
  ExternalLink,
  Plus,
  GraduationCap,
  AlertCircle,
  CheckCircle2,
  Clock,
  Send,
} from 'lucide-react'
import { DoctorShell } from '@/components/doctor/DoctorShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, ErrorState } from '@/components/ui/StateDisplay'
import { useLanguage } from '@/lib/context/LanguageContext'
import { useToast } from '@/components/ui/Toast'

interface AssignedCourseOption {
  offeringId: string
  courseCode: string
  courseName: string
  academicYear: number
  term: number
  projects: Array<{ id: string; title: string }>
}

interface InstructorResourceItem {
  id: string
  title: string
  titleEn: string | null
  description: string
  category: string
  learningObjective: string | null
  level: string
  durationLabel: string | null
  resourceType: string
  resourceUrl: string
  isExternal: boolean
  courseCode: string | null
  academicOfferingId: string | null
  projectId: string | null
  ownerType: string
  status: string
  createdAt: string
}

interface CategoryOption {
  key: string
  labelAr: string
  labelEn: string
}

export default function InstructorLearningListPage() {
  const { lang } = useLanguage()
  const { toast } = useToast()
  const isAr = lang === 'ar'

  const [items, setItems] = useState<InstructorResourceItem[]>([])
  const [assignedCourses, setAssignedCourses] = useState<AssignedCourseOption[]>([])
  const [categories, setCategories] = useState<CategoryOption[]>([])
  const [schemaPending, setSchemaPending] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('INFORMATION_SYSTEMS')
  const [learningObjective, setLearningObjective] = useState('')
  const [level, setLevel] = useState('BEGINNER')
  const [durationLabel, setDurationLabel] = useState('')
  const [resourceType, setResourceType] = useState('LINK')
  const [resourceUrl, setResourceUrl] = useState('')
  const [offeringId, setOfferingId] = useState('')
  const [projectId, setProjectId] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/instructor/learning-list', { credentials: 'include' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || (isAr ? 'تعذر تحميل قائمة التعلم' : 'Failed to load learning list'))
      }
      setItems(Array.isArray(data.items) ? data.items : [])
      setAssignedCourses(Array.isArray(data.assignedCourses) ? data.assignedCourses : [])
      setCategories(Array.isArray(data.categories) ? data.categories : [])
      setSchemaPending(Boolean(data.schemaPending))
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : (isAr ? 'حدث خطأ' : 'Unexpected error'))
    } finally {
      setLoading(false)
    }
  }, [isAr])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const selectedCourse = assignedCourses.find((c) => c.offeringId === offeringId)

  const handleRecommend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !description.trim() || !resourceUrl.trim()) {
      toast(isAr ? 'يرجى إدخال العنوان والوصف ورابط المورد' : 'Title, description, and URL are required', 'error')
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/instructor/learning-list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category,
          learningObjective: learningObjective.trim() || undefined,
          level,
          durationLabel: durationLabel.trim() || undefined,
          resourceType,
          resourceUrl: resourceUrl.trim(),
          academicOfferingId: offeringId || undefined,
          courseCode: selectedCourse?.courseCode || undefined,
          projectId: projectId || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || (isAr ? 'تعذر إرسال التوصية' : 'Failed to submit recommendation'))
      }
      toast(
        isAr ? 'تم إرسال توصية المورد للمراجعة قبل النشر العام' : 'Recommendation submitted for review before publishing',
        'success'
      )
      setModalOpen(false)
      setTitle('')
      setDescription('')
      setLearningObjective('')
      setDurationLabel('')
      setResourceUrl('')
      setOfferingId('')
      setProjectId('')
      await loadData()
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : (isAr ? 'تعذر الإرسال' : 'Submission error'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const categoryLabel = (key: string) => {
    const found = categories.find((c) => c.key === key)
    return found ? (isAr ? found.labelAr : found.labelEn) : key
  }

  const statusMeta = (status: string) => {
    if (status === 'PUBLISHED') return { label: isAr ? 'منشور للطلاب' : 'Published', variant: 'green' as const }
    if (status === 'IN_REVIEW') return { label: isAr ? 'قيد المراجعة' : 'In Review', variant: 'orange' as const }
    if (status === 'ARCHIVED') return { label: isAr ? 'مؤرشف' : 'Archived', variant: 'slate' as const }
    return { label: isAr ? 'مسودة' : 'Draft', variant: 'slate' as const }
  }

  return (
    <DoctorShell>
      <div className="space-y-6">
        <PageHeader
          tone="blue"
          badge={
            <Badge variant="orange">
              <BookMarked size={13} />
              <span>{isAr ? 'قائمة التعلم والتوصيات الأكاديمية' : 'Academic Learning List'}</span>
            </Badge>
          }
          title={isAr ? 'قائمة التعلم — الموارد التعليمية للمقررات' : 'Learning List — Course Resources'}
          subtitle={
            isAr
              ? 'استكشف المصادر المنشورة وأوصِ بمواد تعليمية مساندة مرتبطة بمقرراتك المسندة إليك (تمر بالمراجعة قبل النشر).'
              : 'Browse published skill resources and recommend materials linked strictly to your assigned courses.'
          }
          actions={
            <Button variant="primary" size="md" onClick={() => setModalOpen(true)}>
              <Plus size={16} />
              <span>{isAr ? 'ترشيح مورد لمقرر' : 'Recommend Resource'}</span>
            </Button>
          }
        />
      {schemaPending && (
        <div className="rounded-2xl border border-[#E5C98E] bg-[#FDF8EC] p-4 flex items-start gap-3 text-sm text-[#7A5616]">
          <AlertCircle size={18} className="shrink-0 mt-0.5" />
          <p className="text-xs leading-relaxed">
            {isAr
              ? 'بانتظار اعتماد ترحيل قاعدة البيانات لتفعيل حفظ وإدارة موارد قائمة التعلم بالكامل.'
              : 'Database migration for Learning List tables is pending approval.'}
          </p>
        </div>
      )}

      {assignedCourses.length > 0 && (
        <Card variant="softBlue" padding="md" className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-sanad-navy">
            <GraduationCap size={15} className="text-sanad-orange" />
            <span>{isAr ? 'مقرراتك المسندة المتاحة للربط:' : 'Your Assigned Courses Available for Linking:'}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {assignedCourses.map((course) => (
              <Badge key={course.offeringId} variant="navy" size="sm">
                <span className="font-mono font-bold">{course.courseCode}</span>
                <span>•</span>
                <span>{course.courseName}</span>
              </Badge>
            ))}
          </div>
        </Card>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-white border border-sanad-silver animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <ErrorState description={error} onRetry={loadData} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={BookMarked}
          title={isAr ? 'لا توجد موارد تعليمية منشورة أو مقترحة بعد' : 'No Learning Resources Yet'}
          description={
            isAr
              ? 'يمكنك ترشيح مورد تعليمي مرتبط بأحد مقرراتك ليتم مراجعته وإتاحته للطلاب، كما تظهر هنا الموارد المنشورة من إدارة المنصة.'
              : 'Recommend a resource linked to one of your assigned courses, or view resources published by partner teams.'
          }
          action={
            <Button variant="primary" onClick={() => setModalOpen(true)}>
              <Plus size={16} />
              <span>{isAr ? 'ترشيح أول مورد' : 'Recommend First Resource'}</span>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => {
            const st = statusMeta(item.status)
            return (
              <Card key={item.id} variant="elevated" padding="md" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="blue" size="sm">
                      {categoryLabel(item.category)}
                    </Badge>
                    {item.courseCode && (
                      <Badge variant="orange" size="sm">
                        {item.courseCode}
                      </Badge>
                    )}
                  </div>
                  <Badge variant={st.variant} size="sm">
                    {st.label}
                  </Badge>
                </div>

                <div className="space-y-1 min-w-0">
                  <h3 className="heading-card break-words">{item.title}</h3>
                  <p className="text-xs sm:text-sm text-text-body leading-relaxed break-words">
                    {item.description}
                  </p>
                </div>

                {item.learningObjective && (
                  <div className="text-xs text-text-muted bg-sanad-bg rounded-xl p-2.5 border border-sanad-silver">
                    <span className="font-semibold text-sanad-navy">
                      {isAr ? 'الهدف: ' : 'Objective: '}
                    </span>
                    {item.learningObjective}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-sanad-silver">
                  <div className="flex items-center gap-2 text-xs text-text-muted">
                    {item.ownerType === 'COMPANY_ERP' || item.ownerType === 'COMPANY' ? (
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 size={13} className="text-sanad-success" />
                        <span>{isAr ? 'مورد من الجهة الشريكة' : 'Company Resource'}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <BookOpen size={13} className="text-sanad-blue" />
                        <span>{isAr ? 'ترشيح أكاديمي' : 'Academic Recommendation'}</span>
                      </span>
                    )}
                    {item.durationLabel && (
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} />
                        <span>{item.durationLabel}</span>
                      </span>
                    )}
                  </div>

                  <a
                    href={item.resourceUrl}
                    target={item.isExternal ? '_blank' : undefined}
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-sanad-navy hover:text-sanad-orange-dark"
                  >
                    <span>{isAr ? 'معاينة' : 'Open'}</span>
                    <ExternalLink size={13} />
                  </a>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => !submitting && setModalOpen(false)}
        title={isAr ? 'ترشيح مورد لقائمة التعلم' : 'Recommend a Learning Resource'}
        subtitle={
          isAr
            ? 'يرتبط المورد بمقرراتك المسندة ويخضع لمراجعة النشر قبل إتاحته للطلاب.'
            : 'Linked to your assigned course and placed in review before publication.'
        }
        icon={<BookMarked size={18} />}
        maxWidth="lg"
      >
        <form onSubmit={handleRecommend} className="space-y-4">
          <div className="space-y-1.5">
            <label className="label-text block">{isAr ? 'عنوان المورد *' : 'Title *'}</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isAr ? 'مثال: دليل تصميم قواعد البيانات العلائقية' : 'e.g. Relational Database Design Guide'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-sanad-silver text-sm focus:border-sanad-navy focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="label-text block">{isAr ? 'التصنيف *' : 'Category *'}</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-sanad-silver text-sm bg-white focus:border-sanad-navy focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat.key} value={cat.key}>
                    {isAr ? cat.labelAr : cat.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="label-text block">{isAr ? 'المستوى' : 'Level'}</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-sanad-silver text-sm bg-white focus:border-sanad-navy focus:outline-none"
              >
                <option value="BEGINNER">{isAr ? 'مبتدئ' : 'Beginner'}</option>
                <option value="INTERMEDIATE">{isAr ? 'متوسط' : 'Intermediate'}</option>
                <option value="ADVANCED">{isAr ? 'متقدم' : 'Advanced'}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="label-text block">{isAr ? 'المقرر المسند (اختياري)' : 'Assigned Course (Optional)'}</label>
              <select
                value={offeringId}
                onChange={(e) => {
                  setOfferingId(e.target.value)
                  setProjectId('')
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-sanad-silver text-sm bg-white focus:border-sanad-navy focus:outline-none"
              >
                <option value="">{isAr ? 'بدون ربط بمقرر محدد' : 'General / No specific course'}</option>
                {assignedCourses.map((c) => (
                  <option key={c.offeringId} value={c.offeringId}>
                    {c.courseCode} — {c.courseName}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="label-text block">{isAr ? 'نوع المورد' : 'Resource Format'}</label>
              <select
                value={resourceType}
                onChange={(e) => setResourceType(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-sanad-silver text-sm bg-white focus:border-sanad-navy focus:outline-none"
              >
                <option value="LINK">{isAr ? 'رابط خارجي' : 'External Link'}</option>
                <option value="PDF">PDF</option>
                <option value="DOCUMENT">{isAr ? 'مستند' : 'Document'}</option>
                <option value="VIDEO">{isAr ? 'فيديو' : 'Video'}</option>
                <option value="TUTORIAL">{isAr ? 'شرح تطبيقي' : 'Tutorial'}</option>
              </select>
            </div>
          </div>

          {selectedCourse && selectedCourse.projects.length > 0 && (
            <div className="space-y-1.5">
              <label className="label-text block">{isAr ? 'ربط بمشروع عملي (اختياري)' : 'Link Practical Project (Optional)'}</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-sanad-silver text-sm bg-white focus:border-sanad-navy focus:outline-none"
              >
                <option value="">{isAr ? 'عام للمقرر' : 'General for course'}</option>
                {selectedCourse.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="label-text block">{isAr ? 'الرابط الآمن للمورد (https) *' : 'Resource URL (https) *'}</label>
              <input
                type="url"
                required
                dir="ltr"
                value={resourceUrl}
                onChange={(e) => setResourceUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-sanad-silver text-sm focus:border-sanad-navy focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="label-text block">{isAr ? 'المدة التقديرية' : 'Estimated Duration'}</label>
              <input
                type="text"
                value={durationLabel}
                onChange={(e) => setDurationLabel(e.target.value)}
                placeholder={isAr ? '45 دقيقة' : '45 mins'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-sanad-silver text-sm focus:border-sanad-navy focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="label-text block">{isAr ? 'وصف المورد *' : 'Description *'}</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={isAr ? 'كيف يساعد هذا المورد الطالب على تطبيق المقرر عملياً؟' : 'How does this resource help students?'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-sanad-silver text-sm focus:border-sanad-navy focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="label-text block">{isAr ? 'هدف التعلّم (اختياري)' : 'Learning Objective (Optional)'}</label>
            <input
              type="text"
              value={learningObjective}
              onChange={(e) => setLearningObjective(e.target.value)}
              placeholder={isAr ? 'إتقان تصميم مخطط ERD قبل البدء بالمشروع' : 'Design an ERD diagram before implementation'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-sanad-silver text-sm focus:border-sanad-navy focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)} disabled={submitting}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" variant="primary" isLoading={submitting}>
              <Send size={15} />
              <span>{isAr ? 'إرسال للمراجعة' : 'Submit for Review'}</span>
            </Button>
          </div>
        </form>
      </Modal>
      </div>
    </DoctorShell>
  )
}
