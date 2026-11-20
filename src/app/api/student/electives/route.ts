// src/app/api/student/electives/route.ts
// GET: the student's compulsory courses and elective options for the current term.
// POST: choose one elective (exactly one, cannot be changed through this endpoint).
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import {
  ElectiveError,
  chooseElective,
  getElectiveState,
  isEligibleStudent,
} from '@/lib/services/electives';

export const dynamic = 'force-dynamic';

async function loadStudent(req: NextRequest) {
  const viewer = await getAuthUser(req);
  if (!viewer) return { error: NextResponse.json({ error: 'سجّل دخولك أولاً' }, { status: 401 }) };
  const user = await prisma.user.findUnique({
    where: { id: viewer.id },
    select: { id: true, userRole: true, college: true, academicYear: true, isVerified: true },
  });
  if (!user) return { error: NextResponse.json({ error: 'سجّل دخولك أولاً' }, { status: 401 }) };
  return { user };
}

export async function GET(req: NextRequest) {
  const loaded = await loadStudent(req);
  if ('error' in loaded) return loaded.error;
  if (!isEligibleStudent(loaded.user)) {
    return NextResponse.json({ eligible: false, compulsory: [], electives: [], chosenElectiveId: null });
  }
  const state = await getElectiveState(loaded.user.id);
  return NextResponse.json({ eligible: true, ...state });
}

export async function POST(req: NextRequest) {
  const loaded = await loadStudent(req);
  if ('error' in loaded) return loaded.error;
  if (!isEligibleStudent(loaded.user)) {
    return NextResponse.json({ error: 'هذه الخدمة لطلبة نظم معلومات الأعمال فرقة رابعة' }, { status: 403 });
  }

  let body: { offeringId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 });
  }
  if (typeof body.offeringId !== 'string' || !body.offeringId) {
    return NextResponse.json({ error: 'اختر مادة' }, { status: 400 });
  }

  try {
    await chooseElective(loaded.user.id, body.offeringId);
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof ElectiveError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('Choose elective error:', error);
    return NextResponse.json({ error: 'تعذر حفظ الاختيار' }, { status: 500 });
  }
}
