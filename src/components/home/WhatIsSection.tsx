// src/components/home/WhatIsSection.tsx
'use client';
import React from 'react';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useLanguage } from '@/lib/context/LanguageContext';
import { BookOpen, Users, Award, ArrowRight } from 'lucide-react';
import Link from 'next/link';

export function WhatIsSection() {
  const { lang, t } = useLanguage();

  const STEPS = [
    {
      step: '01',
      title: lang === 'ar' ? 'اختر مجالك وتحديك الأكاديمي' : 'Choose Your Academic Challenge',
      desc:
        lang === 'ar'
          ? 'استكشف التحديات والمشاريع التطبيقية الحقيقية المطروحة من أساتذة الكلية لحل مشكلات واقعية.'
          : 'Browse real-world applied challenges assigned by faculty members to bridge theory with practical execution.',
      icon: <BookOpen size={24} className="text-brand-orange" />,
      bg: 'bg-orange-50 border-orange-100',
    },
    {
      step: '02',
      title: lang === 'ar' ? 'كوّن فريقك أو شارك زملاءك' : 'Form Teams & Collaborate',
      desc:
        lang === 'ar'
          ? 'تواصل مع زملائك من تخصصات نظم المعلومات وعلوم الحاسب والمحاسبة، وتبادلوا الخبرات في بيئة دراسية تشاركية.'
          : 'Connect with peers across Computer Science, BIS, and Accounting, sharing skills in an active study community.',
      icon: <Users size={24} className="text-brand-teal" />,
      bg: 'bg-teal-50 border-teal-100',
    },
    {
      step: '03',
      title: lang === 'ar' ? 'ابنِ ملف إنجازات وسيرة قوية' : 'Build a Verified Portfolio',
      desc:
        lang === 'ar'
          ? 'سلّم مخرجاتك، وشارك إنجازاتك في المجتمع الطلابي، واكسب نقاطاً وتقييمات موثقة تمنحك أفضلية في سوق العمل.'
          : 'Submit your deliverables, share milestones in the student community, and earn verified academic scores.',
      icon: <Award size={24} className="text-blue-500" />,
      bg: 'bg-blue-50 border-blue-100',
    },
  ];

  return (
    <section id="about" className="py-16 md:py-24 bg-white border-y border-orange-100/40">
      <div className="section-container">
        <SectionHeader
          title={t('home.whatIsTitle')}
          subtitle={t('home.whatIsSubtitle')}
        />

        <div className="mt-12 md:mt-16 grid grid-cols-1 md:grid-cols-3 gap-8">
          {STEPS.map((item) => (
            <div
              key={item.step}
              className={`rounded-3xl p-8 border ${item.bg} relative flex flex-col justify-between transition-all duration-300 hover:shadow-lg hover:-translate-y-1`}
            >
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center border border-gray-100">
                    {item.icon}
                  </div>
                  <span className="text-2xl font-black text-gray-300 font-mono">
                    {item.step}
                  </span>
                </div>
                <h3 className="text-xl font-bold text-text-primary mb-3">
                  {item.title}
                </h3>
                <p className="text-text-body text-sm leading-relaxed">
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
