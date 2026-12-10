// GET  /api/erp/v2/companies -> { items: [company] }
// POST /api/erp/v2/companies { name, contactEmail } -> company   (ADMIN, REVIEWER)
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { NO_STORE, auditErp, guardErp, jsonError, parseJsonObject } from '@/lib/services/erpV2';
import { sanitizeUserText } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const select = { id: true, name: true, contactEmail: true, createdAt: true } as const;

export async function GET(req: NextRequest) {
  const guard = await guardErp(req);
  if (!guard.ok) return guard.response;
  const items = await prisma.partnerCompany.findMany({ select, orderBy: { createdAt: 'desc' }, take: 200 });
  return NextResponse.json({ items }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const guard = await guardErp(req, { roles: ['ADMIN', 'REVIEWER'], hasBody: true });
  if (!guard.ok) return guard.response;
  const body = parseJsonObject(guard.rawBody);
  if (!body) return jsonError('Invalid JSON body', 400);

  const name = sanitizeUserText(body.name).slice(0, 200);
  const contactEmail = sanitizeUserText(body.contactEmail).slice(0, 200).toLowerCase();
  if (!name) return jsonError('name is required', 400);
  if (!EMAIL.test(contactEmail)) return jsonError('A valid contactEmail is required', 400);

  const company = await prisma.partnerCompany.create({ data: { name, contactEmail }, select });
  await auditErp(guard.erp.actor, 'COMPANY_CREATE', company.id, { name });
  return NextResponse.json(company, { status: 201 });
}
