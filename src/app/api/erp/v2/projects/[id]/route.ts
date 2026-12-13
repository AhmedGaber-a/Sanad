// src/app/api/erp/v2/projects/[id]/route.ts
// Company ERP (Flutter) project update/publish/re-link endpoint — Part B v2.
//   PATCH /api/erp/v2/projects/[id] -> update details, publish/unpublish, or link/unlink courseCode
// Auth: signed HMAC-SHA256 (server-to-server) or an ERP Staff JWT with ADMIN role.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyErpRequest } from '@/lib/services/erpAuth';
import { resolveCourseCode, resolveCourseOfferingFromInput } from '@/lib/services/academicData';
import { sanitizeUserText } from '@/lib/utils/sanitize';
import { ProjectType, ProjectVisibility } from '@prisma/client';

export const dynamic = 'force-dynamic';

const MAX_TITLE = 200;
const MAX_DESCRIPTION = 5000;
const MAX_DOMAIN = 120;

const projectSelect = {
  id: true,
  title: true,
  description: true,
  type: true,
  domain: true,
  isPublished: true,
  visibility: true,
  academicOfferingId: true,
  academicOffering: {
    select: {
      id: true,
      academicYear: true,
      term: true,
      groupName: true,
      course: {
        select: {
          code: true,
          nameAr: true,
          department: true,
        },
      },
    },
  },
  createdAt: true,
} as const;

type ProjectRow = {
  id: string;
  title: string;
  description: string;
  type: ProjectType;
  domain: string;
  isPublished: boolean;
  visibility: ProjectVisibility;
  academicOfferingId: string | null;
  academicOffering: {
    id: string;
    academicYear: number;
    term: number;
    groupName: string | null;
    course: {
      code: string | null;
      nameAr: string;
      department: string | null;
    };
  } | null;
  createdAt: Date;
};

function serialize(project: ProjectRow) {
  const course = project.academicOffering?.course;
  const courseCode = course
    ? resolveCourseCode(course, project.academicOffering?.academicYear ?? null)
    : null;

  return {
    id: project.id,
    title: project.title,
    description: project.description,
    type: project.type,
    domain: project.domain,
    isPublished: project.isPublished,
    visibility: project.visibility,
    academicOfferingId: project.academicOfferingId,
    courseCode,
    courseName: course?.nameAr ?? null,
    academicYear: project.academicOffering?.academicYear ?? null,
    term: project.academicOffering?.term ?? null,
    groupName: project.academicOffering?.groupName ?? null,
    createdAt: project.createdAt.toISOString(),
  };
}

function canManageProject(role: string, mode: string): boolean {
  if (mode === 'HMAC') return true;
  return role === 'ADMIN';
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const rawBody = await req.text();
  const erp = await verifyErpRequest(req, { allowedModes: ['HMAC', 'STAFF_JWT'], rawBody });
  if (!erp) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canManageProject(erp.role, erp.mode)) {
    return NextResponse.json({ error: 'Forbidden: ADMIN role required' }, { status: 403 });
  }

  let body: Record<string, unknown> = {};
  try {
    body = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const existing = await prisma.project.findUnique({
    where: { id: params.id },
    select: projectSelect,
  });
  if (!existing) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const updateData: {
    title?: string;
    description?: string;
    domain?: string;
    type?: ProjectType;
    isPublished?: boolean;
    visibility?: ProjectVisibility;
    academicOfferingId?: string | null;
  } = {};

  if (body.title !== undefined) {
    const cleanTitle = sanitizeUserText(body.title).slice(0, MAX_TITLE).trim();
    if (!cleanTitle) {
      return NextResponse.json({ error: 'title cannot be empty' }, { status: 400 });
    }
    updateData.title = cleanTitle;
  }

  if (body.description !== undefined) {
    const cleanDesc = sanitizeUserText(body.description).slice(0, MAX_DESCRIPTION).trim();
    if (!cleanDesc) {
      return NextResponse.json({ error: 'description cannot be empty' }, { status: 400 });
    }
    updateData.description = cleanDesc;
  }

  if (body.domain !== undefined) {
    const cleanDomain = sanitizeUserText(body.domain).slice(0, MAX_DOMAIN).trim();
    updateData.domain = cleanDomain || 'Cross-Disciplinary';
  }

  if (body.type !== undefined) {
    const rawType = typeof body.type === 'string' ? body.type.toUpperCase() : '';
    if (rawType !== 'SOLO' && rawType !== 'TEAM') {
      return NextResponse.json({ error: 'type must be SOLO or TEAM' }, { status: 400 });
    }
    updateData.type = rawType === 'TEAM' ? ProjectType.TEAM : ProjectType.SOLO;
  }

  if (body.isPublished !== undefined) {
    if (typeof body.isPublished !== 'boolean') {
      return NextResponse.json({ error: 'isPublished must be a boolean' }, { status: 400 });
    }
    updateData.isPublished = body.isPublished;
  }

  const rawVisibility =
    typeof body.visibility === 'string' ? body.visibility.trim().toUpperCase() : undefined;
  if (
    rawVisibility !== undefined &&
    rawVisibility !== 'PUBLIC' &&
    rawVisibility !== 'COURSE_ENROLLED'
  ) {
    return NextResponse.json(
      { error: 'visibility must be PUBLIC or COURSE_ENROLLED' },
      { status: 400 }
    );
  }

  const rawAcademicOfferingId =
    typeof body.academicOfferingId === 'string' && body.academicOfferingId.trim().length > 0
      ? body.academicOfferingId.trim()
      : null;

  const rawCourseCode =
    typeof body.courseCode === 'string' && body.courseCode.trim().length > 0
      ? body.courseCode.trim()
      : null;

  if (rawVisibility === 'PUBLIC') {
    updateData.visibility = ProjectVisibility.PUBLIC;
    updateData.academicOfferingId = null;
  } else if (rawAcademicOfferingId || rawCourseCode) {
    const optionalYear = Number(body.academicYear);
    const optionalTerm = Number(body.term);
    const resolved = await resolveCourseOfferingFromInput({
      academicOfferingId: rawAcademicOfferingId,
      courseCode: rawCourseCode,
      academicYear:
        Number.isInteger(optionalYear) && optionalYear >= 1 && optionalYear <= 5
          ? optionalYear
          : null,
      term: optionalTerm === 1 || optionalTerm === 2 ? optionalTerm : null,
      groupName: typeof body.groupName === 'string' ? body.groupName.trim() : null,
    });
    if (!resolved.ok) {
      return NextResponse.json({ error: resolved.error }, { status: resolved.status });
    }
    if (!resolved.offering) {
      return NextResponse.json(
        { error: 'لم يتم العثور على المقرر الدراسي المحدد' },
        { status: 400 }
      );
    }
    updateData.academicOfferingId = resolved.offering.id;
    updateData.visibility = ProjectVisibility.COURSE_ENROLLED;
  } else if (rawVisibility === 'COURSE_ENROLLED') {
    if (!existing.academicOfferingId) {
      return NextResponse.json(
        { error: 'يرجى تحديد رقم معرف المادة عند تفعيل نطاق المقرر الدراسي' },
        { status: 400 }
      );
    }
    updateData.visibility = ProjectVisibility.COURSE_ENROLLED;
  }

  const updated = await prisma.project.update({
    where: { id: existing.id },
    data: updateData,
    select: projectSelect,
  });

  const action =
    body.isPublished !== undefined && body.isPublished !== existing.isPublished
      ? updated.isPublished
        ? 'PROJECT_PUBLISH'
        : 'PROJECT_UNPUBLISH'
      : 'PROJECT_UPDATE';

  try {
    await prisma.erpAuditLog.create({
      data: {
        actor: erp.actor,
        action,
        target: updated.id,
        payload: {
          source: 'ERP_V2',
          mode: erp.mode,
          title: updated.title,
          type: updated.type,
          visibility: updated.visibility,
          isPublished: updated.isPublished,
          academicOfferingId: updated.academicOfferingId,
        },
      },
    });
  } catch {
    // ignore audit failures
  }

  return NextResponse.json(serialize(updated));
}
