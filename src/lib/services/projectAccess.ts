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
 * or submit work to a given project.
 */
export function isStudentAuthorizedForProject(
  user: { id: string; userRole: string } | null | undefined,
  project: ProjectAccessTarget,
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
    // Rule: Must be published before students can access it
    if (project.isPublished === false) {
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
