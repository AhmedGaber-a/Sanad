// src/app/api/profile/year/route.ts
// A student sets their academic year once. Only ADMIN ERP or an assigned instructor (for their own students) can change it afterwards.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { requireInstructor } from '@/lib/services/instructorAuth';
import { doctorStudentIds } from '@/lib/services/doctorScope';
import { verifyErpRequest } from '@/lib/services/erpAuth';
import { logErpAction } from '@/lib/services/points';
import { ensureYearGroup } from '@/lib/services/yearGroups';

export const dynamic = 'force-dynamic';

const LOCKED_MESSAGE = 'السنة الدراسية متسجلة بالفعل ولا يمكن تغييرها. كلم الإدارة لو فيه غلط.';

export async function GET(req: NextRequest) {
  const viewer = await getAuthUser(req);
  if (!viewer) return NextResponse.json({ error: 'سجّل دخولك الأول' }, { status: 401 });
  return NextResponse.json({
    academicYear: viewer.academicYear,
    locked: viewer.academicYear !== null,
  });
}

export async function PUT(req: NextRequest) {
  try {
    const rawBody = await req.text();
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(rawBody || '{}');
    } catch {
      return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 });
    }

    const year = Number(body.academicYear);
    if (!Number.isInteger(year) || year < 1 || year > 5) {
      return NextResponse.json({ error: 'اختار السنة الدراسية من 1 لـ 5' }, { status: 400 });
    }

    // ERP administrative path: HMAC M2M or ADMIN STAFF_JWT only (never static API_KEY).
    const erp = await verifyErpRequest(req, { allowedModes: ['HMAC', 'STAFF_JWT'], rawBody });
    if (erp) {
      if (erp.role !== 'ADMIN') {
        return NextResponse.json({ error: 'مسموح لمسؤول النظام فقط' }, { status: 403 });
      }
      const targetId = typeof body.userId === 'string' ? body.userId.trim() : '';
      const target = targetId
        ? await prisma.user.findUnique({ where: { id: targetId }, select: { id: true, academicYear: true } })
        : null;
      if (!target) return NextResponse.json({ error: 'الطالب مش موجود' }, { status: 404 });
      const updated = await prisma.user.update({ where: { id: target.id }, data: { academicYear: year } });
      await logErpAction(erp.actor, 'user.academicYear.set', target.id, { from: target.academicYear, to: year });
      return NextResponse.json({ success: true, academicYear: updated.academicYear });
    }

    const viewer = await getAuthUser(req);
    if (!viewer) return NextResponse.json({ error: 'سجّل دخولك الأول' }, { status: 401 });

    // Instructor path: must pass requireInstructor (checks mustChangePassword) AND target student must be in instructor's scope
    const targetId = typeof body.userId === 'string' && body.userId.trim() && body.userId.trim() !== viewer.id
      ? body.userId.trim()
      : null;
    if (targetId) {
      const guard = await requireInstructor(req);
      if (guard.error) return guard.error;

      const scope = await doctorStudentIds(guard.viewer.id);
      if (!scope.has(targetId)) {
        return NextResponse.json({ error: 'غير مصرح: الطالب ليس ضمن المقررات المسندة إليك.' }, { status: 403 });
      }

      const target = await prisma.user.findFirst({
        where: { id: targetId, userRole: 'STUDENT' },
        select: { id: true },
      });
      if (!target) return NextResponse.json({ error: 'الطالب مش موجود' }, { status: 404 });

      const updated = await prisma.user.update({ where: { id: target.id }, data: { academicYear: year } });
      return NextResponse.json({ success: true, academicYear: updated.academicYear });
    }

    // Self path: a student can set the year only once.
    if (viewer.academicYear !== null) {
      return NextResponse.json({ error: LOCKED_MESSAGE }, { status: 403 });
    }
    const updated = await prisma.user.update({ where: { id: viewer.id }, data: { academicYear: year } });
    await ensureYearGroup(updated).catch((err) => console.error('Year group error:', err));
    return NextResponse.json({ success: true, academicYear: updated.academicYear });
  } catch (error) {
    console.error('Set academic year error:', error);
    return NextResponse.json({ error: 'تعذر حفظ السنة الدراسية' }, { status: 500 });
  }
}
