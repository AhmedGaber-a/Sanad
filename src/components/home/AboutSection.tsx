// src/components/home/AboutSection.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import { Target, Compass, ShieldCheck, ArrowLeft } from 'lucide-react'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Button } from '@/components/ui/Button'
import { useLanguage } from '@/lib/context/LanguageContext'

export function AboutSection() {
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  const items = [
    {
      icon: Compass,
      accent: 'bg-sanad-blue-soft text-sanad-blue',
      title: isAr ? 'رؤية منصة سند' : 'Our Vision',
      desc: isAr
        ? 'بناء جيل طلابي يمتلك الخبرة التطبيقية إلى جانب المعرفة الأكاديمية، وقادر على تحويل المفاهيم الدراسية إلى حلول واقعية.'
        : 'Empowering students to pair academic foundations with hands-on practical competence and real project execution.',
    },
    {
      icon: Target,
      accent: 'bg-orange-50 text-sanad-orange',
      title: isAr ? 'رسالتنا التعليمية' : 'Our Mission',
      desc: isAr
        ? 'ربط المقررات الدراسية بمشروعات عملية، وتوفير بيئة تشاركية يتبادل فيها الطلاب مهاراتهم ويتعاونون فيها عبر التخصصات.'
        : 'Connecting coursework with practical projects while fostering skill exchange and cross-department student collaboration.',
    },
    {
      icon: ShieldCheck,
      accent: 'bg-emerald-50 text-emerald-700',
      title: isAr ? 'استقلالية التقييم' : 'Evaluation Integrity',
      desc: isAr
        ? 'نحترم الحدود الأكاديمية؛ التقييم الأكاديمي يختص به أستاذ المقرر، بينما التقييم المهني مسار مستقل تماماً دون أي دمج.'
        : 'Academic evaluation remains solely with the course instructor, completely independent from the professional evaluation track.',
    },
  ]

  return (
    <section id="about" className="py-16 md:py-24 bg-sanad-bg">
      <div className="section-container">
        <SectionHeader
          label={isAr ? 'عن سند' : 'About Sanad'}
          title={
            isAr
              ? 'منصة تعليمية عملية ترتقي بتجربة الطالب'
              : 'A Practical Educational Platform Built for Students'
          }
          subtitle={
            isAr
              ? 'سند ليست نظاماً إدارياً للدرجات الأكاديمية، بل مساحة للتطبيق الفعلي، وبناء المشروعات، وتنمية المهارات المشتركة.'
              : 'Sanad is not an administrative student information system — it is an active workspace for practical projects, skill sharing, and teamwork.'
          }
        />

        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          {items.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.title}
                className="bg-white rounded-3xl p-7 border border-sanad-silver/80 shadow-sanad hover:shadow-sanad-lg hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between"
              >
                <div>
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-5 ${item.accent}`}
                  >
                    <Icon size={22} />
                  </div>
                  <h3 className="font-kufi text-lg font-bold text-sanad-navy mb-2.5">
                    {item.title}
                  </h3>
                  <p className="text-sm text-text-body leading-[1.85]">{item.desc}</p>
                </div>
              </div>
            )
          })}
        </div>

        <div className="mt-10 text-center">
          <Link href="/about">
            <Button variant="ghost" size="md">
              <span>{isAr ? 'اقرأ المزيد عن سند' : 'Learn More About Sanad'}</span>
              <ArrowLeft size={16} className="ltr:rotate-180" />
            </Button>
          </Link>
        </div>
      </div>
    </section>
  )
}
