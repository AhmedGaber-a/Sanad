// src/components/home/EvaluationSection.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import { GraduationCap, Building2, ShieldCheck, ArrowLeft, ArrowRight } from 'lucide-react'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { EvaluationVisual } from '@/components/visuals/EvaluationVisual'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

/**
 * Section 7: Separate Academic & Professional Evaluation — explicitly distinct tracks,
 * never combined into one score or GPA calculation.
 */
export function EvaluationSection() {
  const { isAuthenticated } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight

  return (
    <section className="py-16 md:py-20 bg-sanad-blue-soft border-y border-sanad-silver">
      <div className="section-container space-y-10">
        <SectionHeader
          label={isAr ? 'استقلالية التقييم' : 'Dual Independent Evaluation'}
          title={
            isAr
              ? 'مساران واضحان للتقييم دون أي خلط في الدرجات'
              : 'Two Clear Evaluation Tracks Kept Strictly Separate'
          }
          subtitle={
            isAr
              ? 'تحتفظ الجهة الأكاديمية بتقييمها العلمي الكامل، وتقدّم الشركات تقييمها المهني المستقل لأداء المشروع العملي.'
              : 'Instructors maintain complete academic evaluation authority while companies independently review practical deliverables.'
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Academic Evaluation Card */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-sanad-silver p-6 shadow-sanad flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-11 h-11 rounded-xl bg-sanad-blue-soft border border-sanad-silver flex items-center justify-center text-sanad-navy">
                  <GraduationCap size={20} />
                </div>
                <Badge variant="blue">{isAr ? 'أستاذ المقرر' : 'Academic Instructor'}</Badge>
              </div>
              <h3 className="font-kufi text-lg font-bold text-sanad-navy mb-2">
                {isAr ? 'التقييم الأكاديمي' : 'Academic Evaluation'}
              </h3>
              <p className="text-sm text-text-body leading-[1.85]">
                {isAr
                  ? 'يقدّمه أستاذ المقرر لتقييم الفهم العلمي، سلامة المنهجية، ومدى تحقق مخرجات التعلم المرتبطة بالمادة.'
                  : 'Conducted independently by the course instructor to assess scientific understanding and course learning outcomes.'}
              </p>
            </div>
            <p className="mt-5 pt-3 border-t border-sanad-silver text-xs font-semibold text-sanad-blue">
              {isAr ? 'مرجعية أكاديمية مستقلة بالكامل' : '100% Instructor-Owned Track'}
            </p>
          </div>

          {/* Center Separation Visual & Guarantee */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-sanad-silver p-6 shadow-sanad flex flex-col items-center justify-center text-center space-y-4">
            <EvaluationVisual tone="light" />
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3F6C57] bg-[#EDF5F1] border border-sanad-success/25 px-3 py-1 rounded-full">
              <ShieldCheck size={14} />
              <span>{isAr ? 'لا دمج بين المسارين' : 'No Merged Total Score'}</span>
            </div>
            <p className="text-xs text-text-body leading-relaxed max-w-xs">
              {isAr
                ? 'لا تحسب المنصة معدلاً تراكمياً (GPA) ولا تجمع التقييم الأكاديمي والمهني في نتيجة واحدة.'
                : 'Sanad never computes GPAs, transcripts, or a combined score across academic and professional tracks.'}
            </p>
            <Link href={isAuthenticated ? '/evaluations' : '/auth/login'}>
              <Button variant="ghost" size="sm">
                <span>{isAr ? 'عرض التقييمات' : 'View Evaluations'}</span>
                <ArrowIcon size={14} />
              </Button>
            </Link>
          </div>

          {/* Professional Evaluation Card */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-sanad-silver p-6 shadow-sanad flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-11 h-11 rounded-xl bg-sanad-orange-soft border border-sanad-orange/25 flex items-center justify-center text-[#A95724]">
                  <Building2 size={20} />
                </div>
                <Badge variant="orange">{isAr ? 'الشركات الشريكة' : 'Partner Company'}</Badge>
              </div>
              <h3 className="font-kufi text-lg font-bold text-sanad-navy mb-2">
                {isAr ? 'التقييم المهني' : 'Professional Evaluation'}
              </h3>
              <p className="text-sm text-text-body leading-[1.85]">
                {isAr
                  ? 'تقدّمه الشركات عبر نظام إدارة الشركة بناءً على جودة الحل العملي، قابلية التنفيذ، والمعايير المهنية، مع إظهار الملاحظات قبل النسبة.'
                  : 'Provided independently by partner companies assessing practical quality, implementation standards, and written notes before score.'}
              </p>
            </div>
            <p className="mt-5 pt-3 border-t border-sanad-silver text-xs font-semibold text-[#A95724]">
              {isAr ? 'ملاحظات مهنية تسبق النسبة المئوية' : 'Notes Highlighted Prior to Percentage'}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
