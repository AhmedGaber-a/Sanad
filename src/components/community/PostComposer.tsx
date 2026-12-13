// src/components/community/PostComposer.tsx
'use client'
import React, { useEffect, useState } from 'react'
import {
  Image as ImageIcon,
  Video as VideoIcon,
  FileText,
  Send,
  X,
  AlertCircle,
  Loader2,
  HelpCircle,
  BookOpen,
  Lightbulb,
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { checkUploadSize, type UploadKind } from '@/lib/utils/communityUpload'
import { useUploadQueue, type UploadJob } from '@/lib/context/UploadQueueContext'

interface PostComposerProps {
  user: {
    id?: string
    name?: string
    fullName?: string
    avatar?: string | null
    avatarUrl?: string | null
    avatarType?: string | null
    college?: string
    userRole?: string
  } | null
  community: string
  isAr: boolean
  activeJobs: UploadJob[]
  onSubmitPost: (opts: {
    content: string
    academicYear?: number
    pickedFile: File | null
    pickedKind: UploadKind
  }) => Promise<string | void>
}

export function PostComposer({
  user,
  community,
  isAr,
  activeJobs,
  onSubmitPost,
}: PostComposerProps) {
  const { retry, dismiss } = useUploadQueue()
  const [content, setContent] = useState('')
  const [pickedFile, setPickedFile] = useState<File | null>(null)
  const [pickedKind, setPickedKind] = useState<UploadKind>('image')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [staffYear, setStaffYear] = useState<number>(4)
  const [posting, setPosting] = useState(false)
  const [pendingJobId, setPendingJobId] = useState<string | null>(null)
  const [postError, setPostError] = useState('')

  useEffect(() => {
    if (!pendingJobId) return
    const job = activeJobs.find((j) => j.id === pendingJobId)
    if (!job) return
    if (job.status === 'done') {
      setContent('')
      setPickedFile(null)
      setPostError('')
      setPendingJobId(null)
    } else if (job.status === 'failed') {
      setPostError(
        job.error ||
          (isAr
            ? 'تعذر رفع المرفق أو نشر المنشور. تم الاحتفاظ بمسودتك لتتمكن من إعادة المحاولة.'
            : 'Upload or publish failed. Your draft was preserved.')
      )
      setPendingJobId(null)
    }
  }, [pendingJobId, activeJobs, isAr])

  const isUploadingDraft = Boolean(
    pendingJobId &&
      activeJobs.some(
        (j) =>
          j.id === pendingJobId &&
          (j.status === 'uploading' || j.status === 'posting')
      )
  )

  useEffect(() => {
    if (!pickedFile || pickedKind === 'file') {
      setPreviewUrl(null)
      return
    }
    const objectUrl = URL.createObjectURL(pickedFile)
    setPreviewUrl(objectUrl)
    return () => {
      URL.revokeObjectURL(objectUrl)
    }
  }, [pickedFile, pickedKind])

  const handleFileSelect = (file: File, kind: UploadKind) => {
    const err = checkUploadSize(file, kind)
    if (err) {
      setPostError(err)
      return
    }
    setPostError('')
    setPickedFile(file)
    setPickedKind(kind)
  }

  const insertStarter = (prefix: string) => {
    setContent((prev) => (prev.trim() ? `${prev}\n${prefix}` : `${prefix} `))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setPostError('')
    if (!content.trim() && !pickedFile) {
      setPostError(isAr ? 'اكتب نص المنشور أو أرفق ملفًا قبل النشر.' : 'Add post text or attach a file before publishing.')
      return
    }
    setPosting(true)
    try {
      const queuedJobId = await onSubmitPost({
        content: content.trim(),
        academicYear: user?.userRole !== 'STUDENT' ? staffYear : undefined,
        pickedFile,
        pickedKind,
      })
      if (typeof queuedJobId === 'string' && queuedJobId) {
        setPendingJobId(queuedJobId)
      } else {
        setContent('')
        setPickedFile(null)
      }
    } catch (err: unknown) {
      setPostError(err instanceof Error ? err.message : (isAr ? 'تعذر نشر المنشور.' : 'Failed to publish post.'))
    } finally {
      setPosting(false)
    }
  }

  return (
    <Card variant="elevated" padding="md" className="space-y-4">
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="flex items-start gap-3 min-w-0">
          <Avatar
            src={user?.avatar || user?.avatarUrl || ''}
            avatarType={user?.avatarType}
            name={user?.fullName || user?.name || 'User'}
            size="md"
          />
          <div className="flex-1 min-w-0 space-y-2">
            <textarea
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={5000}
              placeholder={
                isAr
                  ? 'شارك سؤالًا تعليميًا، ملخصًا لمقرر، أو تجربة من مشروعك العملي مع زملائك...'
                  : 'Ask a study question, share course notes, or discuss a practical project...'
              }
              className="w-full rounded-2xl border border-sanad-silver bg-sanad-bg focus:bg-white p-3.5 text-sm text-sanad-navy placeholder:text-text-muted focus:border-sanad-navy focus:outline-none resize-y min-h-[88px] leading-relaxed"
            />

            {/* Quick Academic Prompt Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => insertStarter(isAr ? 'سؤال تعليمي:' : 'Study Question:')}
                className="inline-flex items-center gap-1 rounded-full bg-sanad-bg hover:bg-sanad-blue-soft border border-sanad-silver px-2.5 py-1 text-[11px] font-semibold text-sanad-navy transition-colors"
              >
                <HelpCircle size={12} className="text-sanad-orange" />
                <span>{isAr ? 'سؤال تعليمي' : 'Question'}</span>
              </button>
              <button
                type="button"
                onClick={() => insertStarter(isAr ? 'ملخص مقرر:' : 'Course Summary:')}
                className="inline-flex items-center gap-1 rounded-full bg-sanad-bg hover:bg-sanad-blue-soft border border-sanad-silver px-2.5 py-1 text-[11px] font-semibold text-sanad-navy transition-colors"
              >
                <BookOpen size={12} className="text-sanad-blue" />
                <span>{isAr ? 'ملخص مقرر' : 'Course Summary'}</span>
              </button>
              <button
                type="button"
                onClick={() => insertStarter(isAr ? 'فكرة ونقاش:' : 'Discussion:')}
                className="inline-flex items-center gap-1 rounded-full bg-sanad-bg hover:bg-sanad-blue-soft border border-sanad-silver px-2.5 py-1 text-[11px] font-semibold text-sanad-navy transition-colors"
              >
                <Lightbulb size={12} className="text-sanad-success" />
                <span>{isAr ? 'فكرة للنقاش' : 'Discussion'}</span>
              </button>
              <span className="ms-auto text-[11px] text-text-muted tabular-nums">
                {content.length}/5000
              </span>
            </div>
          </div>
        </div>

        {/* Instructor/Staff target year selector when posting outside student role */}
        {user?.userRole && user.userRole !== 'STUDENT' && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-sanad-blue-soft/60 border border-sanad-silver px-3.5 py-2 text-xs">
            <span className="font-semibold text-sanad-navy">
              {isAr ? 'السنة الدراسية المستهدفة للنشر:' : 'Target Academic Year:'}
            </span>
            <select
              value={staffYear}
              onChange={(e) => setStaffYear(Number(e.target.value))}
              className="rounded-lg border border-sanad-silver bg-white px-2.5 py-1 text-xs font-bold text-sanad-navy focus:outline-none"
            >
              {[1, 2, 3, 4].map((y) => (
                <option key={y} value={y}>
                  {isAr ? `الفرقة ${y}` : `Year ${y}`}
                </option>
              ))}
            </select>
            <Badge variant="slate" size="sm">
              {community === 'GENERAL' ? (isAr ? 'عام للجميع' : 'General') : community}
            </Badge>
          </div>
        )}

        {/* Attachment live preview before publishing */}
        {pickedFile && (
          <div className="rounded-2xl border border-sanad-silver bg-sanad-bg p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Badge variant="blue" size="sm">
                  {pickedKind === 'image'
                    ? isAr ? 'صورة مرفقة' : 'Image'
                    : pickedKind === 'video'
                      ? isAr ? 'فيديو مرفق' : 'Video'
                      : isAr ? 'ملف مرفق' : 'Document'}
                </Badge>
                <span className="text-xs font-semibold text-sanad-navy truncate">{pickedFile.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setPickedFile(null)}
                aria-label={isAr ? 'إزالة المرفق' : 'Remove attachment'}
                className="p-1.5 rounded-lg bg-white border border-sanad-silver text-text-muted hover:text-sanad-error transition-colors"
              >
                <X size={14} />
              </button>
            </div>

            {previewUrl && pickedKind === 'image' && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={pickedFile.name}
                className="max-h-64 w-auto rounded-xl border border-sanad-silver mx-auto object-contain"
              />
            )}
            {previewUrl && pickedKind === 'video' && (
              <video
                src={previewUrl}
                controls
                className="max-h-64 w-full rounded-xl border border-sanad-silver bg-black/5"
              />
            )}
          </div>
        )}

        {/* Active upload progress */}
        {activeJobs.length > 0 && (
          <div className="space-y-1.5">
            {activeJobs.map((job) => (
              <div
                key={job.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-sanad-blue-soft border border-sanad-silver px-3 py-2 text-xs text-sanad-navy"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Loader2 size={14} className="animate-spin text-sanad-orange shrink-0" />
                  <span className="truncate font-semibold">{job.label}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-bold">
                    {job.status === 'uploading'
                      ? isAr ? 'جارٍ رفع الملف...' : 'Uploading...'
                      : job.status === 'posting'
                        ? isAr ? 'جارٍ النشر...' : 'Publishing...'
                        : job.status === 'failed'
                          ? job.error || (isAr ? 'فشل الرفع' : 'Failed')
                          : isAr ? 'مكتمل' : 'Done'}
                  </span>
                  {job.status === 'failed' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingJobId(job.id)
                          retry(job.id)
                        }}
                        className="rounded-lg bg-white border border-sanad-silver px-2 py-0.5 text-[11px] font-bold text-sanad-navy hover:bg-sanad-bg"
                      >
                        {isAr ? 'إعادة المحاولة' : 'Retry'}
                      </button>
                      <button
                        type="button"
                        onClick={() => dismiss(job.id)}
                        aria-label={isAr ? 'إخفاء التنبيه' : 'Dismiss'}
                        className="p-0.5 text-text-muted hover:text-sanad-error"
                      >
                        <X size={13} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {postError && (
          <div className="rounded-xl bg-[#FAEEEE] border border-sanad-error/30 px-3.5 py-2.5 text-xs text-[#9E4747] flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0" />
            <span>{postError}</span>
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-sanad-silver/70">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-xl bg-sanad-bg hover:bg-sanad-blue-soft border border-sanad-silver px-3 py-2 text-xs font-semibold text-sanad-navy cursor-pointer transition-colors">
              <ImageIcon size={15} className="text-sanad-blue" />
              <span>{isAr ? 'صورة' : 'Image'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) handleFileSelect(f, 'image')
                  e.target.value = ''
                }}
              />
            </label>

            <label className="inline-flex items-center gap-1.5 rounded-xl bg-sanad-bg hover:bg-sanad-blue-soft border border-sanad-silver px-3 py-2 text-xs font-semibold text-sanad-navy cursor-pointer transition-colors">
              <VideoIcon size={15} className="text-sanad-orange" />
              <span>{isAr ? 'فيديو' : 'Video'}</span>
              <input
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) handleFileSelect(f, 'video')
                  e.target.value = ''
                }}
              />
            </label>

            <label className="inline-flex items-center gap-1.5 rounded-xl bg-sanad-bg hover:bg-sanad-blue-soft border border-sanad-silver px-3 py-2 text-xs font-semibold text-sanad-navy cursor-pointer transition-colors">
              <FileText size={15} className="text-sanad-success" />
              <span>{isAr ? 'مستند / PDF' : 'Attachment'}</span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) handleFileSelect(f, 'file')
                  e.target.value = ''
                }}
              />
            </label>
          </div>

          <Button type="submit" variant="primary" size="md" isLoading={posting || isUploadingDraft}>
            <Send size={15} />
            <span>{isAr ? 'نشر في المجتمع' : 'Publish Post'}</span>
          </Button>
        </div>
      </form>
    </Card>
  )
}
