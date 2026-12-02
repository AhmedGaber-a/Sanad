'use client'
import React from 'react'
import Link from 'next/link'
import { ShieldCheck, Lock, Eye, Database, ArrowLeft, ArrowRight } from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { SanadLogo } from '@/components/brand/SanadLogo'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { useLanguage } from '@/lib/context/LanguageContext'

export default function PrivacyPage() {
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const BackIcon = isAr ? ArrowRight : ArrowLeft

  const sections = isAr
    ? [
        {
          icon: Database,
          title: '١. البيانات التي نجمعها',
          body: 'نجمع المعلومات الأساسية اللازمة لتفعيل هويتك الطلابية أو الأكاديمية داخل منصة سند، مثل: الاسم الكامل، البريد الجامعي أو الشخصي المعتمد، الكلية، التخصص، السنة الدراسية، المهارات، المشاريع المرفوعة، والسيرة الذاتية عند إضافتها اختياريًا.',
        },
        {
          icon: Eye,
          title: '٢. كيفية استخدام البيانات',
          body: 'تُستخدم بياناتك لعرض المشروعات المتوافقة مع مقرراتك المسجلة، وتسهيل التعاون الطلابي وتبادل المهارات مع زملائك، وتمكين أعضاء هيئة التدريس من متابعة تسليمات المقررات وتقديم التقييم الأكاديمي.',
        },
        {
          icon: Lock,
          title: '٣. أمن الجلسات وحماية الخصوصية',
          body: 'تُدار جلسات الدخول عبر ملفات تعريف ارتباط مشفرة (HttpOnly Cookies) مع التحقق المستمر من إصدار الجلسة (Session Versioning)، ولا نبيع بياناتك أو نشاركها مع أي جهة خارج الإطار الأكاديمي والتطبيقي للمنصة.',
        },
        {
          icon: ShieldCheck,
          title: '٤. فصل التقييمات والتحكم في الحساب',
          body: 'يحتفظ عضو هيئة التدريس بتقييمه الأكاديمي المستقل للمشروعات، ويمكنك تحديث ملفك الشخصي ومهاراتك وبيانات التواصل وتغيير كلمة المرور في أي وقت من خلال إعدادات حسابك.',
        },
      ]
    : [
        {
          icon: Database,
          title: '1. Information We Collect',
          body: 'We collect the essential academic and collaboration details needed to operate your Sanad account: full name, verified email address, faculty/department, specialization, academic year, listed skills, submitted project artifacts, and optional CV.',
        },
        {
          icon: Eye,
          title: '2. How We Use Information',
          body: 'Your information matches you with practical projects aligned to your enrolled courses, supports peer skill exchange and cross-department teamwork, and enables instructors to review submissions and provide academic grading.',
        },
        {
          icon: Lock,
          title: '3. Session Security & Protection',
          body: 'Authentication sessions rely on secure HttpOnly cookies and token-version verification. We never sell student or instructor personal data or share it outside authorized academic and project review workflows.',
        },
        {
          icon: ShieldCheck,
          title: '4. Evaluation Independence & Control',
          body: 'Academic evaluations remain strictly inside instructor-student academic boundaries. You may update your profile details, availability, skills, and password at any time.',
        },
      ]

  return (
    <AppLayout>
      <section className="bg-sanad-navy text-white py-14 sm:py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <Badge variant="blue" className="mb-3 bg-white/10 text-white ring-white/20">
              {isAr ? 'الشفافية وحماية البيانات' : 'Privacy & Data Protection'}
            </Badge>
            <h1 className="font-kufi text-2xl sm:text-4xl font-extrabold">
              {isAr ? 'سياسة الخصوصية — منصة سند' : 'Sanad Privacy Policy'}
            </h1>
            <p className="text-sm text-slate-300 mt-2">
              {isAr
                ? 'نلتزم بحماية بيانات الطلاب وأعضاء هيئة التدريس وصون خصوصية أعمالهم ومشاريعهم.'
                : 'Committed to safeguarding student and faculty data and academic project privacy.'}
            </p>
          </div>
          <SanadLogo variant="dark" size="lg" />
        </div>
      </section>

      <section className="bg-sanad-bg py-12 sm:py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-5">
          {sections.map((sec) => {
            const Icon = sec.icon
            return (
              <Card key={sec.title} padding="lg">
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-2xl bg-sanad-blue-soft text-sanad-blue flex items-center justify-center shrink-0">
                    <Icon size={22} />
                  </div>
                  <div>
                    <h2 className="font-kufi text-lg font-bold text-sanad-navy mb-2">{sec.title}</h2>
                    <p className="text-sm sm:text-base text-text-body leading-[1.9]">{sec.body}</p>
                  </div>
                </div>
              </Card>
            )
          })}

          <div className="pt-4 flex items-center justify-between text-sm">
            <Link
              href="/terms"
              className="font-semibold text-sanad-blue hover:text-sanad-navy transition-colors"
            >
              {isAr ? 'اطّلع أيضًا على الشروط والأحكام ←' : 'View Terms & Conditions →'}
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-text-muted hover:text-sanad-navy transition-colors"
            >
              <BackIcon size={16} />
              <span>{isAr ? 'العودة للرئيسية' : 'Back Home'}</span>
            </Link>
          </div>
        </div>
      </section>
    </AppLayout>
  )
}
