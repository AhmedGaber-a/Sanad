// src/lib/services/projectAccess.ts
/**
 * Approved Project Visibility & Authorization Service
 * Implements the explicit Elite Synergy business rule:
 * 
 * 1. Course-Linked Projects (academicOfferingId != null):
 *    - Must be published (isPublished == true)
 *    - Only accessible to students actively enrolled in that Academic Offering
 *    - Students not enrolled in that offering receive 403 Forbidden
 * 
 * 2. Public Projects (academicOfferingId == null):
 *    - Must be explicitly marked as PUBLIC (visibility == 'PUBLIC')
 *    - Must be explicitly published (isPublished == true)
 *    - Visible to all authenticated and active STUDENT accounts
 *    - A project must NEVER become public simply because academicOfferingId is null!
 *    - Draft, unpublished, private, or restricted projects must not be exposed.
 * 
 * 3. Instructors:
 *    - Manage projects linked to course offerings assigned to them (academicOffering.instructorId == authUser.id)
 */

import prisma from '@/lib/prisma';

export type ProjectVisibility = 'COURSE_ENROLLED' | 'PUBLIC';

export interface ProjectAccessTarget {
  id: string;
  slug?: string;
  title?: string;
  academicOfferingId?: string | null;
  isPublished?: boolean | null;
  visibility?: ProjectVisibility | string | null;
  forStudents?: string | null;
}

export interface ProjectAuthorizationResult {
  allowed: boolean;
  status: number;
  error?: string;
  reason?: string;
}

/**
 * Checks whether an authenticated student is authorized to discover, access, register for,
 * or submit work to a given project. Always fails closed when fields are missing.
 */
export function isStudentAuthorizedForProject(
  user: { id: string; userRole: string; isVerified?: boolean | null } | null | undefined,
  project: ProjectAccessTarget | null | undefined,
  enrolledOfferingIds: string[] = []
): ProjectAuthorizationResult {
  // Rule 8: Unauthenticated user -> DENY (401)
  if (!user) {
    return {
      allowed: false,
      status: 401,
      error: 'يرجى تسجيل الدخول أولاً للوصول إلى المشروع.',
      reason: 'UNAUTHENTICATED',
    };
  }

  if (!project) {
    return {
      allowed: false,
      status: 404,
      error: 'المشروع غير موجود.',
      reason: 'PROJECT_NOT_FOUND',
    };
  }

  if (user.isVerified === false) {
    return {
      allowed: false,
      status: 403,
      error: 'يرجى تفعيل حسابك الجامعي أولاً.',
      reason: 'ACCOUNT_NOT_VERIFIED',
    };
  }

  // Instructors are governed by instructor course assignment rules, not student enrollment
  if (user.userRole !== 'STUDENT') {
    return {
      allowed: false,
      status: 403,
      error: 'هذه الخدمة مخصصة لحسابات الطلاب فقط.',
      reason: 'ROLE_NOT_STUDENT',
    };
  }

  // ── 1. Course-Linked Projects ───────────────────────────────────────
  if (project.academicOfferingId) {
    // Fail closed: MUST be explicitly published (isPublished === true)
    if (project.isPublished !== true) {
      return {
        allowed: false,
        status: 403,
        error: 'عذراً، هذا المشروع الأكاديمي غير منشور بعد.',
        reason: 'COURSE_PROJECT_UNPUBLISHED',
      };
    }

    // Rule: Only students actively enrolled in this specific offering can access it
    const isEnrolled = enrolledOfferingIds.includes(project.academicOfferingId);
    if (!isEnrolled) {
      return {
        allowed: false,
        status: 403,
        error: 'عذراً، هذا المشروع مخصص للطلاب المسجلين رسمياً في هذا المقرر الدراسي.',
        reason: 'STUDENT_NOT_ENROLLED_IN_OFFERING',
      };
    }

    return { allowed: true, status: 200 };
  }

  // ── 2. Public Projects (academicOfferingId == null) ─────────────────
  // Business Rule: A project must NEVER become public simply because academicOfferingId is null!
  if (project.academicOfferingId === null || project.academicOfferingId === undefined) {
    const isPublished = project.isPublished === true;
    const isPublic = project.visibility === 'PUBLIC';

    // Must be both explicitly published AND explicitly marked as PUBLIC
    if (!isPublished || !isPublic) {
      return {
        allowed: false,
        status: 403,
        error: 'عذراً، هذا المشروع غير متاح للوصول العام للطلاب.',
        reason: !isPublished ? 'UNLINKED_PROJECT_UNPUBLISHED' : 'UNLINKED_PROJECT_RESTRICTED',
      };
    }

    // Authenticated active student with published public project -> ALLOW
    return { allowed: true, status: 200 };
  }

  return {
    allowed: false,
    status: 403,
    error: 'غير مصرح بالوصول لهذا المشروع.',
    reason: 'UNKNOWN_ACCESS_CONDITION',
  };
}

type PrismaDbClient = Pick<typeof prisma, 'academicEnrollment' | 'academicOffering'>;

/**
 * Authorizes a student against a specific project using live DB enrollment verification.
 * Always fails closed.
 */
export async function authorizeStudentForProjectDb(
  user: { id: string; userRole: string; isVerified?: boolean | null } | null | undefined,
  project: ProjectAccessTarget | null | undefined,
  db: PrismaDbClient = prisma
): Promise<ProjectAuthorizationResult> {
  if (!user || !project || user.userRole !== 'STUDENT' || user.isVerified === false) {
    return isStudentAuthorizedForProject(user, project, []);
  }

  if (project.academicOfferingId) {
    if (project.isPublished !== true) {
      return isStudentAuthorizedForProject(user, project, []);
    }
    const enrollment = await db.academicEnrollment.findFirst({
      where: {
        studentId: user.id,
        offeringId: project.academicOfferingId,
        status: 'ENROLLED',
      },
      select: { offeringId: true },
    });
    return isStudentAuthorizedForProject(
      user,
      project,
      enrollment ? [project.academicOfferingId] : []
    );
  }

  return isStudentAuthorizedForProject(user, project, []);
}

/**
 * Returns all AcademicOffering IDs officially assigned to the instructor.
 */
export async function getInstructorOfferingIds(
  instructorId: string,
  db: Pick<typeof prisma, 'academicOffering'> = prisma
): Promise<string[]> {
  const offerings = await db.academicOffering.findMany({
    where: { instructorId },
    select: { id: true },
  });
  return offerings.map((o) => o.id);
}

/**
 * Verifies that an instructor is explicitly assigned to the project's academic offering.
 * Unlinked projects (academicOfferingId == null) are NOT implicitly owned by any instructor.
 */
export async function isInstructorAuthorizedForProject(
  instructorId: string,
  project: { academicOfferingId?: string | null } | null | undefined,
  db: Pick<typeof prisma, 'academicOffering'> = prisma
): Promise<boolean> {
  if (!project?.academicOfferingId) return false;
  const offering = await db.academicOffering.findFirst({
    where: {
      id: project.academicOfferingId,
      instructorId,
    },
    select: { id: true },
  });
  return Boolean(offering);
}
