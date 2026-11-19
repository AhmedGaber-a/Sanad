// src/app/api/instructor/profile/route.ts
/**
 * GET & PUT /api/instructor/profile
 * Allows an instructor to view their profile, assigned courses count, and update their bio/name.
 * Role self-escalation or email alteration is strictly forbidden.
 */
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireInstructor } from '@/lib/services/instructorAuth';
import { doctorStudentIds } from '@/lib/services/doctorScope';
import { sanitizeUserText } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;

  const doctor = guard.viewer;
  const scope = await doctorStudentIds(doctor.id);

  const offeringsCount = await prisma.academicOffering.count({
    where: { instructorId: doctor.id },
  }).catch(() => 0);

  const sectionsCount = await prisma.section.count({
    where: { doctorId: doctor.id },
  }).catch(() => 0);

  return NextResponse.json({
    profile: {
      id: doctor.id,
      email: doctor.email,
      name: doctor.name,
      fullName: doctor.fullName,
      role: doctor.role,
      userRole: doctor.userRole,
      college: doctor.college,
      specialty: doctor.specialty,
      bio: doctor.bio,
      avatar: doctor.avatar,
      assignedCoursesCount: Math.max(offeringsCount, sectionsCount),
      studentsUnderCareCount: scope.size,
      joinedAt: doctor.createdAt,
    },
  });
}

export async function PUT(req: NextRequest) {
  const guard = await requireInstructor(req);
  if (guard.error) return guard.error;

  const body = await req.json().catch(() => ({}));
  const bio = typeof body.bio === 'string' ? sanitizeUserText(body.bio).slice(0, 500) : undefined;
  const name = typeof body.name === 'string' ? sanitizeUserText(body.name).slice(0, 50) : undefined;

  const updated = await prisma.user.update({
    where: { id: guard.viewer.id },
    data: {
      ...(bio !== undefined ? { bio } : {}),
      ...(name ? { name } : {}),
    },
    select: {
      id: true,
      email: true,
      name: true,
      fullName: true,
      college: true,
      specialty: true,
      bio: true,
      userRole: true,
    },
  });

  return NextResponse.json({ success: true, profile: updated });
}
