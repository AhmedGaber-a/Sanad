'use client'
import React, { useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Upload, Link2, CheckCircle2, AlertCircle, ArrowLeft, ArrowRight } from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Input, Textarea } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { useLanguage } from '@/lib/context/LanguageContext'
import { uploadCommunityFile, checkUploadSize } from '@/lib/utils/communityUpload'

export default function TeamSubmitPage() {
  const params = useParams<{ id: string }>()
  const teamId = params?.id || ''
  const router = useRouter()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const BackArrow = isAr ? ArrowRight : ArrowLeft

  const [url, setUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const handleFileAttach = async (file: File) => {
    const sizeErr = checkUploadSize(file, 'file')
    if (sizeErr) {
      setError(sizeErr)
      return
    }
    setUploading(true)
    setError('')
    try {
      const blobUrl = await uploadCommunityFile(file, 'file')
      setUrl(blobUrl)
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر رفع الملف.' : 'Upload failed.')
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!url.trim() && !notes.trim()) {
      setError(
        isAr
          ? 'أرفق رابط المشروع أو اكتب ملخص التسليم أولًا.'
          : 'Provide a deliverable URL or submission notes.'
      )
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch(`/api/teams/${teamId}/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          url: url.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(json.error || (isAr ? 'تعذر إرسال تسليم الفريق.' : 'Submission failed.'))
        return
      }
      setDone(true)
    } catch {
      setError(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AppLayout>
      <div className="bg-sanad-bg min-h-screen py-10">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 space-y-5">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-sanad-navy hover:text-sanad-blue transition-colors"
          >
            <BackArrow size={16} />
            <span>{isAr ? 'العودة إلى المشروع' : 'Back to Project'}</span>
          </button>

          <Card padding="lg">
            <Badge variant="orange" className="mb-3">
              {isAr ? 'تسليم أعمال الفريق' : 'Team Deliverable Submission'}
            </Badge>
            <h1 className="font-kufi text-2xl font-extrabold text-sanad-navy mb-2">
              {isAr ? 'رفع التسليم النهائي للفريق' : 'Submit Team Deliverables'}
            </h1>
            <p className="text-xs sm:text-sm text-text-muted mb-6">
              {isAr
                ? 'أرفق رابط مستودع الكود أو العرض التقديمي أو ارفع ملف التقرير النهائي ليتمكن أستاذ المقرر من مراجعته وتقييمه.'
                : 'Attach your repository, presentation link, or final deliverable document for faculty review.'}
            </p>

            {error && (
              <div className="mb-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-800 flex items-center gap-2">
                <AlertCircle size={17} className="shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {done ? (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-6 text-center space-y-4">
                <CheckCircle2 size={36} className="text-emerald-600 mx-auto" />
                <p className="font-kufi text-lg font-bold text-emerald-900">
                  {isAr ? 'تم استلام تسليم الفريق بنجاح!' : 'Team submission recorded!'}
                </p>
                <Button variant="primary" onClick={() => router.back()}>
                  {isAr ? 'العودة إلى مساحة المشروع' : 'Return to Project'}
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <Input
                  type="url"
                  dir="ltr"
                  label={isAr ? 'رابط التسليم أو الملف' : 'Deliverable Link'}
                  placeholder="https://github.com/... or https://drive.google.com/..."
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  leftIcon={<Link2 size={16} />}
                />

                <div>
                  <label className="inline-flex items-center gap-2 rounded-xl border border-dashed border-sanad-blue/50 bg-sanad-blue-soft/40 px-4 py-2.5 text-xs font-bold text-sanad-blue cursor-pointer hover:bg-sanad-blue-soft transition-colors">
                    <Upload size={15} />
                    <span>
                      {uploading
                        ? isAr
                          ? 'جارٍ رفع الملف...'
                          : 'Uploading...'
                        : isAr
                          ? 'أو ارفع ملفًا مباشرة (PDF / DOCX / PPTX / ZIP)'
                          : 'Or upload a file directly'}
                    </span>
                    <input
                      type="file"
                      className="hidden"
                      disabled={uploading}
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) handleFileAttach(f)
                      }}
                    />
                  </label>
                </div>

                <Textarea
                  label={isAr ? 'ملاحظات الفريق وملخص المنجزات' : 'Team Summary & Notes'}
                  placeholder={
                    isAr
                      ? 'اذكر ما تم إنجازه وتوزيع الأدوار أو أي تعليمات للتشغيل...'
                      : 'Summarize completed features and team contributions...'
                  }
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />

                <Button type="submit" variant="primary" size="lg" fullWidth isLoading={submitting}>
                  <CheckCircle2 size={17} />
                  <span>{isAr ? 'تأكيد وإرسال التسليم' : 'Submit Team Work'}</span>
                </Button>
              </form>
            )}
          </Card>
        </div>
      </div>
    </AppLayout>
  )
}
