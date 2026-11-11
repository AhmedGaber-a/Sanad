// src/lib/services/instructorAuth.ts
// Shared guard for the doctors' API (/api/instructor/*). Doctors are students-facing users with
// userRole INSTRUCTOR, granted only by Elite Synergy ERP staff (POST /api/erp/instructors).
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/services/authService';

type Viewer = NonNullable<Awaited<ReturnType<typeof getAuthUser>>>;

/** Returns the signed-in instructor (or admin), or a ready error response. */
export async function requireInstructor(
  req: NextRequest
): Promise<{ viewer: Viewer; error?: undefined } | { viewer?: undefined; error: NextResponse }> {
  const viewer = await getAuthUser(req);
  if (!viewer) {
    return { error: NextResponse.json({ error: 'سجّل دخولك أولاً' }, { status: 401 }) };
  }
  if (viewer.userRole !== 'INSTRUCTOR' && viewer.userRole !== 'ADMIN') {
    return { error: NextResponse.json({ error: 'هذه الصفحة للدكاترة فقط' }, { status: 403 }) };
  }
  return { viewer };
}

/** Only verified students can be graded or listed in coursework. */
export const STUDENT_WHERE = { userRole: 'STUDENT' as const, isVerified: true };
