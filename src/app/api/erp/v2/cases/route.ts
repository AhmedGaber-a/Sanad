// GET, POST /api/erp/v2/cases
import { NextRequest, NextResponse } from 'next/server';
import erpDb from '@/lib/erp/db';
import { isValidCaseType, parseNonEmptyString } from '@/lib/erp/validation';
import {
  erpV2ServerError,
  NO_STORE_HEADERS,
  parseJsonObject,
  requireErpV2Context,
  writeErpAuditLog,
} from '@/lib/erp/v2Route';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = await requireErpV2Context(req);
  if (!guard.ok) return guard.response;

  try {
    const items = await erpDb.companyCase.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ items }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return erpV2ServerError('cases.list', err);
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireErpV2Context(req);
  if (!guard.ok) return guard.response;

  const parsed = await parseJsonObject(req);
  if (!parsed.ok) return parsed.response;

  const companyId = parseNonEmptyString(parsed.data.companyId, 100);
  if (!companyId) {
    return NextResponse.json({ error: 'companyId is required' }, { status: 400 });
  }

  const title = parseNonEmptyString(parsed.data.title, 300);
  if (!title) {
    return NextResponse.json({ error: 'title is required' }, { status: 400 });
  }

  if (!isValidCaseType(parsed.data.type)) {
    return NextResponse.json({ error: 'type must be SOLO or TEAM' }, { status: 400 });
  }
  const type = parsed.data.type;

  try {
    const company = await erpDb.partnerCompany.findUnique({
      where: { id: companyId },
      select: { id: true },
    });
    if (!company) {
      return NextResponse.json({ error: 'Partner company not found' }, { status: 404 });
    }

    const item = await erpDb.$transaction(async (tx) => {
      const created = await tx.companyCase.create({
        data: {
          companyId,
          title,
          type,
          state: 'RECEIVED',
        },
      });

      await writeErpAuditLog(tx, {
        actor: guard.auth.actor,
        action: 'case.create',
        targetType: 'CompanyCase',
        targetId: created.id,
        details: { companyId, title, type, state: 'RECEIVED' },
      });

      return created;
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    return erpV2ServerError('cases.create', err);
  }
}
