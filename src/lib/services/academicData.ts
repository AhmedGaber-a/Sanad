// src/lib/services/academicData.ts
/**
 * Academic Data Services (Phase B & C)
 * Normalized academic data management: Faculties, Courses, Offerings, Enrollments, Prerequisites.
 * Preserves provisional vs official data provenance and strict instructor isolation.
 */
import prisma from '@/lib/prisma';
import { AcademicEnrollmentStatus } from '@prisma/client';
import {
  COURSES,
  findCatalogCourseByCode,
  findCatalogCourseCode,
  normalizeCourseCode,
} from '@/lib/data/courses';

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
      code: 'BIS414',
      nameAr: 'أنظمة معلومات المؤسسات',
      nameEn: 'Enterprise Information Systems',
      year: 4,
      term: 1,
      department: 'BIS',
    },
    {
      code: 'BIS323',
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
          },
        });
        results.push(created);
      } else {
        results.push(existing);
      }
    }
    return results;
  } catch (err) {
    console.error('ensureFaculties failed:', err);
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
        code: c.code,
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
    if (!course.code && c.code) {
      await prisma.academicCourse.update({
        where: { id: course.id },
        data: { code: c.code },
      }).catch(() => {});
    }

    // Create course offering assigned to this instructor
    await prisma.academicOffering.upsert({
      where: {
        courseId_academicYear_term_groupName: {
          courseId: course.id,
          academicYear: c.year,
          term: c.term,
          groupName: 'عام',
        },
      },
      create: {
        courseId: course.id,
        academicYear: c.year,
        term: c.term,
        department: c.department,
        facultyId: bisFaculty?.id ?? null,
        groupName: 'عام',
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
          groupName: 'عام',
        },
      },
      create: {
        dept: c.department,
        academicYear: c.year,
        term: c.term,
        courseName: c.nameAr,
        groupName: 'عام',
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
 * (Section-based fallback removed: a doctor sees only students of his own offerings.)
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

/**
 * Returns the canonical course identifier code (رقم معرف المادة),
 * preferring an official DB-stored code and falling back to the curriculum catalog.
 */
export function resolveCourseCode(
  course: { code?: string | null; nameAr?: string | null; department?: string | null } | null | undefined,
  year?: number | null
): string | null {
  if (!course) return null;
  if (typeof course.code === 'string' && course.code.trim()) {
    return course.code.trim().toUpperCase();
  }
  return findCatalogCourseCode(course.nameAr, course.department, year);
}

export interface ErpCourseOfferingItem {
  id: string;
  groupName: string;
  academicYear: number;
  term: number;
  instructorName: string | null;
  isOfficial: boolean;
  projectsCount: number;
  enrollmentsCount: number;
}

export interface ErpCourseDirectoryItem {
  id: string;
  courseCode: string;
  nameAr: string;
  nameEn: string | null;
  department: string;
  academicYear: number | null;
  term: number | null;
  isOfficial: boolean;
  isProvisioned: boolean;
  offerings: ErpCourseOfferingItem[];
}

/**
 * Lists courses & their offerings for the Company ERP selector, combining live database
 * records with the institute curriculum catalog so every course has an identifier code.
 */
export async function listErpCoursesWithOfferings(options?: {
  search?: string;
  department?: string;
}): Promise<ErpCourseDirectoryItem[]> {
  const dbCourses = await prisma.academicCourse.findMany({
    include: {
      offerings: {
        include: {
          instructor: { select: { name: true, fullName: true } },
          _count: { select: { projects: true, enrollments: true } },
        },
        orderBy: [{ academicYear: 'asc' }, { term: 'asc' }, { groupName: 'asc' }],
      },
    },
    orderBy: [{ department: 'asc' }, { nameAr: 'asc' }],
  });

  const items: ErpCourseDirectoryItem[] = [];
  const seenCodes = new Set<string>();

  for (const dbCourse of dbCourses) {
    const firstOff = dbCourse.offerings[0];
    const resolvedCode =
      resolveCourseCode(dbCourse, firstOff?.academicYear ?? null) ||
      `CRS-${dbCourse.id.slice(-6).toUpperCase()}`;
    seenCodes.add(normalizeCourseCode(resolvedCode));

    items.push({
      id: dbCourse.id,
      courseCode: resolvedCode,
      nameAr: dbCourse.nameAr,
      nameEn: dbCourse.nameEn,
      department: dbCourse.department || firstOff?.department || 'BIS',
      academicYear: firstOff?.academicYear ?? null,
      term: firstOff?.term ?? null,
      isOfficial: dbCourse.isOfficial,
      isProvisioned: true,
      offerings: dbCourse.offerings.map((off) => ({
        id: off.id,
        groupName: off.groupName || 'عام',
        academicYear: off.academicYear,
        term: off.term,
        instructorName: off.instructor?.fullName || off.instructor?.name || null,
        isOfficial: off.isOfficial,
        projectsCount: off._count.projects,
        enrollmentsCount: off._count.enrollments,
      })),
    });
  }

  for (const cat of COURSES) {
    if (seenCodes.has(normalizeCourseCode(cat.code))) continue;
    items.push({
      id: `catalog:${cat.code}`,
      courseCode: cat.code,
      nameAr: cat.nameAr,
      nameEn: cat.nameEn ?? null,
      department: cat.dept,
      academicYear: cat.year,
      term: cat.term,
      isOfficial: false,
      isProvisioned: false,
      offerings: [],
    });
  }

  const deptFilter = options?.department?.trim().toUpperCase();
  const q = options?.search?.trim().toLowerCase() || '';

  return items
    .filter((item) => {
      if (deptFilter && deptFilter !== 'ALL' && item.department.toUpperCase() !== deptFilter) {
        return false;
      }
      if (q) {
        const hay = `${item.courseCode} ${item.nameAr} ${item.nameEn || ''} ${item.department}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    })
    .sort((a, b) => a.courseCode.localeCompare(b.courseCode));
}

export type ResolvedOfferingResult =
  | {
      ok: true;
      offering: {
        id: string;
        academicYear: number;
        term: number;
        groupName: string | null;
        course: { id: string; code: string | null; nameAr: string; department: string | null };
      } | null;
    }
  | { ok: false; status: number; error: string };

/**
 * Resolves either an explicit `academicOfferingId` OR a human-readable `courseCode` (رقم معرف المادة)
 * to a real `AcademicOffering` record. Never creates arbitrary unapproved courses.
 */
export async function resolveCourseOfferingFromInput(input: {
  academicOfferingId?: string | null;
  courseCode?: string | null;
  academicYear?: number | null;
  term?: number | null;
  groupName?: string | null;
}): Promise<ResolvedOfferingResult> {
  const offeringId = input.academicOfferingId?.trim() || '';
  const rawCourseCode = input.courseCode?.trim() || '';

  if (offeringId) {
    const offering = await prisma.academicOffering.findUnique({
      where: { id: offeringId },
      select: {
        id: true,
        academicYear: true,
        term: true,
        groupName: true,
        course: { select: { id: true, code: true, nameAr: true, department: true } },
      },
    });
    if (!offering) {
      return { ok: false, status: 400, error: 'academicOfferingId not found' };
    }
    return {
      ok: true,
      offering: {
        ...offering,
        course: {
          ...offering.course,
          code: resolveCourseCode(offering.course, offering.academicYear),
        },
      },
    };
  }

  if (!rawCourseCode) {
    return { ok: true, offering: null };
  }

  const normalizedCode = normalizeCourseCode(rawCourseCode);
  const catalogMatch = findCatalogCourseByCode(rawCourseCode);

  const dbCourses = typeof prisma.academicCourse?.findMany === 'function'
    ? await prisma.academicCourse.findMany({
        include: {
          offerings: {
            orderBy: [{ isOfficial: 'desc' }, { academicYear: 'desc' }, { term: 'asc' }],
          },
        },
      })
    : [];

  let matchedCourse = dbCourses.find((c) => {
    const dbNorm = normalizeCourseCode(c.code);
    if (dbNorm && dbNorm === normalizedCode) return true;
    const candidateYears =
      c.offerings.length > 0
        ? c.offerings.map((o) => o.academicYear)
        : [input.academicYear ?? null];
    for (const yr of candidateYears) {
      const inferred = normalizeCourseCode(findCatalogCourseCode(c.nameAr, c.department, yr));
      if (inferred && inferred === normalizedCode) return true;
    }
    const fallbackNorm = normalizeCourseCode(`CRS-${c.id.slice(-6).toUpperCase()}`);
    return fallbackNorm === normalizedCode;
  });

  if (!matchedCourse && catalogMatch) {
    const acceptedNames = new Set([catalogMatch.nameAr, ...(catalogMatch.aliases ?? [])]);
    matchedCourse = dbCourses.find((c) => {
      if (c.department && c.department.toUpperCase() !== catalogMatch.dept) return false;
      if (!acceptedNames.has(c.nameAr)) return false;
      if (c.offerings.length > 0) {
        return c.offerings.some((o) => o.academicYear === catalogMatch.year);
      }
      return true;
    });
  }

  if (matchedCourse) {
    const canonicalCode =
      matchedCourse.code ||
      catalogMatch?.code ||
      findCatalogCourseCode(
        matchedCourse.nameAr,
        matchedCourse.department,
        input.academicYear ?? matchedCourse.offerings[0]?.academicYear ?? null
      ) ||
      `CRS-${matchedCourse.id.slice(-6).toUpperCase()}`;

    // Backfill missing code on existing DB row safely without changing official flags.
    if (!matchedCourse.code && canonicalCode && typeof prisma.academicCourse.update === 'function') {
      await prisma.academicCourse.update({
        where: { id: matchedCourse.id },
        data: { code: canonicalCode },
      }).catch(() => {});
    }

    const desiredGroup = input.groupName?.trim() || null;
    const chosenOffering =
      matchedCourse.offerings.find((o) => {
        if (input.academicYear && o.academicYear !== input.academicYear) return false;
        if (input.term && o.term !== input.term) return false;
        if (desiredGroup && (o.groupName || 'عام') !== desiredGroup) return false;
        return true;
      }) || matchedCourse.offerings[0];

    if (chosenOffering) {
      return {
        ok: true,
        offering: {
          id: chosenOffering.id,
          academicYear: chosenOffering.academicYear,
          term: chosenOffering.term,
          groupName: chosenOffering.groupName,
          course: {
            id: matchedCourse.id,
            code: canonicalCode,
            nameAr: matchedCourse.nameAr,
            department: matchedCourse.department,
          },
        },
      };
    }

    // Course exists in DB without an offering yet; provision default provisional offering.
    const year = input.academicYear || catalogMatch?.year || 4;
    const term = input.term || catalogMatch?.term || 1;
    const groupName = desiredGroup || 'عام';
    const createdOffering = await prisma.academicOffering.create({
      data: {
        courseId: matchedCourse.id,
        facultyId: matchedCourse.facultyId ?? null,
        department: matchedCourse.department ?? catalogMatch?.dept ?? 'BIS',
        academicYear: year,
        term,
        groupName,
        yearCalendar: '2026-2027',
        isOfficial: false,
        sourceSystem: 'PROVISIONAL',
      },
    });

    return {
      ok: true,
      offering: {
        id: createdOffering.id,
        academicYear: createdOffering.academicYear,
        term: createdOffering.term,
        groupName: createdOffering.groupName,
        course: {
          id: matchedCourse.id,
          code: canonicalCode,
          nameAr: matchedCourse.nameAr,
          department: matchedCourse.department,
        },
      },
    };
  }

  // Course is not in DB yet: only allow verified curriculum catalog courses.
  if (!catalogMatch) {
    return {
      ok: false,
      status: 400,
      error: `رقم معرف المادة (${rawCourseCode}) غير مسجل في الخطة الدراسية أو قاعدة البيانات`,
    };
  }

  const faculty = await prisma.academicFaculty.upsert({
    where: { code: catalogMatch.dept },
    create: {
      code: catalogMatch.dept,
      nameAr: catalogMatch.dept === 'BIS' ? 'نظم معلومات الأعمال' : catalogMatch.dept,
      nameEn: catalogMatch.dept === 'BIS' ? 'Business Information Systems' : catalogMatch.dept,
      isOfficial: false,
    },
    update: {},
  });

  const createdCourse = await prisma.academicCourse.upsert({
    where: {
      nameAr_department: {
        nameAr: catalogMatch.nameAr,
        department: catalogMatch.dept,
      },
    },
    create: {
      code: catalogMatch.code,
      nameAr: catalogMatch.nameAr,
      nameEn: catalogMatch.nameEn ?? null,
      department: catalogMatch.dept,
      facultyId: faculty.id,
      credits: 3,
      isOfficial: false,
      sourceSystem: 'PROVISIONAL',
    },
    update: {
      code: catalogMatch.code,
    },
  });

  const groupName = input.groupName?.trim() || 'عام';
  const createdOffering = await prisma.academicOffering.upsert({
    where: {
      courseId_academicYear_term_groupName: {
        courseId: createdCourse.id,
        academicYear: catalogMatch.year,
        term: catalogMatch.term,
        groupName,
      },
    },
    create: {
      courseId: createdCourse.id,
      facultyId: faculty.id,
      department: catalogMatch.dept,
      academicYear: catalogMatch.year,
      term: catalogMatch.term,
      groupName,
      yearCalendar: '2026-2027',
      isOfficial: false,
      sourceSystem: 'PROVISIONAL',
    },
    update: {},
  });

  return {
    ok: true,
    offering: {
      id: createdOffering.id,
      academicYear: createdOffering.academicYear,
      term: createdOffering.term,
      groupName: createdOffering.groupName,
      course: {
        id: createdCourse.id,
        code: createdCourse.code || catalogMatch.code,
        nameAr: createdCourse.nameAr,
        department: createdCourse.department,
      },
    },
  };
}
