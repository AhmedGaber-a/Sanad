// GET  /api/erp/v2/cases?state= -> { items: [case] }
// POST /api/erp/v2/cases { companyId, title, type } -> case   (ADMIN, REVIEWER)
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { CASE_STATES, serializeCase } from '@/lib/services/erpCases';
import { NO_STORE, auditErp, guardErp, jsonError, parseJsonObject } from '@/lib/services/erpV2';
import { sanitizeUserText } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

const include = { company: { select: { name: true } } } as const;

export async function GET(req: NextRequest) {
  const guard = await guardErp(req);
  if (!guard.ok) return guard.response;

  const state = new URL(req.url).searchParams.get('state')?.toUpperCase();
  if (state && !(CASE_STATES as readonly string[]).includes(state)) return jsonError('Invalid state', 400);

  const rows = await prisma.companyCase.findMany({
    where: state ? { state } : undefined,
    include,
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  return NextResponse.json({ items: rows.map(serializeCase) }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const guard = await guardErp(req, { roles: ['ADMIN', 'REVIEWER'], hasBody: true });
  if (!guard.ok) return guard.response;
  const body = parseJsonObject(guard.rawBody);
  if (!body) return jsonError('Invalid JSON body', 400);

  const title = sanitizeUserText(body.title).slice(0, 200);
  const companyId = typeof body.companyId === 'string' ? body.companyId.trim() : '';
  const type = typeof body.type === 'string' ? body.type.toUpperCase() : 'SOLO';
  if (!title || !companyId) return jsonError('title and companyId are required', 400);
  if (type !== 'SOLO' && type !== 'TEAM') return jsonError('type must be SOLO or TEAM', 400);

  const company = await prisma.partnerCompany.findUnique({ where: { id: companyId }, select: { id: true } });
  if (!company) return jsonError('companyId not found', 400);

  const created = await prisma.companyCase.create({ data: { companyId, title, type }, include });
  await auditErp(guard.erp.actor, 'CASE_CREATE', created.id, { companyId, title, type });
  return NextResponse.json(serializeCase(created), { status: 201 });
}
