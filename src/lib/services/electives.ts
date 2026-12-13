// src/lib/services/electives.ts
// Business Information System, Year 4, Term 1.
// Two courses are compulsory and are enrolled automatically for every eligible student.
// The student must pick exactly ONE elective from the four options.
import prisma from '@/lib/prisma';
import { resolveCourseCode } from '@/lib/services/academicData';

export const BIS_COLLEGE = 'Business Information System';
export const ELECTIVE_YEAR = 4;
export const ELECTIVE_TERM = 1;
export const ELECTIVE_DEPARTMENT = 'BIS';
export const ELECTIVE_GROUP = 'عام';

// 4 compulsory courses (auto-enrolled) and 2 electives (the student picks one).
export const COMPULSORY_COURSES = [
  'أنظمة معلومات المؤسسات',
  'الأعمال الإلكترونية',
  'الاحصاء التطبيقي',
  'مبادئ المالية العامة',
] as const;
export const ELECTIVE_COURSES = [
  'إدارة مخاطر وأمن تكنولوجيا المعلومات',
  'نظم المعلومات المحاسبية',
] as const;

export class ElectiveError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export function isEligibleStudent(user: { userRole: string; college: string; academicYear: number | null; isVerified?: boolean }) {
  return (
    user.isVerified !== false &&
    user.userRole === 'STUDENT' &&
    user.college === BIS_COLLEGE &&
    user.academicYear === ELECTIVE_YEAR
  );
}

const termWhere = {
  academicYear: ELECTIVE_YEAR,
  term: ELECTIVE_TERM,
  department: ELECTIVE_DEPARTMENT,
  groupName: ELECTIVE_GROUP,
};

export async function getElectiveState(studentId: string) {
  const offerings = await prisma.academicOffering.findMany({
    where: termWhere,
    select: {
      id: true,
      course: { select: { code: true, nameAr: true, nameEn: true, department: true } },
      instructor: { select: { name: true } },
    },
    orderBy: { course: { nameAr: 'asc' } },
  });

  const mine = await prisma.academicEnrollment.findMany({
    where: { studentId, offeringId: { in: offerings.map((o) => o.id) } },
    select: { offeringId: true },
  });
  const mineSet = new Set(mine.map((m) => m.offeringId));

  const shape = (o: (typeof offerings)[number]) => ({
    id: o.id,
    courseCode: resolveCourseCode(o.course, ELECTIVE_YEAR),
    nameAr: o.course.nameAr,
    nameEn: o.course.nameEn,
    doctorName: o.instructor?.name ?? null,
  });

  const compulsory = offerings
    .filter((o) => (COMPULSORY_COURSES as readonly string[]).includes(o.course.nameAr))
    .map(shape);
  const electives = offerings
    .filter((o) => (ELECTIVE_COURSES as readonly string[]).includes(o.course.nameAr))
    .map((o) => ({ ...shape(o), chosen: mineSet.has(o.id) }));

  return {
    compulsory,
    electives,
    chosenElectiveId: electives.find((e) => e.chosen)?.id ?? null,
  };
}

export async function chooseElective(studentId: string, offeringId: string) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const offering = await tx.academicOffering.findFirst({
          where: { id: offeringId, ...termWhere },
          select: { id: true, course: { select: { nameAr: true } } },
        });
        if (!offering) throw new ElectiveError('هذه المادة غير متاحة للاختيار', 404);
        if (!(ELECTIVE_COURSES as readonly string[]).includes(offering.course.nameAr)) {
          throw new ElectiveError('هذه المادة ليست من المواد الاختيارية', 400);
        }

        const already = await tx.academicEnrollment.findFirst({
          where: {
            studentId,
            offering: {
              ...termWhere,
              course: { nameAr: { in: [...ELECTIVE_COURSES] } },
            },
          },
          select: { id: true },
        });
        if (already) throw new ElectiveError('سبق أن اخترت مادة اختيارية لهذا الترم', 409);

        return tx.academicEnrollment.create({
          data: {
            studentId,
            offeringId: offering.id,
            status: 'ENROLLED',
            isOfficial: false,
            sourceSystem: 'MANUAL',
          },
          select: { id: true },
        });
      },
      { isolationLevel: 'Serializable' }
    );
  } catch (err: unknown) {
    if (err instanceof ElectiveError) throw err;
    const code = (err as { code?: string })?.code;
    if (code === 'P2002' || code === 'P2034') {
      throw new ElectiveError('سبق أن اخترت مادة اختيارية لهذا الترم', 409);
    }
    throw err;
  }
}
