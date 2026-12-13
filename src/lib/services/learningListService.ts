// src/lib/services/learningListService.ts
// Shared constants, validation, and DB error guards for Learning List (قائمة التعلم).
import { sanitizeSafeUrl, sanitizeUserText } from '@/lib/utils/sanitize';
import { findCatalogCourseByCode, normalizeCourseCode } from '@/lib/data/courses';

export const LEARNING_CATEGORIES = [
  { key: 'PROGRAMMING', labelAr: 'البرمجة وتطوير التطبيقات', labelEn: 'Programming' },
  { key: 'INFORMATION_SYSTEMS', labelAr: 'نظم المعلومات', labelEn: 'Information Systems' },
  { key: 'BUSINESS_ADMINISTRATION', labelAr: 'إدارة الأعمال', labelEn: 'Business Administration' },
  { key: 'DATA_ANALYSIS', labelAr: 'تحليل البيانات', labelEn: 'Data Analysis' },
  { key: 'SYSTEMS_ANALYSIS', labelAr: 'تحليل وتصميم النظم', labelEn: 'Systems Analysis' },
  { key: 'PROJECT_MANAGEMENT', labelAr: 'إدارة المشروعات', labelEn: 'Project Management' },
  { key: 'DIGITAL_SKILLS', labelAr: 'المهارات الرقمية', labelEn: 'Digital Skills' },
  { key: 'COMMUNICATION_SKILLS', labelAr: 'مهارات التواصل والعمل الجماعي', labelEn: 'Communication Skills' },
] as const;

export const LEARNING_LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'] as const;
export const LEARNING_RESOURCE_TYPES = ['LINK', 'PDF', 'DOCUMENT', 'VIDEO', 'TUTORIAL'] as const;
export const LEARNING_RESOURCE_STATUSES = ['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED'] as const;

export type LearningResourceStatusType = (typeof LEARNING_RESOURCE_STATUSES)[number];
export type LearningResourceTypeValue = (typeof LEARNING_RESOURCE_TYPES)[number];

export function isValidLearningCategory(cat: unknown): cat is string {
  return typeof cat === 'string' && LEARNING_CATEGORIES.some((c) => c.key === cat.trim().toUpperCase());
}

export function isValidLearningLevel(level: unknown): level is string {
  return typeof level === 'string' && (LEARNING_LEVELS as readonly string[]).includes(level.trim().toUpperCase());
}

export function isValidLearningResourceType(rt: unknown): rt is LearningResourceTypeValue {
  return typeof rt === 'string' && (LEARNING_RESOURCE_TYPES as readonly string[]).includes(rt.trim().toUpperCase());
}

export function isMissingTableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { code?: unknown; message?: unknown };
  if (record.code === 'P2021' || record.code === 'P2022') return true;
  const msg = String(record.message ?? '').toLowerCase();
  return msg.includes('does not exist') || msg.includes('relation') || msg.includes('p2021');
}

export function parseLearningResourcePayload(body: Record<string, unknown>) {
  const title = sanitizeUserText(body.title).slice(0, 200).trim();
  const titleEn = typeof body.titleEn === 'string' && body.titleEn.trim()
    ? sanitizeUserText(body.titleEn).slice(0, 200).trim()
    : null;
  const description = sanitizeUserText(body.description).slice(0, 3000).trim();
  const category = typeof body.category === 'string' ? body.category.trim().toUpperCase() : '';
  const learningObjective = typeof body.learningObjective === 'string' && body.learningObjective.trim()
    ? sanitizeUserText(body.learningObjective).slice(0, 1000).trim()
    : null;
  const level = typeof body.level === 'string' && isValidLearningLevel(body.level)
    ? body.level.trim().toUpperCase()
    : 'BEGINNER';
  const durationLabel = typeof body.durationLabel === 'string' && body.durationLabel.trim()
    ? sanitizeUserText(body.durationLabel).slice(0, 80).trim()
    : null;
  const resourceType: LearningResourceTypeValue =
    isValidLearningResourceType(body.resourceType)
      ? (body.resourceType.trim().toUpperCase() as LearningResourceTypeValue)
      : 'LINK';

  const safeUrl = sanitizeSafeUrl(body.resourceUrl);
  if (!title || !description) {
    return { ok: false as const, error: 'عنوان المورد والوصف مطلوبان' };
  }
  if (!isValidLearningCategory(category)) {
    return { ok: false as const, error: 'تصنيف المهارة غير صالح' };
  }
  if (!safeUrl) {
    return { ok: false as const, error: 'رابط المورد أو الملف مطلوب ويجب أن يكون آمناً (http/https أو مسار مرفوع)' };
  }

  let courseCode: string | null = null;
  if (typeof body.courseCode === 'string' && body.courseCode.trim()) {
    const matched = findCatalogCourseByCode(body.courseCode);
    courseCode = matched ? matched.code : normalizeCourseCode(body.courseCode).slice(0, 32);
  }

  const academicOfferingId =
    typeof body.academicOfferingId === 'string' && body.academicOfferingId.trim()
      ? body.academicOfferingId.trim().slice(0, 100)
      : null;

  const projectId =
    typeof body.projectId === 'string' && body.projectId.trim()
      ? body.projectId.trim().slice(0, 100)
      : null;

  // Distinguish clearly between external links and Sanad-hosted files (/api/community/file or vercel blob).
  const isHostedBySanad =
    safeUrl.startsWith('/api/') ||
    safeUrl.includes('.public.blob.vercel-storage.com') ||
    safeUrl.includes('.blob.vercel-storage.com');
  const isExternal = typeof body.isExternal === 'boolean' ? body.isExternal : !isHostedBySanad;

  return {
    ok: true as const,
    data: {
      title,
      titleEn,
      description,
      category,
      learningObjective,
      level,
      durationLabel,
      resourceType,
      resourceUrl: safeUrl,
      isExternal,
      courseCode,
      academicOfferingId,
      projectId,
    },
  };
}
