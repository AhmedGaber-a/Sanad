import React from 'react'
import Image from 'next/image'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { useLanguage } from '@/lib/context/LanguageContext'

const TESTIMONIALS = [
  {
    id: 'raneem',
    name: { ar: 'رنيم مصطفى', en: 'Raneem M.' },
    text: {
      ar: 'ساعدتني المنصة في التواصل مع زملائي في الكلية وإنجاز مشروع التخرج العملي بكفاءة عالية.',
      en: 'The platform helped me connect with peers in my faculty and collaborate efficiently on our practical projects.',
    },
    avatar: '/assets/avatars/avatar_raneem.jpg',
  },
  {
    id: 'malak',
    name: { ar: 'ملك أحمد', en: 'Malak A.' },
    text: {
      ar: 'تجربة ممتازة في تبادل المهارات والتعاون على حل التكليفات الأكاديمية واكتساب خبرات تقنية متقدمة.',
      en: 'An excellent experience exchanging skills, collaborating on academic assignments, and gaining practical expertise.',
    },
    avatar: '/assets/avatars/avatar_malak.jpg',
  },
  {
    id: 'mohamed',
    name: { ar: 'محمد علي', en: 'Mohamed A.' },
    text: {
      ar: 'تمكنت من الانضمام إلى فريق عمل متكامل وبناء مشاريع برمجية حقيقية عززت جاهزيتنا لسوق العمل.',
      en: 'I joined a complete teamwork group and built real software projects that boosted our workplace readiness.',
    },
    avatar: '/assets/avatars/avatar_mohamed.jpg',
  },
]

export function TestimonialsSection() {
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  return (
    <section className="py-16 md:py-24 bg-white">
      <div className="section-container">
        <SectionHeader
          title={isAr ? 'ماذا يقول الطلاب؟' : 'What students say'}
          subtitle={isAr ? 'تجارب حقيقية من مجتمعنا' : 'Real experiences from our community'}
        />
        
        <div className="mt-12 md:mt-16 grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {TESTIMONIALS.map((testimonial) => (
            <div 
              key={testimonial.id}
              className="bg-bg-cream rounded-3xl p-6 md:p-8 flex flex-col border border-orange-50 shadow-sm transition-transform duration-300 hover:-translate-y-1"
            >
              <div className="flex items-center gap-4 mb-6">
                <div className="relative w-12 h-12 md:w-16 md:h-16 rounded-full overflow-hidden border-2 border-white shadow-sm flex-shrink-0">
                  <Image 
                    src={testimonial.avatar} 
                    alt={`Avatar of ${isAr ? testimonial.name.ar : testimonial.name.en}`} 
                    fill 
                    className="object-cover"
                  />
                </div>
                <div className="flex-1">
                  <h4 className="font-bold text-text-primary text-lg" dir={isAr ? 'rtl' : 'ltr'}>
                    {isAr ? testimonial.name.ar : testimonial.name.en}
                  </h4>
                  <div className="flex gap-1 text-brand-orange mt-1">
                    {'★★★★★'.split('').map((star, i) => <span key={i} className="text-sm md:text-base">{star}</span>)}
                  </div>
                </div>
              </div>
              <p 
                className="text-text-body text-base md:text-lg leading-relaxed flex-1 italic" 
                dir={isAr ? 'rtl' : 'ltr'}
              >
                &quot;{isAr ? testimonial.text.ar : testimonial.text.en}&quot;
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
