// GET, POST /api/erp/v2/companies
import { NextRequest, NextResponse } from 'next/server';
import erpDb from '@/lib/erp/db';
import { isValidEmail, parseNonEmptyString } from '@/lib/erp/validation';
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
    const items = await erpDb.partnerCompany.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ items }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return erpV2ServerError('companies.list', err);
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireErpV2Context(req);
  if (!guard.ok) return guard.response;

  const parsed = await parseJsonObject(req);
  if (!parsed.ok) return parsed.response;

  const name = parseNonEmptyString(parsed.data.name, 200);
  if (!name) {
    return NextResponse.json({ error: 'name is required' }, { status: 400 });
  }

  if (!isValidEmail(parsed.data.contactEmail)) {
    return NextResponse.json({ error: 'Valid contactEmail is required' }, { status: 400 });
  }
  const contactEmail = parsed.data.contactEmail.trim().toLowerCase();

  if (parsed.data.active !== undefined && typeof parsed.data.active !== 'boolean') {
    return NextResponse.json({ error: 'active must be a boolean' }, { status: 400 });
  }
  const active = parsed.data.active ?? true;

  try {
    const item = await erpDb.$transaction(async (tx) => {
      const created = await tx.partnerCompany.create({
        data: { name, contactEmail, active },
      });

      await writeErpAuditLog(tx, {
        actor: guard.auth.actor,
        action: 'company.create',
        targetType: 'PartnerCompany',
        targetId: created.id,
        details: { name: created.name, contactEmail: created.contactEmail, active: created.active },
      });

      return created;
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    return erpV2ServerError('companies.create', err);
  }
}
