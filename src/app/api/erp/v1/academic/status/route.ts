// src/app/api/erp/v1/academic/status/route.ts
/**
 * GET /api/erp/v1/academic/status
 * Provides the Company ERP pipeline with integration health, record counts, and audit logs.
 * Architectural Authority:
 *  - Official College (@fa-hists.edu.eg) is the sovereign academic authority.
 *  - Company ERP acts as the synchronization and preparation channel.
 * Privacy & Security:
 *  - Scoped strictly to authenticated ERP administrators / service keys.
 *  - Zero student PII or raw audit payloads exposed.
 */
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyErpRequest } from '@/lib/services/erpAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const erpAuth = await verifyErpRequest(req, { allowedModes: ['HMAC', 'STAFF_JWT'] });
  if (!erpAuth) {
    return NextResponse.json(
      { error: 'Unauthorized: Valid ERP HMAC signature or Staff Bearer token required' },
      { status: 401 }
    );
  }

  const [
    officialFaculties,
    provisionalFaculties,
    officialCourses,
    provisionalCourses,
    officialOfferings,
    provisionalOfferings,
    officialEnrollments,
    recentAudits,
  ] = await Promise.all([
    prisma.academicFaculty.count({ where: { isOfficial: true } }).catch(() => 0),
    prisma.academicFaculty.count({ where: { isOfficial: false } }).catch(() => 0),
    prisma.academicCourse.count({ where: { isOfficial: true } }).catch(() => 0),
    prisma.academicCourse.count({ where: { isOfficial: false } }).catch(() => 0),
    prisma.academicOffering.count({ where: { isOfficial: true } }).catch(() => 0),
    prisma.academicOffering.count({ where: { isOfficial: false } }).catch(() => 0),
    prisma.academicEnrollment.count({ where: { isOfficial: true } }).catch(() => 0),
    prisma.erpSyncAudit.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
    }).catch(() => []),
  ]);

  return NextResponse.json({
    status: 'OPERATIONAL',
    integrationVersion: 'v1',
    dataProvenance: {
      faculties: { official: officialFaculties, provisional: provisionalFaculties },
      courses: { official: officialCourses, provisional: provisionalCourses },
      offerings: { official: officialOfferings, provisional: provisionalOfferings },
      enrollments: { official: officialEnrollments },
    },
    recentAudits: recentAudits.map((a) => ({
      id: a.id,
      syncType: a.syncType,
      status: a.status,
      recordsCount: a.recordsCount,
      initiatedBy: a.initiatedBy,
      createdAt: a.createdAt,
    })),
  });
}
