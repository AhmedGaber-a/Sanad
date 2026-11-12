// src/components/home/TestimonialsSection.tsx
'use client';
import React from 'react';
import Image from 'next/image';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useLanguage } from '@/lib/context/LanguageContext';

export function TestimonialsSection() {
  const { lang } = useLanguage();

  const TESTIMONIALS = [
    {
      id: 'malak',
      name: lang === 'ar' ? 'ملك محمود' : 'Malak Mahmoud',
      department: lang === 'ar' ? 'علوم الحاسب (CS)' : 'Computer Science',
      text:
        lang === 'ar'
          ? 'قدرت أتعرف على زملاء متميزين واشتركنا في مشاريع التحدي العملي. بيئة التعاون هنا حقيقية وخلتني أطور مهاراتي البرمجية والعمل الجماعي بسرعة.'
          : 'I connected with talented peers and worked on real practical challenges. The collaborative environment accelerated my software engineering skills.',
      avatar: '/assets/avatars/avatar_malak.jpg',
    },
    {
      id: 'raneem',
      name: lang === 'ar' ? 'رنيم خالد' : 'Raneem Khaled',
      department: lang === 'ar' ? 'نظم معلومات الأعمال (BIS)' : 'Business Info Systems',
      text:
        lang === 'ar'
          ? 'المنصة ساعدتني أطبق مفاهيم الـ ERP ونظم المعلومات عملياً مع طلاب الحاسب، وخرجنا بمشروع تطبيقي متكامل نال تقدير الأساتذة والمشرفين.'
          : 'Elite Synergy helped me apply ERP and business systems theory with CS teammates, producing a complete project praised by faculty supervisors.',
      avatar: '/assets/avatars/avatar_raneem.jpg',
    },
    {
      id: 'mohamed',
      name: lang === 'ar' ? 'محمد السيد' : 'Mohamed El-Sayed',
      department: lang === 'ar' ? 'قسم المحاسبة والمراجعة' : 'Accounting & Auditing',
      text:
        lang === 'ar'
          ? 'التكامل بين المحاسبة وتكنولوجيا المعلومات في المشاريع المشتركة فتح لي آفاق جديدة في نمذجة البيانات المالية والتحليل الرقمي.'
          : 'Cross-disciplinary collaboration between accounting and tech gave me real exposure to financial data modeling and industry digital systems.',
      avatar: '/assets/avatars/avatar_mohamed.jpg',
    },
  ];

  return (
    <section className="py-16 md:py-24 bg-white">
      <div className="section-container">
        <SectionHeader
          title={lang === 'ar' ? 'تجارب طلاب إيليت سينرجي' : 'Student Success Stories'}
          subtitle={
            lang === 'ar'
              ? 'آراء طلاب الأكاديمية وكيف ساعدتهم المنصة في تطبيق دراستهم وتطوير مهاراتهم'
              : 'Real feedback from students building practical skills across our academic departments'
          }
        />

        <div className="mt-12 md:mt-16 grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {TESTIMONIALS.map((testimonial) => (
            <div
              key={testimonial.id}
              className="bg-bg-cream rounded-3xl p-6 md:p-8 flex flex-col border border-orange-100/60 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
            >
              <div className="flex items-center gap-4 mb-5">
                <div className="relative w-14 h-14 rounded-2xl overflow-hidden border-2 border-white shadow-sm flex-shrink-0 bg-gray-100">
                  <Image
                    src={testimonial.avatar}
                    alt={testimonial.name}
                    fill
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="font-bold text-text-primary text-base truncate">
                    {testimonial.name}
                  </h4>
                  <p className="text-xs text-brand-orange font-medium truncate">
                    {testimonial.department}
                  </p>
                  <div className="flex gap-0.5 text-brand-orange mt-1">
                    {'★★★★★'.split('').map((star, i) => (
                      <span key={i} className="text-xs">
                        {star}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <p className="text-text-body text-sm md:text-base leading-relaxed flex-1">
                &ldquo;{testimonial.text}&rdquo;
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
