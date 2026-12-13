// src/app/api/erp/v2/projects/route.ts
// Company ERP (Flutter) project bridge — Part B v2.
//   GET  /api/erp/v2/projects  -> { items: [project, ...] }
//   POST /api/erp/v2/projects  -> created project object (links by academicOfferingId OR courseCode)
// Auth: signed HMAC-SHA256 (server-to-server) or an ERP Staff JWT (Authorization: Bearer).
// Creating a project requires the ADMIN staff role, or a valid HMAC signature.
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

/** Shape the Flutter ERP client parses (PracticalProjectModel.fromJson). */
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

function generateSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const suffix = Math.random().toString(36).substring(2, 8);
  return base.length > 0 ? `${base}-${suffix}` : `project-${suffix}`;
}

/** HMAC callers are a trusted server; staff callers must be ADMIN. */
function canCreateProject(role: string, mode: string): boolean {
  if (mode === 'HMAC') return true;
  return role === 'ADMIN';
}

export async function GET(req: NextRequest) {
  const erp = await verifyErpRequest(req, { allowedModes: ['HMAC', 'STAFF_JWT'] });
  if (!erp) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const rawLimit = Number(searchParams.get('limit') ?? 100);
  const take = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 200) : 100;

  const items = await prisma.project.findMany({
    select: projectSelect,
    orderBy: { createdAt: 'desc' },
    take,
  });

  return NextResponse.json(
    { items: items.map(serialize) },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}

export async function POST(req: NextRequest) {
  // Read the raw body first: HMAC verification hashes the exact bytes received.
  const rawBody = await req.text();
  const erp = await verifyErpRequest(req, { allowedModes: ['HMAC', 'STAFF_JWT'], rawBody });
  if (!erp) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canCreateProject(erp.role, erp.mode)) {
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

  const title = sanitizeUserText(body.title).slice(0, MAX_TITLE).trim();
  const description = sanitizeUserText(body.description).slice(0, MAX_DESCRIPTION).trim();
  const domain = sanitizeUserText(body.domain).slice(0, MAX_DOMAIN).trim();

  if (!title || !description) {
    return NextResponse.json(
      { error: 'title and description are required' },
      { status: 400 }
    );
  }

  const rawType = typeof body.type === 'string' ? body.type.toUpperCase() : 'SOLO';
  if (rawType !== 'SOLO' && rawType !== 'TEAM') {
    return NextResponse.json({ error: 'type must be SOLO or TEAM' }, { status: 400 });
  }
  const type = rawType === 'TEAM' ? ProjectType.TEAM : ProjectType.SOLO;

  const rawAcademicOfferingId =
    typeof body.academicOfferingId === 'string' && body.academicOfferingId.trim().length > 0
      ? body.academicOfferingId.trim()
      : null;

  const rawCourseCode =
    typeof body.courseCode === 'string' && body.courseCode.trim().length > 0
      ? body.courseCode.trim()
      : null;

  const rawVisibility =
    typeof body.visibility === 'string'
      ? body.visibility.toUpperCase()
      : rawAcademicOfferingId || rawCourseCode
        ? 'COURSE_ENROLLED'
        : 'COURSE_ENROLLED';
  if (rawVisibility !== 'PUBLIC' && rawVisibility !== 'COURSE_ENROLLED') {
    return NextResponse.json(
      { error: 'visibility must be PUBLIC or COURSE_ENROLLED' },
      { status: 400 }
    );
  }

  const isPublished = body.isPublished === true;

  const optionalYear = Number(body.academicYear);
  const optionalTerm = Number(body.term);
  const resolved = await resolveCourseOfferingFromInput({
    academicOfferingId: rawAcademicOfferingId,
    courseCode: rawCourseCode,
    academicYear: Number.isInteger(optionalYear) && optionalYear >= 1 && optionalYear <= 5 ? optionalYear : null,
    term: optionalTerm === 1 || optionalTerm === 2 ? optionalTerm : null,
    groupName: typeof body.groupName === 'string' ? body.groupName.trim() : null,
  });

  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }

  const academicOfferingId = resolved.offering?.id ?? null;
  const visibility = academicOfferingId
    ? ProjectVisibility.COURSE_ENROLLED
    : rawVisibility === 'PUBLIC'
      ? ProjectVisibility.PUBLIC
      : ProjectVisibility.COURSE_ENROLLED;

  // Slug is unique; retry a couple of times if a generated slug collides.
  let project: ProjectRow | null = null;
  for (let attempt = 0; attempt < 3 && !project; attempt += 1) {
    try {
      project = await prisma.project.create({
        data: {
          slug: generateSlug(title),
          title,
          description,
          type,
          domain: domain || 'Cross-Disciplinary',
          isPublished,
          visibility,
          academicOfferingId,
        },
        select: projectSelect,
      });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code !== 'P2002' || attempt === 2) {
        console.error('ERP project create failed:', code || 'UNKNOWN');
        return NextResponse.json({ error: 'Could not create the project' }, { status: 500 });
      }
    }
  }

  if (!project) {
    return NextResponse.json({ error: 'Could not create the project' }, { status: 500 });
  }

  // Audit trail (best effort: never fail a successful create because logging failed).
  try {
    await prisma.erpAuditLog.create({
      data: {
        actor: erp.actor,
        action: 'PROJECT_CREATE',
        target: project.id,
        payload: {
          source: 'ERP_V2',
          mode: erp.mode,
          title,
          type,
          visibility,
          isPublished,
          academicOfferingId,
          courseCode: resolved.offering?.course?.code ?? rawCourseCode,
        },
      },
    });
  } catch {
    // ignore audit failures
  }

  return NextResponse.json(serialize(project), { status: 201 });
}
