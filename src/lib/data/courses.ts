// src/lib/data/courses.ts
// خطة المقررات الدراسية. كل مقرر له رقم معرف فريد (code) ويتحدد بالقسم والفرقة والترم.
// ترتيب المواد في المصفوفة هو ترتيبها في الخطة.

export type CourseTerm = 1 | 2;

export type Course = {
  code: string;
  nameAr: string;
  nameEn?: string;
  aliases?: readonly string[];
  dept: 'BIS';
  year: number;
  term: CourseTerm;
};

export const COURSES: Course[] = [
  // الفرقة الأولى - الترم الأول
  { code: 'BIS111', nameAr: 'مبادئ الاقتصاد', nameEn: 'Principles of Economics', dept: 'BIS', year: 1, term: 1 },
  { code: 'BIS112', nameAr: 'لغة أجنبية 1', nameEn: 'Foreign Language 1', aliases: ['لغة أجنبية 2'], dept: 'BIS', year: 1, term: 1 },
  { code: 'BIS113', nameAr: 'مبادئ المحاسبة المالية', nameEn: 'Principles of Financial Accounting', dept: 'BIS', year: 1, term: 1 },
  { code: 'BIS114', nameAr: 'مبادئ إدارة الأعمال', nameEn: 'Principles of Business Administration', dept: 'BIS', year: 1, term: 1 },
  { code: 'BIS115', nameAr: 'مبادئ القانون', nameEn: 'Principles of Law', dept: 'BIS', year: 1, term: 1 },
  { code: 'BIS116', nameAr: 'الهوية الوطنية وإنجازاتها', nameEn: 'National Identity & Achievements', dept: 'BIS', year: 1, term: 1 },

  // الفرقة الأولى - الترم الثاني
  { code: 'BIS121', nameAr: 'التفكير الابتكاري', nameEn: 'Innovative Thinking', dept: 'BIS', year: 1, term: 2 },
  { code: 'BIS122', nameAr: 'السلوك التنظيمي', nameEn: 'Organizational Behavior', dept: 'BIS', year: 1, term: 2 },
  { code: 'BIS123', nameAr: 'طرق ومهارات الاتصال', nameEn: 'Communication Methods & Skills', dept: 'BIS', year: 1, term: 2 },
  { code: 'BIS124', nameAr: 'رياضيات الأعمال', nameEn: 'Business Mathematics', dept: 'BIS', year: 1, term: 2 },
  { code: 'BIS125', nameAr: 'حقوق الإنسان', nameEn: 'Human Rights', dept: 'BIS', year: 1, term: 2 },

  // الفرقة الثانية - الترم الأول
  { code: 'BIS211', nameAr: 'مبادئ الاقتصاد الجزئي', nameEn: 'Principles of Microeconomics', dept: 'BIS', year: 2, term: 1 },
  { code: 'BIS212', nameAr: 'إدارة اللوجستيات وسلاسل الإمداد', nameEn: 'Logistics & Supply Chain Management', dept: 'BIS', year: 2, term: 1 },
  { code: 'BIS213', nameAr: 'مبادئ محاسبة التكاليف', nameEn: 'Principles of Cost Accounting', dept: 'BIS', year: 2, term: 1 },
  { code: 'BIS214', nameAr: 'مبادئ التسويق', nameEn: 'Principles of Marketing', dept: 'BIS', year: 2, term: 1 },
  { code: 'BIS215', nameAr: 'القانون التجاري', nameEn: 'Commercial Law', dept: 'BIS', year: 2, term: 1 },

  // الفرقة الثانية - الترم الثاني
  { code: 'BIS221', nameAr: 'تحليلات الأعمال', nameEn: 'Business Analytics', dept: 'BIS', year: 2, term: 2 },
  { code: 'BIS222', nameAr: 'مبادئ المحاسبة الإدارية', nameEn: 'Principles of Managerial Accounting', dept: 'BIS', year: 2, term: 2 },
  { code: 'BIS223', nameAr: 'لغة أجنبية 2', nameEn: 'Foreign Language 2', dept: 'BIS', year: 2, term: 2 },
  { code: 'BIS224', nameAr: 'إدارة الإنتاج والعمليات', nameEn: 'Production & Operations Management', dept: 'BIS', year: 2, term: 2 },
  { code: 'BIS225', nameAr: 'مبادئ الإدارة المالية', nameEn: 'Principles of Financial Management', dept: 'BIS', year: 2, term: 2 },
  { code: 'BIS226', nameAr: 'نظم معلومات إدارية', nameEn: 'Management Information Systems', dept: 'BIS', year: 2, term: 2 },

  // الفرقة الثالثة - الترم الأول
  { code: 'BIS311', nameAr: 'تصميم وتحليل الحاسب الآلي', nameEn: 'Computer Design & Analysis', dept: 'BIS', year: 3, term: 1 },
  { code: 'BIS312', nameAr: 'قواعد بيانات', nameEn: 'Databases', dept: 'BIS', year: 3, term: 1 },
  { code: 'BIS313', nameAr: 'مبادئ الاقتصاد الكلي', nameEn: 'Principles of Macroeconomics', dept: 'BIS', year: 3, term: 1 },
  { code: 'BIS314', nameAr: 'مبادئ الاستثمار', nameEn: 'Principles of Investment', dept: 'BIS', year: 3, term: 1 },
  { code: 'BIS315', nameAr: 'التأمين وإدارة المخاطر', nameEn: 'Insurance & Risk Management', dept: 'BIS', year: 3, term: 1 },
  { code: 'BIS316', nameAr: 'مبادئ نظم المعلومات', nameEn: 'Principles of Information Systems', dept: 'BIS', year: 3, term: 1 },

  // الفرقة الثالثة - الترم الثاني
  { code: 'BIS321', nameAr: 'ريادة الأعمال والمشروعات الصغيرة', nameEn: 'Entrepreneurship & Small Enterprises', dept: 'BIS', year: 3, term: 2 },
  { code: 'BIS322', nameAr: 'الإدارة الاستراتيجية', nameEn: 'Strategic Management', dept: 'BIS', year: 3, term: 2 },
  { code: 'BIS323', nameAr: 'تحليل وتصميم نظم معلومات', nameEn: 'Information Systems Analysis and Design', dept: 'BIS', year: 3, term: 2 },
  { code: 'BIS324', nameAr: 'البنية التحتية لتكنولوجيا المعلومات', nameEn: 'IT Infrastructure', dept: 'BIS', year: 3, term: 2 },
  { code: 'BIS325', nameAr: 'إدارة التفاوض', nameEn: 'Negotiation Management', dept: 'BIS', year: 3, term: 2 },
  { code: 'BIS326', nameAr: 'إدارة المؤسسات العامة', nameEn: 'Public Institutions Management', dept: 'BIS', year: 3, term: 2 },

  // الفرقة الرابعة - الترم الأول
  { code: 'BIS411', nameAr: 'الأعمال الإلكترونية', nameEn: 'Electronic Business', dept: 'BIS', year: 4, term: 1 },
  { code: 'BIS412', nameAr: 'الإحصاء التطبيقي', nameEn: 'Applied Statistics', aliases: ['الاحصاء التطبيقي'], dept: 'BIS', year: 4, term: 1 },
  {
    code: 'BIS413',
    nameAr: 'إدارة المخاطر وأمن تكنولوجي',
    nameEn: 'IT Risk Management & Security',
    aliases: ['إدارة مخاطر وأمن تكنولوجيا المعلومات'],
    dept: 'BIS',
    year: 4,
    term: 1,
  },
  { code: 'BIS414', nameAr: 'أنظمة معلومات المؤسسات', nameEn: 'Enterprise Information Systems', dept: 'BIS', year: 4, term: 1 },
  { code: 'BIS415', nameAr: 'مبادئ المالية العامة', nameEn: 'Principles of Public Finance', dept: 'BIS', year: 4, term: 1 },
  { code: 'BIS416', nameAr: 'نظم المعلومات المحاسبية', nameEn: 'Accounting Information Systems', dept: 'BIS', year: 4, term: 1 },

  // الفرقة الرابعة - الترم الثاني
  { code: 'BIS421', nameAr: 'الأساليب الكمية', nameEn: 'Quantitative Methods', dept: 'BIS', year: 4, term: 2 },
  { code: 'BIS422', nameAr: 'تطبيقات في برمجة الحاسب الآلي', nameEn: 'Computer Programming Applications', dept: 'BIS', year: 4, term: 2 },
  { code: 'BIS423', nameAr: 'دراسة الجدوى', nameEn: 'Feasibility Studies', dept: 'BIS', year: 4, term: 2 },
  { code: 'BIS424', nameAr: 'إدارة المشروعات', nameEn: 'Project Management', dept: 'BIS', year: 4, term: 2 },
  { code: 'BIS425', nameAr: 'تحليلات والتنقيب', nameEn: 'Data Analytics & Mining', dept: 'BIS', year: 4, term: 2 },
];

/** Normalizes a course identifier code (e.g. "bis-414" or "414" -> "BIS414"). */
export function normalizeCourseCode(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/[\s_-]+/g, '');
}

/** Finds a curriculum course by its identifier code (supports exact "BIS414" or shorthand "414"). */
export function findCatalogCourseByCode(rawCode: string | null | undefined): Course | null {
  const norm = normalizeCourseCode(rawCode);
  if (!norm) return null;

  const exact = COURSES.find((c) => normalizeCourseCode(c.code) === norm);
  if (exact) return exact;

  // Allow numeric shorthand (e.g. "414" -> "BIS414") when unambiguous.
  if (/^\d{3}$/.test(norm)) {
    const matches = COURSES.filter((c) => c.code.endsWith(norm));
    if (matches.length === 1) return matches[0];
  }

  return null;
}

function normalizeArabicCourseName(name: string): string {
  return name
    .trim()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');
}

/** Looks up a course identifier code by Arabic name (and optional department/year). */
export function findCatalogCourseCode(
  nameAr: string | null | undefined,
  department?: string | null,
  year?: number | null
): string | null {
  if (!nameAr || typeof nameAr !== 'string') return null;
  const target = normalizeArabicCourseName(nameAr);
  if (!target) return null;
  const deptUpper = department?.trim().toUpperCase();

  const matchesScope = (c: Course) => {
    if (deptUpper && c.dept !== deptUpper) return false;
    if (year && c.year !== year) return false;
    return true;
  };

  // Pass 1: exact primary Arabic name match (disambiguates BIS112 vs BIS223 deterministically)
  const exactMatches = COURSES.filter(
    (c) => matchesScope(c) && normalizeArabicCourseName(c.nameAr) === target
  );
  if (exactMatches.length > 0) return exactMatches[0].code;

  // Pass 2: alias matches within the requested department/year scope
  const aliasMatches = COURSES.filter(
    (c) =>
      matchesScope(c) &&
      (c.aliases ?? []).some((a) => normalizeArabicCourseName(a) === target)
  );
  if (aliasMatches.length > 0) return aliasMatches[0].code;

  // Fallback without year filter only if year yielded no match at all
  if (year) {
    return findCatalogCourseCode(nameAr, department, null);
  }
  return null;
}
