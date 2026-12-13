// src/app/api/erp/v2/learning-list/route.ts
// Company ERP Learning List management:
//   GET  /api/erp/v2/learning-list?status=&category=&search=
//   POST /api/erp/v2/learning-list  -> creates resource in DRAFT or IN_REVIEW (never auto-published)
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyErpRequest } from '@/lib/services/erpAuth';
import { resolveCourseOfferingFromInput } from '@/lib/services/academicData';
import {
  isMissingTableError,
  LEARNING_CATEGORIES,
  parseLearningResourcePayload,
} from '@/lib/services/learningListService';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const erp = await verifyErpRequest(req, { allowedModes: ['HMAC', 'STAFF_JWT'] });
  if (!erp) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const status = (searchParams.get('status') || '').trim().toUpperCase();
  const category = (searchParams.get('category') || '').trim().toUpperCase();
  const search = (searchParams.get('search') || '').trim().toLowerCase();

  try {
    const items = await prisma.learningResourceItem.findMany({
      where: {
        ...(status && status !== 'ALL' ? { status: status as never } : {}),
        ...(category && category !== 'ALL' ? { category } : {}),
      },
      orderBy: [{ createdAt: 'desc' }],
      take: 200,
    });

    const filtered = search
      ? items.filter((it) =>
          `${it.title} ${it.titleEn || ''} ${it.description} ${it.courseCode || ''}`
            .toLowerCase()
            .includes(search)
        )
      : items;

    return NextResponse.json(
      { items: filtered, categories: LEARNING_CATEGORIES, schemaPending: false },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (err) {
    if (isMissingTableError(err)) {
      return NextResponse.json(
        { items: [], categories: LEARNING_CATEGORIES, schemaPending: true },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }
    console.error('[ERP v2] learning-list.list failed:', err);
    return NextResponse.json({ error: 'Failed to load learning resources' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const erp = await verifyErpRequest(req, { allowedModes: ['HMAC', 'STAFF_JWT'], rawBody });
  if (!erp) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: Record<string, unknown> = {};
  try {
    body = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = parseLearningResourcePayload(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  // Resolve courseCode to offeringId if provided without offeringId
  let resolvedOfferingId = parsed.data.academicOfferingId;
  let resolvedCourseCode = parsed.data.courseCode;
  if (resolvedOfferingId || resolvedCourseCode) {
    const resolved = await resolveCourseOfferingFromInput({
      academicOfferingId: resolvedOfferingId,
      courseCode: resolvedCourseCode,
    });
    if (!resolved.ok) {
      return NextResponse.json({ error: resolved.error }, { status: resolved.status });
    }
    if (resolved.offering) {
      resolvedOfferingId = resolved.offering.id;
      resolvedCourseCode = resolved.offering.course.code || resolvedCourseCode;
    }
  }

  // Business Rule (Section 11.6): Never auto-publish on creation/upload.
  // Allow only DRAFT or IN_REVIEW initially; publishing requires the dedicated review/publish transition.
  const requestedStatus = typeof body.status === 'string' ? body.status.trim().toUpperCase() : 'DRAFT';
  const initialStatus = requestedStatus === 'IN_REVIEW' ? 'IN_REVIEW' : 'DRAFT';

  try {
    const item = await prisma.learningResourceItem.create({
      data: {
        ...parsed.data,
        courseCode: resolvedCourseCode,
        academicOfferingId: resolvedOfferingId,
        status: initialStatus,
        ownerType: 'COMPANY_ERP',
        createdByActor: erp.actor,
      },
    });

    // Optional multi-lesson payload from ERP local video playlist upload
    const rawLessons = Array.isArray(body.lessons) ? body.lessons : [];
    if (rawLessons.length > 0) {
      const lessonRows = rawLessons
        .map((l, idx) => {
          if (!l || typeof l !== 'object') return null;
          const rec = l as Record<string, unknown>;
          const lTitle = typeof rec.title === 'string' && rec.title.trim() ? rec.title.trim() : `${item.title} - درس ${idx + 1}`;
          const lVideoUrl = typeof rec.videoUrl === 'string' ? rec.videoUrl.trim() : '';
          if (!lVideoUrl) return null;
          const lDesc = typeof rec.description === 'string' && rec.description.trim() ? rec.description.trim() : null;
          const lAttUrl = typeof rec.attachmentUrl === 'string' && rec.attachmentUrl.trim() ? rec.attachmentUrl.trim() : null;
          const lAttName = typeof rec.attachmentName === 'string' && rec.attachmentName.trim() ? rec.attachmentName.trim() : null;
          return {
            resourceId: item.id,
            order: idx,
            title: lTitle,
            videoUrl: lVideoUrl,
            isExternal: rec.isExternal === true,
            description: lDesc,
            attachmentUrl: lAttUrl,
            attachmentName: lAttName,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (lessonRows.length > 0) {
        await prisma.learningResourceLesson.createMany({ data: lessonRows });
      }
    }

    await prisma.erpAuditLog.create({
      data: {
        actor: erp.actor,
        action: 'LEARNING_RESOURCE_CREATE',
        target: item.id,
        payload: {
          title: item.title,
          category: item.category,
          status: item.status,
          courseCode: item.courseCode,
        },
      },
    }).catch(() => {});

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    if (isMissingTableError(err)) {
      return NextResponse.json(
        { error: 'ميزة قائمة التعلم بانتظار اعتماد ترحيل قاعدة البيانات.', schemaPending: true },
        { status: 503 }
      );
    }
    console.error('[ERP v2] learning-list.create failed:', err);
    return NextResponse.json({ error: 'Could not create learning resource' }, { status: 500 });
  }
}
