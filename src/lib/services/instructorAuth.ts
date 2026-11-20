// src/lib/services/instructorAuth.ts
// Shared guard for the doctors' API (/api/instructor/*). Doctors are students-facing users with
// userRole INSTRUCTOR. Assigned by the email rule at registration (see studentEmail.ts).
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/services/authService';

type Viewer = NonNullable<Awaited<ReturnType<typeof getAuthUser>>>;

/** Returns the signed-in doctor, or a ready error response. */
export async function requireInstructor(
  req: NextRequest
): Promise<{ viewer: Viewer; error?: undefined } | { viewer?: undefined; error: NextResponse }> {
  const viewer = await getAuthUser(req, { allowMustChangePassword: true });
  if (!viewer) {
    return { error: NextResponse.json({ error: 'سجّل دخولك أولاً' }, { status: 401 }) };
  }
  if (viewer.userRole !== 'INSTRUCTOR') {
    return { error: NextResponse.json({ error: 'هذه الصفحة للدكاترة فقط' }, { status: 403 }) };
  }
  // Security Rule (Section 6 & 13): Mandatory password change defense.
  // Instructors with mustChangePassword flag cannot bypass first-login flow via direct API requests.
  if (viewer.mustChangePassword) {
    return {
      error: NextResponse.json(
        {
          error: 'يجب تغيير كلمة المرور المؤقتة أولاً قبل استخدام المنصة الأكاديمية',
          mustChangePassword: true,
        },
        { status: 403 }
      ),
    };
  }
  return { viewer };
}

/** Only verified students can be graded or listed. */
export const STUDENT_WHERE = { userRole: 'STUDENT' as const, isVerified: true };
