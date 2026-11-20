// src/lib/services/academicData.ts
/**
 * Academic Data Services (Phase B & C)
 * Normalized academic data management: Faculties, Courses, Offerings, Enrollments, Prerequisites.
 * Preserves provisional vs official data provenance and strict instructor isolation.
 */
import prisma from '@/lib/prisma';
import { AcademicEnrollmentStatus } from '@prisma/client';

export const KNOWN_FACULTIES = [
  { code: 'CS', nameAr: 'علوم الحاسب', nameEn: 'Computer Science' },
  { code: 'BIS', nameAr: 'نظم معلومات الأعمال', nameEn: 'Business Information Systems' },
  { code: 'BA_EN', nameAr: 'إدارة الأعمال (إنجليزي)', nameEn: 'Business Administration English' },
  { code: 'BA_AR', nameAr: 'إدارة الأعمال (عربي)', nameEn: 'Business Administration Arabic' },
  { code: 'ACC_AR', nameAr: 'المحاسبة والمراجعة (عربي)', nameEn: 'Accounting and Auditing Arabic' },
] as const;

export const KNOWN_PROVISIONAL_INSTRUCTOR = {
  email: 'romany.shafik@fa-hists.edu.eg',
  name: 'د. روماني شفيق',
  fullName: 'Dr. Romany Shafik',
  facultyCode: 'BIS',
  knownCourses: [
    {
      nameAr: 'أنظمة معلومات المؤسسات',
      nameEn: 'Enterprise Information Systems',
      year: 4,
      term: 1,
      department: 'BIS',
    },
    {
      nameAr: 'تحليل وتصميم نظم معلومات',
      nameEn: 'Information Systems Analysis and Design',
      year: 3,
      term: 2,
      department: 'BIS',
    },
  ],
};

/**
 * Initialize or ensure baseline faculties exist without overwriting official records.
 */
export async function ensureFaculties() {
  try {
    const results = [];
    for (const fac of KNOWN_FACULTIES) {
      const existing = await prisma.academicFaculty.findUnique({ where: { code: fac.code } });
      if (!existing) {
        const created = await prisma.academicFaculty.create({
          data: {
            code: fac.code,
            nameAr: fac.nameAr,
            nameEn: fac.nameEn,
            isOfficial: false,
            sourceSystem: 'PROVISIONAL',
          } as any,
        });
        results.push(created);
      } else {
        results.push(existing);
      }
    }
    return results;
  } catch {
    return [];
  }
}

/**
 * Provision or safely reconcile the known temporary instructor with assigned course offerings.
 * Does not overwrite custom passwords if already changed, and flags mustChangePassword for initial creation.
 */
export async function provisionKnownInstructor(temporaryPasswordHash: string) {
  await ensureFaculties();

  const bisFaculty = await prisma.academicFaculty.findUnique({ where: { code: 'BIS' } });

  // 1. Instructor User
  const instructor = await prisma.user.upsert({
    where: { email: KNOWN_PROVISIONAL_INSTRUCTOR.email },
    create: {
      email: KNOWN_PROVISIONAL_INSTRUCTOR.email,
      name: KNOWN_PROVISIONAL_INSTRUCTOR.name,
      fullName: KNOWN_PROVISIONAL_INSTRUCTOR.fullName,
      password: temporaryPasswordHash,
      userRole: 'INSTRUCTOR',
      role: 'Professor',
      college: 'Business Information Systems',
      specialty: 'Business Information Systems (BIS)',
      isVerified: true,
      mustChangePassword: true,
    },
    update: {
      userRole: 'INSTRUCTOR',
      isVerified: true,
    },
  });

  // 2. Ensure known courses and offerings are provisioned
  for (const c of KNOWN_PROVISIONAL_INSTRUCTOR.knownCourses) {
    const course = await prisma.academicCourse.upsert({
      where: {
        nameAr_department: {
          nameAr: c.nameAr,
          department: c.department,
        },
      },
      create: {
        nameAr: c.nameAr,
        nameEn: c.nameEn,
        department: c.department,
        facultyId: bisFaculty?.id ?? null,
        credits: 3,
        isOfficial: false,
        sourceSystem: 'PROVISIONAL',
      },
      update: {
        nameEn: c.nameEn,
      },
    });

    // Create course offering assigned to this instructor
    await prisma.academicOffering.upsert({
      where: {
        courseId_academicYear_term_groupName: {
          courseId: course.id,
          academicYear: c.year,
          term: c.term,
          groupName: 'شعبة 1',
        },
      },
      create: {
        courseId: course.id,
        academicYear: c.year,
        term: c.term,
        department: c.department,
        facultyId: bisFaculty?.id ?? null,
        groupName: 'شعبة 1',
        instructorId: instructor.id,
        yearCalendar: '2026-2027',
        isOfficial: false,
        sourceSystem: 'PROVISIONAL',
      },
      update: {
        instructorId: instructor.id,
        department: c.department,
        facultyId: bisFaculty?.id ?? null,
      },
    });

    // Keep legacy Section table synced for backwards compatibility
    await prisma.section.upsert({
      where: {
        dept_academicYear_term_courseName_groupName: {
          dept: c.department,
          academicYear: c.year,
          term: c.term,
          courseName: c.nameAr,
          groupName: 'شعبة 1',
        },
      },
      create: {
        dept: c.department,
        academicYear: c.year,
        term: c.term,
        courseName: c.nameAr,
        groupName: 'شعبة 1',
        doctorId: instructor.id,
      },
      update: {
        doctorId: instructor.id,
      },
    });
  }

  return instructor;
}

/**
 * Fetch all Course Offerings assigned to an instructor.
 * Strict isolation: instructors only see their assigned offerings.
 * Safely handles unmigrated or unavailable database tables with graceful fallback.
 */
export async function getInstructorOfferings(instructorId: string) {
  try {
    return await prisma.academicOffering.findMany({
      where: { instructorId },
      include: {
        faculty: true,
        course: {
          include: {
            faculty: true,
          },
        },
        enrollments: {
          select: {
            id: true,
            status: true,
            studentId: true,
          },
        },
        projects: {
          select: {
            id: true,
            title: true,
            slug: true,
          },
        },
      },
      orderBy: [
        { academicYear: 'asc' },
        { term: 'asc' },
      ],
    });
  } catch {
    return [];
  }
}

/**
 * Get all authorized student IDs that this instructor may access.
 * Scoped strictly to:
 * 1. Students enrolled in the instructor's assigned course offerings.
 * 2. Transitional fallback: students in the instructor's assigned sections.
 * Returns an empty set if the instructor has no assigned offerings or sections.
 * Protected with graceful error handling so pending cloud migrations never cause runtime crashes.
 */
export async function getAuthorizedStudentIdsForInstructor(instructorId: string): Promise<Set<string>> {
  const studentIds = new Set<string>();

  // 1. Direct enrollments in instructor's course offerings
  try {
    const offerings = await prisma.academicOffering.findMany({
      where: { instructorId },
      select: {
        enrollments: {
          where: {
            status: { in: ['ENROLLED', 'COMPLETED', 'PASSED'] },
          },
          select: { studentId: true },
        },
      },
    });

    for (const off of offerings) {
      for (const enr of off.enrollments) {
        studentIds.add(enr.studentId);
      }
    }
  } catch {
    // AcademicOffering table not yet available or query failed; proceed to transitional fallback
  }

  // 2. Transitional support for existing sections (while official enrollments are synchronizing)
  try {
    const sections = await prisma.section.findMany({
      where: { doctorId: instructorId },
      select: { dept: true, academicYear: true },
    });

    if (sections.length > 0) {
      const years = Array.from(new Set(sections.map((s) => s.academicYear)));
      const deptYearPairs = new Set(sections.map((s) => `${s.dept}|${s.academicYear}`));

      const sectionStudents = await prisma.user.findMany({
        where: {
          userRole: 'STUDENT',
          isVerified: true,
          academicYear: { in: years },
        },
        select: { id: true, college: true, academicYear: true },
      });

      const { departmentOf } = await import('@/lib/departments');
      for (const st of sectionStudents) {
        const dept = departmentOf(st.college);
        if (dept && st.academicYear && deptYearPairs.has(`${dept}|${st.academicYear}`)) {
          studentIds.add(st.id);
        }
      }
    }
  } catch {
    // Section table not yet available or query failed
  }

  return studentIds;
}

/**
 * Prerequisite Check (DEACTIVATED / OUT OF SCOPE):
 * Per Elite Synergy Project Scope Alignment (Section 3):
 * Elite Synergy is a practical project, collaboration, and evaluation platform, NOT a University SIS.
 * University course prerequisite enforcement, academic promotion, GPA, and pass/fail calculations
 * belong exclusively to the sovereign college administration and are OUT OF SCOPE.
 *
 * Prerequisite enforcement is disabled across all active project workflows so students are never
 * artificially blocked from practical learning opportunities.
 */
export async function verifyCoursePrerequisites(studentId: string, courseId: string): Promise<{
  allowed: boolean;
  missingPrerequisites?: { id: string; nameAr: string; minimumGrade: number }[];
}> {
  // Prerequisite blocking is strictly deactivated in active platform workflows
  return { allowed: true };
}
