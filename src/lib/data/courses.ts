// src/lib/data/courses.ts
// خطة المقررات الدراسية. كل مقرر بيتحدد بالقسم والفرقة والترم.
// ترتيب المواد في المصفوفة هو ترتيبها في الخطة.
// الحالي: قسم نظم معلومات الأعمال (BIS)، الفرقة الأولى، الترمين.
// الشعب (مين الدكتور وأي طلبة فيها) مش هنا؛ هتتبني لاحقاً في قاعدة البيانات.

export type CourseTerm = 1 | 2;

export type Course = {
  nameAr: string;
  dept: 'BIS';
  year: number;
  term: CourseTerm;
};

export const COURSES: Course[] = [
  // الفرقة الأولى - الترم الأول
  { nameAr: 'مبادئ الاقتصاد', dept: 'BIS', year: 1, term: 1 },
  { nameAr: 'لغة أجنبية 2', dept: 'BIS', year: 1, term: 1 },
  { nameAr: 'مبادئ المحاسبة المالية', dept: 'BIS', year: 1, term: 1 },
  { nameAr: 'مبادئ إدارة الأعمال', dept: 'BIS', year: 1, term: 1 },
  { nameAr: 'مبادئ القانون', dept: 'BIS', year: 1, term: 1 },
  { nameAr: 'الهوية الوطنية وإنجازاتها', dept: 'BIS', year: 1, term: 1 },

  // الفرقة الأولى - الترم الثاني
  { nameAr: 'التفكير الابتكاري', dept: 'BIS', year: 1, term: 2 },
  { nameAr: 'السلوك التنظيمي', dept: 'BIS', year: 1, term: 2 },
  { nameAr: 'طرق ومهارات الاتصال', dept: 'BIS', year: 1, term: 2 },
  { nameAr: 'رياضيات الأعمال', dept: 'BIS', year: 1, term: 2 },
  { nameAr: 'حقوق الإنسان', dept: 'BIS', year: 1, term: 2 },

  // الفرقة الثانية - الترم الأول
  { nameAr: 'مبادئ الاقتصاد الجزئي', dept: 'BIS', year: 2, term: 1 },
  { nameAr: 'إدارة اللوجستيات وسلاسل الإمداد', dept: 'BIS', year: 2, term: 1 },
  { nameAr: 'مبادئ محاسبة التكاليف', dept: 'BIS', year: 2, term: 1 },
  { nameAr: 'مبادئ التسويق', dept: 'BIS', year: 2, term: 1 },
  { nameAr: 'القانون التجاري', dept: 'BIS', year: 2, term: 1 },

  // الفرقة الثانية - الترم الثاني
  { nameAr: 'تحليلات الأعمال', dept: 'BIS', year: 2, term: 2 },
  { nameAr: 'مبادئ المحاسبة الإدارية', dept: 'BIS', year: 2, term: 2 },
  { nameAr: 'لغة أجنبية 2', dept: 'BIS', year: 2, term: 2 },
  { nameAr: 'إدارة الإنتاج والعمليات', dept: 'BIS', year: 2, term: 2 },
  { nameAr: 'مبادئ الإدارة المالية', dept: 'BIS', year: 2, term: 2 },
  { nameAr: 'نظم معلومات إدارية', dept: 'BIS', year: 2, term: 2 },

  // الفرقة الثالثة - الترم الأول
  { nameAr: 'تصميم وتحليل الحاسب الآلي', dept: 'BIS', year: 3, term: 1 },
  { nameAr: 'قواعد بيانات', dept: 'BIS', year: 3, term: 1 },
  { nameAr: 'مبادئ الاقتصاد الكلي', dept: 'BIS', year: 3, term: 1 },
  { nameAr: 'مبادئ الاستثمار', dept: 'BIS', year: 3, term: 1 },
  { nameAr: 'التأمين وإدارة المخاطر', dept: 'BIS', year: 3, term: 1 },
  { nameAr: 'مبادئ نظم المعلومات', dept: 'BIS', year: 3, term: 1 },

  // الفرقة الثالثة - الترم الثاني
  { nameAr: 'ريادة الأعمال والمشروعات الصغيرة', dept: 'BIS', year: 3, term: 2 },
  { nameAr: 'الإدارة الاستراتيجية', dept: 'BIS', year: 3, term: 2 },
  { nameAr: 'تحليل وتصميم نظم معلومات', dept: 'BIS', year: 3, term: 2 },
  { nameAr: 'البنية التحتية لتكنولوجيا المعلومات', dept: 'BIS', year: 3, term: 2 },
  { nameAr: 'إدارة التفاوض', dept: 'BIS', year: 3, term: 2 },
  { nameAr: 'إدارة المؤسسات العامة', dept: 'BIS', year: 3, term: 2 },

  // الفرقة الرابعة - الترم الأول
  { nameAr: 'الأعمال الإلكترونية', dept: 'BIS', year: 4, term: 1 },
  { nameAr: 'الإحصاء التطبيقي', dept: 'BIS', year: 4, term: 1 },
  { nameAr: 'إدارة المخاطر وأمن تكنولوجي', dept: 'BIS', year: 4, term: 1 },
  { nameAr: 'أنظمة معلومات المؤسسات', dept: 'BIS', year: 4, term: 1 },
  { nameAr: 'مبادئ المالية العامة', dept: 'BIS', year: 4, term: 1 },
  { nameAr: 'نظم المعلومات المحاسبية', dept: 'BIS', year: 4, term: 1 },

  // الفرقة الرابعة - الترم الثاني
  { nameAr: 'الأساليب الكمية', dept: 'BIS', year: 4, term: 2 },
  { nameAr: 'تطبيقات في برمجة الحاسب الآلي', dept: 'BIS', year: 4, term: 2 },
  { nameAr: 'دراسة الجدوى', dept: 'BIS', year: 4, term: 2 },
  { nameAr: 'إدارة المشروعات', dept: 'BIS', year: 4, term: 2 },
  { nameAr: 'تحليلات والتنقيب', dept: 'BIS', year: 4, term: 2 },
];
