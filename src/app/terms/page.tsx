'use client'
import React from 'react'
import Link from 'next/link'
import { FileCheck2, Users, GraduationCap, ShieldAlert, ArrowLeft, ArrowRight } from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { SanadLogo } from '@/components/brand/SanadLogo'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { useLanguage } from '@/lib/context/LanguageContext'

export default function TermsPage() {
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const BackIcon = isAr ? ArrowRight : ArrowLeft

  const clauses = isAr
    ? [
        {
          icon: FileCheck2,
          title: '١. نطاق المنصة واستخدامها',
          body: 'تُوفّر منصة سند بيئة رقمية للطلاب وأعضاء هيئة التدريس لإدارة المشروعات العملية المرتبطة بالمقررات وتبادل المهارات والتعاون الأكاديمي. يلتزم المستخدم باستخدام المنصة في الأغراض التعليمية والمهنية المشروعة فقط.',
        },
        {
          icon: Users,
          title: '٢. النزاهة العلمية والتعاون الطلابي',
          body: 'يتحمل كل طالب وكل فريق مسؤولية أصالة الملفات والروابط المرفوعة داخل مساحات العمل والتسليمات، مع الالتزام بالاحترام المتبادل والأمانة العلمية في المجتمع الطلابي وتبادل المهارات.',
        },
        {
          icon: GraduationCap,
          title: '٣. استقلالية التقييم الأكاديمي والمهني',
          body: 'يخضع التقييم الأكاديمي للمشروع حصريًا لتقدير عضو هيئة التدريس وفق معايير المقرر، ولا يُعد تقييم الشركة أو المنصة بديلًا عن اللوائح الأكاديمية للكلية أو المعهد.',
        },
        {
          icon: ShieldAlert,
          title: '٤. أمن الحساب وصلاحيات الوصول',
          body: 'المستخدم مسؤول عن سرية بيانات دخوله وعدم مشاركتها. تحتفظ إدارة المنصة بالحق في تقييد الوصول عند إساءة الاستخدام أو محاولة تجاوز صلاحيات الفرق والمقررات.',
        },
      ]
    : [
        {
          icon: FileCheck2,
          title: '1. Platform Scope & Acceptable Use',
          body: 'Sanad provides a collaborative learning environment for course-aligned practical projects, skill exchange, and peer teamwork. Users agree to use the platform solely for legitimate educational and professional growth.',
        },
        {
          icon: Users,
          title: '2. Academic Integrity & Community Conduct',
          body: 'Students and teams are responsible for the originality and accuracy of submitted deliverables, maintaining respectful conduct across community forums, chats, and skill exchanges.',
        },
        {
          icon: GraduationCap,
          title: '3. Separation of Academic & Professional Evaluations',
          body: 'Academic grades remain solely under the jurisdiction of the course instructor. External professional reviews complement practical learning without altering official academic regulations.',
        },
        {
          icon: ShieldAlert,
          title: '4. Account Security & Access Controls',
          body: 'Users must protect their credentials. Access is scoped by role, enrolled offerings, and team membership; unauthorized access attempts may result in account suspension.',
        },
      ]

  return (
    <AppLayout>
      <section className="bg-sanad-navy text-white py-14 sm:py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <Badge variant="blue" className="mb-3 bg-white/10 text-white ring-white/20">
              {isAr ? 'الضوابط والإرشادات' : 'Guidelines & Terms'}
            </Badge>
            <h1 className="font-kufi text-2xl sm:text-4xl font-extrabold">
              {isAr ? 'الشروط والأحكام — منصة سند' : 'Sanad Terms & Conditions'}
            </h1>
            <p className="text-sm text-slate-300 mt-2">
              {isAr
                ? 'القواعد المنظمة لاستخدام مساحة العمل الأكاديمية والتطبيقية داخل منصة سند.'
                : 'Rules governing academic and practical collaboration across Sanad.'}
            </p>
          </div>
          <SanadLogo variant="dark" size="lg" />
        </div>
      </section>

      <section className="bg-sanad-bg py-12 sm:py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-5">
          {clauses.map((clause) => {
            const Icon = clause.icon
            return (
              <Card key={clause.title} padding="lg">
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-2xl bg-sanad-blue-soft text-sanad-blue flex items-center justify-center shrink-0">
                    <Icon size={22} />
                  </div>
                  <div>
                    <h2 className="font-kufi text-lg font-bold text-sanad-navy mb-2">{clause.title}</h2>
                    <p className="text-sm sm:text-base text-text-body leading-[1.9]">{clause.body}</p>
                  </div>
                </div>
              </Card>
            )
          })}

          <div className="pt-4 flex items-center justify-between text-sm">
            <Link
              href="/privacy"
              className="font-semibold text-sanad-blue hover:text-sanad-navy transition-colors"
            >
              {isAr ? 'سياسة الخصوصية وحماية البيانات ←' : 'Read Privacy Policy →'}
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
