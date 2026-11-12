// src/app/resources/page.tsx
'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import {
  BookOpen, Search, Download, FileText, Filter,
  Sparkles, CheckCircle2, Star, Layers, Calendar, ArrowRight
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { useLanguage } from '@/lib/context/LanguageContext';
import { Button } from '@/components/ui/Button';

interface AcademicResource {
  id: string;
  title: string;
  titleEn: string;
  department: 'CS' | 'BIS' | 'Accounting';
  departmentName: string;
  level: number;
  category: 'lecture' | 'exam' | 'summary' | 'cheat_sheet';
  categoryLabel: string;
  course: string;
  size: string;
  downloads: number;
  rating: number;
  format: 'PDF' | 'ZIP' | 'DOCX';
  downloadUrl: string;
}

const RESOURCES: AcademicResource[] = [
  {
    id: 'res-1',
    title: 'ملخص شامل في هندسة السحابة والنظم الموزعة',
    titleEn: 'Comprehensive Cloud & Distributed Systems Guide',
    department: 'CS',
    departmentName: 'Computer Science',
    level: 4,
    category: 'summary',
    categoryLabel: 'ملخص معتمد',
    course: 'Cloud Computing & Distributed Systems',
    size: '4.8 MB',
    downloads: 342,
    rating: 4.9,
    format: 'PDF',
    downloadUrl: '#',
  },
  {
    id: 'res-2',
    title: 'تطبيقات عملية ونماذج امتحانات نظم الـ ERP وسلاسل الإمداد',
    titleEn: 'Applied ERP & Supply Chain Management Practice Exams',
    department: 'BIS',
    departmentName: 'Business Information Systems',
    level: 4,
    category: 'exam',
    categoryLabel: 'نماذج امتحانات',
    course: 'Enterprise Resource Planning (ERP)',
    size: '3.2 MB',
    downloads: 289,
    rating: 4.8,
    format: 'PDF',
    downloadUrl: '#',
  },
  {
    id: 'res-3',
    title: 'دليل نمذجة البيانات المالية والمحاسبة الإدارية الحديثة',
    titleEn: 'Financial Modeling & Modern Managerial Accounting Handbook',
    department: 'Accounting',
    departmentName: 'Accounting & Auditing',
    level: 3,
    category: 'summary',
    categoryLabel: 'مرجع ودليل',
    course: 'Managerial Accounting & Financial Analysis',
    size: '5.1 MB',
    downloads: 215,
    rating: 4.7,
    format: 'PDF',
    downloadUrl: '#',
  },
  {
    id: 'res-4',
    title: 'ورقة مفاهيم وخوارزميات هياكل البيانات المتقدمة',
    titleEn: 'Advanced Data Structures & Algorithms Cheat Sheet',
    department: 'CS',
    departmentName: 'Computer Science',
    level: 3,
    category: 'cheat_sheet',
    categoryLabel: 'ورقة مراجعة سريعة',
    course: 'Data Structures & Algorithms',
    size: '1.4 MB',
    downloads: 512,
    rating: 5.0,
    format: 'PDF',
    downloadUrl: '#',
  },
  {
    id: 'res-5',
    title: 'حالات دراسية في تحليل وتصميم النظم والتحول الرقمي',
    titleEn: 'Systems Analysis & Digital Transformation Case Studies',
    department: 'BIS',
    departmentName: 'Business Information Systems',
    level: 3,
    category: 'lecture',
    categoryLabel: 'محاضرات وتطبيقات',
    course: 'Systems Analysis & Design',
    size: '6.5 MB',
    downloads: 198,
    rating: 4.8,
    format: 'PDF',
    downloadUrl: '#',
  },
  {
    id: 'res-6',
    title: 'المعايير المحاسبية الدولية IFRS وأسس المراجعة الإلكترونية',
    titleEn: 'IFRS Standards & Computerized Auditing Principles',
    department: 'Accounting',
    departmentName: 'Accounting & Auditing',
    level: 4,
    category: 'lecture',
    categoryLabel: 'محاضرات أكاديمية',
    course: 'Computerized Auditing Systems',
    size: '3.9 MB',
    downloads: 176,
    rating: 4.6,
    format: 'PDF',
    downloadUrl: '#',
  },
];

export default function AcademicResourcesPage() {
  const { lang } = useLanguage();
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState<'ALL' | 'CS' | 'BIS' | 'Accounting'>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | 'summary' | 'exam' | 'lecture' | 'cheat_sheet'>('ALL');
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  const filtered = RESOURCES.filter((res) => {
    const matchesDept = selectedDept === 'ALL' || res.department === selectedDept;
    const matchesCat = selectedCategory === 'ALL' || res.category === selectedCategory;
    const q = search.toLowerCase().trim();
    const matchesQuery =
      !q ||
      res.title.toLowerCase().includes(q) ||
      res.titleEn.toLowerCase().includes(q) ||
      res.course.toLowerCase().includes(q);
    return matchesDept && matchesCat && matchesQuery;
  });

  const handleFakeDownload = (resId: string, title: string) => {
    setDownloadSuccess(lang === 'ar' ? `جاري تحميل: ${title}` : `Downloading: ${title}`);
    setTimeout(() => setDownloadSuccess(null), 3000);
  };

  return (
    <AppLayout>
      <div className="bg-bg-cream min-h-screen pb-16">
        {/* Hero Header */}
        <div className="bg-gradient-to-br from-brand-navy via-brand-blue to-brand-navy text-white py-14 md:py-18">
          <div className="section-container text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 bg-white/10 text-orange-300 text-xs font-bold px-4 py-1.5 rounded-full mb-4 border border-white/10 shadow-sm">
              <Sparkles size={14} />
              <span>{lang === 'ar' ? 'المكتبة الأكاديمية والملازم الدراسية' : 'Student Study Vault & Academic Resources'}</span>
            </div>
            <h1 className="text-3xl md:text-5xl font-black mb-4 leading-tight">
              {lang === 'ar' ? 'مستودع الموارد والملخصات المعتمدة' : 'Verified Academic Study Hub'}
            </h1>
            <p className="text-blue-100 text-sm md:text-base leading-relaxed mb-8">
              {lang === 'ar'
                ? 'ملخصات دراسية شاملة، نماذج امتحانات سابقة، وأوراق مراجعة سريعة لجميع تخصصات الكلية (CS, BIS, Accounting) مجاناً لكل الطلاب.'
                : 'Verified study notes, past exams, and cheat sheets across CS, BIS, and Accounting departments.'}
            </p>

            {/* Search Bar */}
            <div className="relative max-w-xl mx-auto">
              <input
                type="text"
                placeholder={lang === 'ar' ? 'ابحث باسم المادة، المقرر، أو الموضوع الأكاديمي...' : 'Search by course name, topic, or subject...'}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full ps-12 pe-4 py-3.5 rounded-2xl bg-white text-gray-800 text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-orange shadow-lg"
              />
              <Search size={20} className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-400" />
            </div>
          </div>
        </div>

        {/* Global Toast */}
        {downloadSuccess && (
          <div className="section-container mt-4">
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3.5 rounded-2xl text-xs md:text-sm font-bold flex items-center gap-2 shadow-xs animate-in fade-in">
              <CheckCircle2 size={16} className="text-emerald-600" />
              <span>{downloadSuccess}</span>
            </div>
          </div>
        )}

        {/* Content Section */}
        <div className="section-container py-10">
          {/* Department Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2 mb-6">
            {[
              { id: 'ALL' as const, label: lang === 'ar' ? 'جميع الأقسام' : 'All Departments' },
              { id: 'CS' as const, label: lang === 'ar' ? 'علوم الحاسب (CS)' : 'Computer Science' },
              { id: 'BIS' as const, label: lang === 'ar' ? 'نظم معلومات الأعمال (BIS)' : 'Business Info Systems' },
              { id: 'Accounting' as const, label: lang === 'ar' ? 'قسم المحاسبة' : 'Accounting' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSelectedDept(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs md:text-sm font-bold transition-all ${
                  selectedDept === tab.id
                    ? 'bg-brand-orange text-white shadow-sm scale-105'
                    : 'bg-white text-text-body hover:bg-orange-50 border border-gray-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Results Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm flex flex-col justify-between hover:shadow-md hover:-translate-y-1 transition-all duration-200"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-orange-50 text-brand-orange border border-orange-100">
                      {item.categoryLabel}
                    </span>
                    <span className="text-xs font-mono text-gray-400 font-semibold">
                      {item.format} • {item.size}
                    </span>
                  </div>

                  <h3 className="font-extrabold text-base md:text-lg text-text-primary mb-2 leading-snug">
                    {lang === 'ar' ? item.title : item.titleEn}
                  </h3>

                  <p className="text-xs text-text-muted mb-4 font-medium flex items-center gap-1.5">
                    <BookOpen size={14} className="text-brand-teal" />
                    <span>{item.course}</span>
                  </p>
                </div>

                <div className="pt-4 border-t border-gray-100 flex items-center justify-between mt-4">
                  <div className="flex items-center gap-1 text-amber-500 text-xs font-bold font-mono">
                    <Star size={14} className="fill-current" />
                    <span>{item.rating}</span>
                    <span className="text-gray-400 font-normal">({item.downloads})</span>
                  </div>

                  <button
                    onClick={() => handleFakeDownload(item.id, lang === 'ar' ? item.title : item.titleEn)}
                    className="flex items-center gap-1.5 bg-brand-navy hover:bg-brand-navy/90 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors"
                  >
                    <Download size={14} />
                    <span>{lang === 'ar' ? 'تحميل الملخص' : 'Download'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {filtered.length === 0 && (
            <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 max-w-lg mx-auto shadow-sm">
              <div className="w-16 h-16 bg-orange-50 text-brand-orange rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Search size={28} />
              </div>
              <h3 className="text-lg font-bold text-text-primary mb-1">
                {lang === 'ar' ? 'لا توجد موارد مطابقة للبحث' : 'No resources match your filter'}
              </h3>
              <p className="text-xs text-text-muted">
                {lang === 'ar' ? 'جرب البحث بكلمات مختلفة أو اختيار قسم آخر.' : 'Try adjusting your search query or selecting a different department.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
