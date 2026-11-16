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
];
