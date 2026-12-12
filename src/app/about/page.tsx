'use client'
import React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import {
  Briefcase,
  RefreshCw,
  Users,
  ShieldCheck,
  Target,
  Compass,
  BookOpen,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { SanadLogo } from '@/components/brand/SanadLogo'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { useLanguage } from '@/lib/context/LanguageContext'
import { useAuth } from '@/lib/context/AuthContext'

export default function AboutPage() {
  const { lang } = useLanguage()
  const { isAuthenticated } = useAuth()
  const isAr = lang === 'ar'
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight

  const pillars = isAr
    ? [
        {
          icon: Briefcase,
          title: 'العملي',
          desc: 'تحويل موضوعات المقررات الدراسية إلى مشروعات وتحديات تطبيقية مستمدة من الواقع المهني داخل مساحات عمل متكاملة.',
          accent: 'bg-sanad-blue-soft text-sanad-blue',
        },
        {
          icon: RefreshCw,
          title: 'تبادل المهارات',
          desc: 'منظومة طلابية منظمة تتيح لكل طالب مشاركة مهارته مع زملائه واكتساب مهارات جديدة وفق جدول تفرغ مرن.',
          accent: 'bg-sky-50 text-sky-700',
        },
        {
          icon: Users,
          title: 'التعاون بين الطلاب',
          desc: 'تشكيل فرق طلابية تجمع تخصصات وأقسامًا مختلفة للتعاون وتبادل المعرفة وتنفيذ المشروعات بروح الفريق.',
          accent: 'bg-emerald-50 text-emerald-700',
        },
        {
          icon: ShieldCheck,
          title: 'استقلالية التقييم',
          desc: 'يقيم عضو هيئة التدريس الأداء الأكاديمي للمشروع باستقلالية تامة، بينما يظل التقييم المهني مسارًا منفصلًا لا يتداخل معه.',
          accent: 'bg-orange-50 text-sanad-orange-dark',
        },
      ]
    : [
        {
          icon: Briefcase,
          title: 'Practical Projects',
          desc: 'Transform academic course topics into real-world applied projects and case challenges inside dedicated team and solo workspaces.',
          accent: 'bg-sanad-blue-soft text-sanad-blue',
        },
        {
          icon: RefreshCw,
          title: 'Skill Exchange',
          desc: 'A structured peer exchange where students teach what they master and learn practical capabilities from fellow students.',
          accent: 'bg-sky-50 text-sky-700',
        },
        {
          icon: Users,
          title: 'Student Collaboration',
          desc: 'Cross-department student teams sharing knowledge, dividing milestones, and shipping real deliverables together.',
          accent: 'bg-emerald-50 text-emerald-700',
        },
        {
          icon: ShieldCheck,
          title: 'Evaluation Separation',
          desc: 'Faculty members provide independent academic evaluation, while professional industry evaluation remains a completely separate track.',
          accent: 'bg-orange-50 text-sanad-orange-dark',
        },
      ]

  const boundaries = isAr
    ? [
        'سند منصة للتعلّم العملي وبناء الخبرة وليست نظام معلومات طلابي (SIS).',
        'لا تحتسب المنصة معدلًا تراكميًا (GPA) ولا تصدر كشوف درجات أو قرارات نجاح ورسوب.',
        'يظل التقييم الأكاديمي بيد عضو هيئة التدريس منفصلًا تمامًا عن التقييم المهني.',
        'ترتبط المشروعات بالمقررات المسجلة رسميًا للطالب دون أي تداخل إداري غير مبرر.',
      ]
    : [
        'Sanad is a practical learning and experience-building platform — never a Student Information System (SIS).',
        'It does not compute GPAs, issue official academic transcripts, or determine official pass/fail graduation status.',
        'Academic grading by instructors remains strictly separate from external professional evaluations.',
        'Practical projects map directly to officially enrolled courses so learning stays focused and relevant.',
      ]

  return (
    <AppLayout>
      {/* Calm Editorial Hero with Institutional Campus Photo */}
      <section className="bg-sanad-blue-soft border-b border-sanad-silver">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <Badge variant="orange" className="mb-4">
                {isAr ? 'عن منصة سند' : 'About Sanad'}
              </Badge>
              <h1 className="font-kufi text-[1.8rem] leading-[1.65] sm:text-[2.2rem] sm:leading-[1.62] font-bold text-sanad-navy mb-4">
                {isAr
                  ? 'نربط المعرفة الأكاديمية بالتطبيق العملي الواقعي'
                  : 'Bridging Academic Learning with Real-World Application'}
              </h1>
              <p className="text-base text-text-body leading-[1.9] max-w-2xl">
                {isAr
                  ? 'سند (Sanad) منصة تعليمية تطبيقية صُممت لتمكين طلاب الجامعات والمعاهد من تحويل ما يدرسونه داخل القاعات الدراسية إلى مشروعات عملية وتعاون مثمر وتبادل حقيقي للمهارات تحت إشراف أكاديمي منضبط.'
                  : 'Sanad is an Arabic-first practical learning platform built to empower university students to turn classroom theory into applied projects, collaborative teamwork, and peer skill exchange under academic guidance.'}
              </p>
            </div>
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-white border border-sanad-silver p-3 shadow-sanad space-y-3">
                <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden">
                  <Image
                    src="/assets/sanad-campus.jpg"
                    alt={isAr ? 'مبنى معهد المستقبل العالي' : 'Academic Campus Building'}
                    fill
                    className="object-cover object-center"
                    priority
                  />
                </div>
                <div className="flex items-center justify-between px-1">
                  <SanadLogo variant="light" size="sm" priority />
                  <span className="text-xs font-semibold text-text-muted">
                    {isAr ? 'معهد المستقبل العالي' : 'Future Institute'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Vision & Mission */}
      <section className="py-16 sm:py-20 bg-sanad-bg">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-16">
            <Card padding="lg" className="relative overflow-hidden">
              <div className="w-12 h-12 rounded-2xl bg-sanad-blue-soft text-sanad-blue flex items-center justify-center mb-5">
                <Compass size={24} />
              </div>
              <h2 className="font-kufi text-xl sm:text-2xl font-bold text-sanad-navy mb-3">
                {isAr ? 'رؤيتنا' : 'Our Vision'}
              </h2>
              <p className="text-text-body leading-[1.9] text-sm sm:text-base">
                {isAr
                  ? 'أن يصبح كل مقرر دراسي نقطة انطلاق لخبرة عملية موثقة، وأن يجد كل طالب بيئة محفزة يتعاون فيها مع زملائه ويبني من خلالها جاهزية حقيقية لمتطلبات سوق العمل.'
                  : 'To turn every academic course into a launchpad for practical experience where students collaborate across disciplines and graduate ready for real-world challenges.'}
              </p>
            </Card>

            <Card padding="lg" className="relative overflow-hidden">
              <div className="w-12 h-12 rounded-2xl bg-orange-50 text-sanad-orange-dark flex items-center justify-center mb-5">
                <Target size={24} />
              </div>
              <h2 className="font-kufi text-xl sm:text-2xl font-bold text-sanad-navy mb-3">
                {isAr ? 'رسالتنا' : 'Our Mission'}
              </h2>
              <p className="text-text-body leading-[1.9] text-sm sm:text-base">
                {isAr
                  ? 'توفير منصة عربية حديثة تجمع المشروعات العملية المرتبطة بالمقررات، وتبادل المهارات بين الطلاب، والتعاون متعدد التخصصات، مع حفظ استقلالية التقييم الأكاديمي والتقييم المهني.'
                  : 'To provide a modern platform uniting course-aligned practical projects, student skill exchange, and interdisciplinary collaboration while keeping academic and professional evaluations independent.'}
              </p>
            </Card>
          </div>

          <SectionHeader
            label={isAr ? 'مرتكزات المنصة' : 'Core Pillars'}
            title={isAr ? 'كيف تصنع سند قيمة حقيقية للطالب؟' : 'How Sanad Creates Real Learning Value'}
            subtitle={
              isAr
                ? 'تصميم متكامل يوازن بين الانضباط الأكاديمي وحرية الإبداع التطبيقي والعمل الجماعي.'
                : 'An integrated framework balancing academic rigor with practical creativity and peer teamwork.'
            }
            className="mb-12"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
            {pillars.map((item) => {
              const Icon = item.icon
              return (
                <Card key={item.title} hover padding="lg">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-5 ${item.accent}`}>
                    <Icon size={24} />
                  </div>
                  <h3 className="font-kufi text-lg font-bold text-sanad-navy mb-2.5">{item.title}</h3>
                  <p className="text-sm text-text-body leading-[1.85]">{item.desc}</p>
                </Card>
              )
            })}
          </div>

          {/* Product Scope & Integrity */}
          <Card variant="softBeige" padding="lg">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5">
                <div className="inline-flex items-center gap-2 rounded-full bg-white border border-sanad-silver px-3.5 py-1.5 text-xs font-semibold text-[#A95724] mb-4">
                  <BookOpen size={15} />
                  <span>{isAr ? 'حدود المنصة ووضوح الدور' : 'Platform Scope & Clarity'}</span>
                </div>
                <h2 className="font-kufi text-[1.5rem] leading-[1.6] sm:text-[1.8rem] sm:leading-[1.58] font-bold text-sanad-navy mb-3">
                  {isAr ? 'بيئة تطبيقية واضحة، بعيدة عن تعقيد النظم الإدارية' : 'Focused on Applied Learning — Not Administrative Clutter'}
                </h2>
                <p className="text-sm text-text-body leading-[1.85]">
                  {isAr
                    ? 'نركز في سند على التجربة العملية للطالب والتوجيه الأكاديمي لعضو هيئة التدريس دون الخلط مع الأنظمة الجامعية الإدارية.'
                    : 'Sanad concentrates purely on practical execution, student growth, and academic guidance without turning into an SIS.'}
                </p>
              </div>
              <div className="lg:col-span-7 space-y-3">
                {boundaries.map((line) => (
                  <div
                    key={line}
                    className="flex items-start gap-3 rounded-xl bg-white border border-[#EAE2D8] px-4 py-3.5"
                  >
                    <CheckCircle2 size={18} className="text-sanad-orange shrink-0 mt-0.5" />
                    <p className="text-sm text-text-primary leading-relaxed">{line}</p>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {/* Bottom CTA */}
          <div className="mt-12 flex flex-wrap items-center justify-center gap-4">
            <Link href="/practical">
              <Button variant="primary" size="lg">
                <span>{isAr ? 'استكشف المشروعات العملية' : 'Explore Practical Projects'}</span>
                <ArrowIcon size={18} />
              </Button>
            </Link>
            {!isAuthenticated && (
              <Link href="/onboarding/register">
                <Button variant="ghost" size="lg">
                  {isAr ? 'إنشاء حساب طالب' : 'Create Student Account'}
                </Button>
              </Link>
            )}
          </div>
        </div>
      </section>
    </AppLayout>
  )
}
