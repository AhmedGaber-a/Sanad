// src/lib/services/doctorScope.ts
// Which students a doctor may see and grade: the verified students of the departments and years
// of the sections that doctor teaches. Nothing else. A doctor with no sections sees no students.
import prisma from '@/lib/prisma';
import { departmentOf } from '@/lib/departments';

export async function doctorStudentIds(doctorId: string): Promise<Set<string>> {
  const sections = await prisma.section.findMany({
    where: { doctorId },
    select: { dept: true, academicYear: true },
  });
  if (sections.length === 0) return new Set();

  const years = Array.from(new Set(sections.map((s) => s.academicYear)));
  const pairs = new Set(sections.map((s) => `${s.dept}|${s.academicYear}`));

  const students = await prisma.user.findMany({
    where: { userRole: 'STUDENT', isVerified: true, academicYear: { in: years } },
    select: { id: true, college: true, academicYear: true },
  });

  const ids = new Set<string>();
  for (const st of students) {
    const dept = departmentOf(st.college);
    if (dept && st.academicYear && pairs.has(`${dept}|${st.academicYear}`)) ids.add(st.id);
  }
  return ids;
}
