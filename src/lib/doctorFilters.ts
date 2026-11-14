// src/lib/doctorFilters.ts
// Splits students by department and academic year (فرقة) on the doctor's pages.
// Department comes from User.college through departmentOf(), the same rule the communities use.
import { DEPARTMENTS, departmentOf } from '@/lib/departments';

export type StudentLike = { college: string | null; academicYear: number | null };

/** dept: '' = all departments. year: 0 = all years, -1 = students with no year set. */
export type StudentFilter = { dept: string; year: number };

export const ALL_STUDENTS: StudentFilter = { dept: '', year: 0 };
export const YEARS = [1, 2, 3, 4, 5] as const;
export const YEAR_NAMES = ['', 'الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة'];

export function matchesFilter(s: StudentLike, f: StudentFilter): boolean {
  if (f.dept && departmentOf(s.college) !== f.dept) return false;
  if (f.year === -1) return !s.academicYear;
  if (f.year > 0 && s.academicYear !== f.year) return false;
  return true;
}

/** The four main departments first, then any other faculty found in the data. */
export function departmentOptions(students: StudentLike[]): { key: string; label: string }[] {
  const options: { key: string; label: string }[] = DEPARTMENTS.map((d) => ({ key: d.key, label: d.labelAr }));
  const known = new Set<string>(options.map((o) => o.key));
  for (const s of students) {
    const key = departmentOf(s.college);
    if (key && !known.has(key)) {
      known.add(key);
      options.push({ key, label: (s.college || '').trim() });
    }
  }
  return options;
}
