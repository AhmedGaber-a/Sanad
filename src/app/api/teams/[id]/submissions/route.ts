// POST /api/teams/:id/submissions  body: { url?, notes? }
// Only authorized STUDENT members of the team can submit.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { authorizeStudentForProjectDb } from '@/lib/services/projectAccess';
import { sanitizeSafeUrl, sanitizeUserText } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getAuthUser(req);
  if (!user) return NextResponse.json({ error: 'Login required' }, { status: 401 });
  if (user.userRole !== 'STUDENT') {
    return NextResponse.json({ error: 'Only students can submit team work' }, { status: 403 });
  }

  const team = await prisma.team.findFirst({
    where: { OR: [{ id: params.id }, { slug: params.id }] },
    include: {
      members: { select: { userId: true } },
      project: {
        select: { id: true, academicOfferingId: true, isPublished: true, visibility: true, type: true },
      },
    },
  });
  if (!team) return NextResponse.json({ error: 'Team not found' }, { status: 404 });
  if (!team.members.some((m) => m.userId === user.id)) {
    return NextResponse.json({ error: 'Only team members can submit' }, { status: 403 });
  }

  // Revalidate fail-closed project authorization before accepting team submission (F-10)
  const access = await authorizeStudentForProjectDb(user, team.project);
  if (!access.allowed) {
    return NextResponse.json(
      { error: access.error || 'غير مصرح بتسليم أعمال هذا المشروع' },
      { status: access.status }
    );
  }

  const body = await req.json().catch(() => ({}));
  let safeUrl: string | null = null;
  if (typeof body.url === 'string' && body.url.trim()) {
    safeUrl = sanitizeSafeUrl(body.url.trim().slice(0, 500));
    if (!safeUrl) {
      return NextResponse.json({ error: 'رابط التسليم غير صالح أو يحتوي على بروتوكول غير آمن' }, { status: 400 });
    }
  }

  const rawNotes = typeof body.notes === 'string' ? sanitizeUserText(body.notes).slice(0, 4000) : '';
  const notes = rawNotes || null;
  if (!safeUrl && !notes) {
    return NextResponse.json({ error: 'Add a link or notes for the submission' }, { status: 400 });
  }

  const submission = await prisma.teamSubmission.create({
    data: { teamId: team.id, submittedBy: user.id, url: safeUrl, notes },
    select: { id: true, status: true, createdAt: true },
  });
  return NextResponse.json({ success: true, submission }, { status: 201 });
}
