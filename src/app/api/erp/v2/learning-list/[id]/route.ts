// src/app/api/erp/v2/learning-list/[id]/route.ts
// Edit or transition a LearningResourceItem:
//   actions: 'EDIT' | 'SUBMIT_REVIEW' | 'PUBLISH' | 'UNPUBLISH' | 'ARCHIVE'
// Publishing, unpublishing, or archiving requires ADMIN or REVIEWER role (or HMAC).
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyErpRequest } from '@/lib/services/erpAuth';
import { resolveCourseOfferingFromInput } from '@/lib/services/academicData';
import {
  isMissingTableError,
  parseLearningResourcePayload,
} from '@/lib/services/learningListService';
import { sanitizeUserText } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

function canModeratePublication(role: string, mode: string): boolean {
  if (mode === 'HMAC') return true;
  return role === 'ADMIN' || role === 'REVIEWER';
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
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

  const action = typeof body.action === 'string' ? body.action.trim().toUpperCase() : 'EDIT';
  const reviewNote = typeof body.reviewNote === 'string' && body.reviewNote.trim()
    ? sanitizeUserText(body.reviewNote).slice(0, 500).trim()
    : undefined;

  try {
    const existing = await prisma.learningResourceItem.findUnique({
      where: { id: params.id },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Learning resource not found' }, { status: 404 });
    }

    if (action === 'SUBMIT_REVIEW') {
      if (existing.status === 'PUBLISHED') {
        return NextResponse.json({ error: 'المورد منشور بالفعل' }, { status: 409 });
      }
      const updated = await prisma.learningResourceItem.update({
        where: { id: existing.id },
        data: { status: 'IN_REVIEW', ...(reviewNote ? { reviewNote } : {}) },
      });
      return NextResponse.json({ item: updated });
    }

    if (action === 'PUBLISH') {
      if (!canModeratePublication(erp.role, erp.mode)) {
        return NextResponse.json(
          { error: 'Forbidden: النشر يتطلب صلاحية مراجع أو مدير (ADMIN / REVIEWER)' },
          { status: 403 }
        );
      }
      if (existing.status === 'DRAFT') {
        return NextResponse.json(
          { error: 'يجب إرسال المورد للمراجعة أولاً قبل اعتماده ونشره' },
          { status: 409 }
        );
      }
      const updated = await prisma.learningResourceItem.update({
        where: { id: existing.id },
        data: {
          status: 'PUBLISHED',
          reviewedByActor: erp.actor,
          publishedAt: new Date(),
          ...(reviewNote !== undefined ? { reviewNote } : {}),
        },
      });
      await prisma.erpAuditLog.create({
        data: {
          actor: erp.actor,
          action: 'LEARNING_RESOURCE_PUBLISH',
          target: updated.id,
          payload: { fromStatus: existing.status, toStatus: 'PUBLISHED' },
        },
      }).catch(() => {});
      return NextResponse.json({ item: updated });
    }

    if (action === 'UNPUBLISH') {
      if (!canModeratePublication(erp.role, erp.mode)) {
        return NextResponse.json({ error: 'Forbidden: ADMIN or REVIEWER role required' }, { status: 403 });
      }
      const updated = await prisma.learningResourceItem.update({
        where: { id: existing.id },
        data: {
          status: 'DRAFT',
          reviewedByActor: erp.actor,
          ...(reviewNote !== undefined ? { reviewNote } : {}),
        },
      });
      return NextResponse.json({ item: updated });
    }

    if (action === 'ARCHIVE') {
      if (!canModeratePublication(erp.role, erp.mode)) {
        return NextResponse.json({ error: 'Forbidden: ADMIN or REVIEWER role required' }, { status: 403 });
      }
      const updated = await prisma.learningResourceItem.update({
        where: { id: existing.id },
        data: {
          status: 'ARCHIVED',
          reviewedByActor: erp.actor,
          ...(reviewNote !== undefined ? { reviewNote } : {}),
        },
      });
      return NextResponse.json({ item: updated });
    }

    // Default: EDIT metadata fields
    const mergedPayload = {
      title: body.title ?? existing.title,
      titleEn: body.titleEn !== undefined ? body.titleEn : existing.titleEn,
      description: body.description ?? existing.description,
      category: body.category ?? existing.category,
      learningObjective:
        body.learningObjective !== undefined ? body.learningObjective : existing.learningObjective,
      level: body.level ?? existing.level,
      durationLabel: body.durationLabel !== undefined ? body.durationLabel : existing.durationLabel,
      resourceType: body.resourceType ?? existing.resourceType,
      resourceUrl: body.resourceUrl ?? existing.resourceUrl,
      isExternal: body.isExternal !== undefined ? body.isExternal : existing.isExternal,
      courseCode: body.courseCode !== undefined ? body.courseCode : existing.courseCode,
      academicOfferingId:
        body.academicOfferingId !== undefined ? body.academicOfferingId : existing.academicOfferingId,
      projectId: body.projectId !== undefined ? body.projectId : existing.projectId,
    };

    const parsed = parseLearningResourcePayload(mergedPayload);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    let resolvedOfferingId = parsed.data.academicOfferingId;
    let resolvedCourseCode = parsed.data.courseCode;
    if (body.courseCode !== undefined || body.academicOfferingId !== undefined) {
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
    }

    const updated = await prisma.learningResourceItem.update({
      where: { id: existing.id },
      data: {
        ...parsed.data,
        courseCode: resolvedCourseCode,
        academicOfferingId: resolvedOfferingId,
      },
    });
    return NextResponse.json({ item: updated });
  } catch (err) {
    if (isMissingTableError(err)) {
      return NextResponse.json(
        { error: 'ميزة قائمة التعلم بانتظار اعتماد ترحيل قاعدة البيانات.', schemaPending: true },
        { status: 503 }
      );
    }
    console.error('[ERP v2] learning-list.patch failed:', err);
    return NextResponse.json({ error: 'Could not update learning resource' }, { status: 500 });
  }
}
