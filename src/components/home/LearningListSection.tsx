// src/components/home/LearningListSection.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import {
  BookMarked,
  Code2,
  Database,
  BarChart3,
  KanbanSquare,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
} from 'lucide-react'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Button } from '@/components/ui/Button'
import { useLanguage } from '@/lib/context/LanguageContext'

/**
 * Homepage section introducing Sanad's structured Learning List (قائمة التعلم).
 * Grounded purely in platform capabilities (no fake resource counts or fake external partners).
 */
export function LearningListSection() {
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight

  const DISCIPLINES = [
    {
      icon: Code2,
      title: isAr ? 'البرمجة وتطوير الويب' : 'Programming & Web Dev',
      desc: isAr ? 'مسارات عملية لتطبيق لغات البرمجة وبناء النماذج الأولية.' : 'Applied coding tracks and prototype building.',
    },
    {
      icon: Database,
      title: isAr ? 'نظم المعلومات والتحليل' : 'Information Systems & Analysis',
      desc: isAr ? 'نمذجة البيانات وتحليل النظم المرتبطة بمقررات التخصص.' : 'Data modeling and systems analysis aligned with coursework.',
    },
    {
      icon: BarChart3,
      title: isAr ? 'تحليل البيانات والأعمال' : 'Data & Business Analysis',
      desc: isAr ? 'قراءة المؤشرات وإعداد التقارير المهنية للقرارات الإدارية.' : 'Interpreting operational metrics and writing analytical reports.',
    },
    {
      icon: KanbanSquare,
      title: isAr ? 'إدارة المشروعات والتواصل' : 'Project Management & Soft Skills',
      desc: isAr ? 'تنظيم العمل الجماعي وتوثيق التسليمات وعرض النتائج باحترافية.' : 'Team coordination, structured deliverables, and clear presentation.',
    },
  ]

  const WORKFLOW_STEPS = [
    isAr ? 'مراجعة ونشر المصادر المعتمدة من الشركة أو توصيات أعضاء هيئة التدريس' : 'Resources reviewed before publishing by authorized company staff & instructors',
    isAr ? 'تمييز واضح بين المصادر الخارجية والملفات التعليمية المرفوعة على المنصة' : 'Clear distinction between external learning links and hosted documents',
    isAr ? 'إضافة المصادر إلى قائمتك الشخصية وتتبع ما أكملته لكل مقرر أو مشروع عملي' : 'Save items to your personal Learning List and mark individual completion',
  ]

  return (
    <section className="py-16 md:py-20 bg-white border-y border-sanad-silver">
      <div className="section-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6 min-w-0">
            <SectionHeader
              label={isAr ? 'قائمة التعلم — Learning List' : 'Learning List'}
              title={
                isAr
                  ? 'مصادر تعلم منظمة تساعدك على سد الفجوة قبل التنفيذ'
                  : 'Structured Learning Resources Matched to Your Practical Work'
              }
              subtitle={
                isAr
                  ? 'ليست مجرد روابط عشوائية؛ بل مكتبة مهارات مصنّفة ومرتبطة بالمقررات الدراسية والحالات العملية لتعرف ما تحتاج تعلّمه ثم تبدأ التطبيق مباشرة.'
                  : 'Not a collection of random links — a curated library organized by skill category, course ID, and practical project requirements.'
              }
            />

            <ul className="space-y-3">
              {WORKFLOW_STEPS.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-sm text-text-body leading-relaxed">
                  <CheckCircle2 size={17} className="text-sanad-success shrink-0 mt-1" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/learning-list">
                <Button variant="primary" size="lg">
                  <BookMarked size={18} />
                  <span>{isAr ? 'استكشف قائمة التعلم' : 'Explore Learning List'}</span>
                  <ArrowIcon size={16} />
                </Button>
              </Link>
              <Link href="/learning">
                <Button variant="ghost" size="lg">
                  <span>{isAr ? 'تبادل المهارات بين الطلاب' : 'Student Skill Exchange'}</span>
                  <ExternalLink size={15} />
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
            {DISCIPLINES.map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.title}
                  className="bg-sanad-bg rounded-2xl border border-sanad-silver p-5 space-y-3 hover:border-sanad-blue/40 transition-colors min-w-0"
                >
                  <div className="w-10 h-10 rounded-xl bg-white border border-sanad-silver flex items-center justify-center text-sanad-navy shadow-sanad">
                    <Icon size={19} strokeWidth={1.8} />
                  </div>
                  <h3 className="heading-card text-[15px]">{item.title}</h3>
                  <p className="text-xs sm:text-sm text-text-body leading-relaxed">{item.desc}</p>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
