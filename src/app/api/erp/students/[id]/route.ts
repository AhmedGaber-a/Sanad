// GET /api/erp/students/:id : one student's full picture for review
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyErpRequest } from '@/lib/services/erpAuth';
import { logErpAction } from '@/lib/services/points';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const erp = await verifyErpRequest(req, { allowedModes: ['HMAC', 'STAFF_JWT'] });
  if (!erp) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const student = await prisma.user.findUnique({
    where: { id: params.id },
    select: {
      id: true, name: true, fullName: true, email: true, college: true, specialty: true,
      points: true, skills: true, extraSkills: true, isVerified: true, createdAt: true,
      platformProjects: true,
      pointTransactions: { orderBy: { createdAt: 'desc' }, take: 50 },
      soloSubmissions: { orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, name: true, status: true, grade: true, createdAt: true, project: { select: { title: true } } } },
      endorsementsGiven: { select: { id: true, skill: true, status: true, score: true, learner: { select: { name: true } } } },
      endorsementsReceived: { select: { id: true, skill: true, status: true, score: true, teacher: { select: { name: true } } } },
    },
  });
  if (!student) return NextResponse.json({ error: 'Student not found' }, { status: 404 });
  return NextResponse.json(
    { student },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  let rawBody = '';
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const erp = await verifyErpRequest(req, {
    allowedModes: ['HMAC', 'STAFF_JWT'],
    rawBody,
  });
  if (!erp) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  // Only administrators may change roles. Ordinary ERP staff can read but not promote.
  if (erp.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    let body: { userRole?: unknown };
    try {
      body = rawBody ? JSON.parse(rawBody) : {};
    } catch {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
    const { userRole } = body;

    if (userRole !== 'STUDENT' && userRole !== 'INSTRUCTOR') {
      return NextResponse.json(
        { error: 'Invalid userRole. Must be STUDENT or INSTRUCTOR' },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { id: params.id },
      select: { id: true, email: true, userRole: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Role changes invalidate active sessions immediately by incrementing tokenVersion
    const updated = await prisma.user.update({
      where: { id: params.id },
      data: {
        userRole,
        tokenVersion: { increment: 1 },
      },
      select: { id: true, email: true, userRole: true, tokenVersion: true },
    });

    // Audit log this sensitive administrative role change
    await logErpAction(erp.actor, 'user.role.update', params.id, {
      from: existing.userRole,
      to: userRole,
    });

    return NextResponse.json({
      success: true,
      message: `User role successfully updated to ${userRole}`,
      user: updated,
    });
  } catch (error) {
    console.error('ERP user role update error:', error);
    return NextResponse.json({ error: 'Failed to update user role' }, { status: 500 });
  }
}
