// src/components/home/CommunitySection.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import {
  MessageSquareText,
  ThumbsUp,
  MessagesSquare,
  ShieldAlert,
  ArrowLeft,
  ArrowRight,
  Users,
} from 'lucide-react'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Button } from '@/components/ui/Button'
import { useLanguage } from '@/lib/context/LanguageContext'

/**
 * Homepage section showcasing the Sanad Student Community (المجتمع الطلابي)
 * without fake engagement numbers or copy-pasted third-party logos.
 */
export function CommunitySection() {
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight

  const HIGHLIGHTS = [
    {
      icon: MessageSquareText,
      title: isAr ? 'منشورات ونقاشات تعليمية' : 'Posts & Academic Discussions',
      desc: isAr
        ? 'اطرح أسئلة المقررات وشارك الصور والملفات والتجارب العملية مع زملائك.'
        : 'Ask course questions and share snapshots, attachments, and project lessons with peers.',
    },
    {
      icon: MessagesSquare,
      title: isAr ? 'تعليقات وردود مترابطة' : 'Threaded Comments & Replies',
      desc: isAr
        ? 'تفاعل مع كل منشور بتعليقات وردود منظمة، مع إمكانية التعديل والحذف الموثوق لمحتواك.'
        : 'Engage through threaded replies with inline editing, safe deletion, and clear ownership.',
    },
    {
      icon: ThumbsUp,
      title: isAr ? 'بناء الثقة وتبادل المعرفة' : 'Peer Support & Recognition',
      desc: isAr
        ? 'تفاعل فعلي بين الطلاب والأقسام المختلفة لمتابعة الأسئلة المتداولة والفرص التعاونية.'
        : 'Meaningful cross-department interaction connecting questions with practical insights.',
    },
    {
      icon: ShieldAlert,
      title: isAr ? 'إدارة وصلاحيات وإشعارات حقيقية' : 'Moderation & Real Notifications',
      desc: isAr
        ? 'نظام صلاحيات يضمن حماية محتوى كل مستخدم مع إشعارات فورية للتفاعلات والإبلاغ عن المخالفات.'
        : 'Strict author ownership checks, content reporting, and authentic activity notifications.',
    },
  ]

  return (
    <section className="py-16 md:py-20 bg-sanad-blue-soft/65 border-b border-sanad-silver">
      <div className="section-container space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <SectionHeader
            label={isAr ? 'المجتمع الطلابي — Community' : 'Student Community'}
            title={
              isAr
                ? 'مساحة اجتماعية تعليمية للتبادل والنقاش بين الطلاب'
                : 'An Interactive Educational Community Built for Real Collaboration'
            }
            subtitle={
              isAr
                ? 'تجربة تفاعل اجتماعية مألوفة وسريعة الاستجابة تحافظ على الهوية الأكاديمية لسند وتصل الطلاب ببعضهم عبر التخصصات.'
                : 'A familiar, responsive social feed preserving Sanad’s calm academic focus across every department.'
            }
          />
          <div className="shrink-0">
            <Link href="/community">
              <Button variant="accent" size="lg">
                <Users size={18} />
                <span>{isAr ? 'ادخل إلى المجتمع الطلابي' : 'Open Student Community'}</span>
                <ArrowIcon size={16} />
              </Button>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.title}
                className="bg-white rounded-2xl border border-sanad-silver p-5 sm:p-6 shadow-sanad space-y-3 min-w-0"
              >
                <div className="w-10 h-10 rounded-xl bg-sanad-orange-soft border border-sanad-orange/25 text-[#A95724] flex items-center justify-center">
                  <Icon size={19} strokeWidth={1.8} />
                </div>
                <h3 className="heading-card text-[15px]">{item.title}</h3>
                <p className="text-xs sm:text-sm text-text-body leading-relaxed">{item.desc}</p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
