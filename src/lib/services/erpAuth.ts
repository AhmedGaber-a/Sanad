// src/lib/services/erpAuth.ts
// ERP API access is server-to-server only: the x-erp-key header must match ERP_API_KEY.
// No staff accounts or staff roles on the site. The company ERP will connect through this key later.
import { NextRequest } from 'next/server';
import { timingSafeEqual } from 'crypto';

function keyMatches(provided: string): boolean {
  const expected = process.env.ERP_API_KEY;
  if (!expected || expected.length < 32) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Returns the caller's actor name when the server key is valid, or null. */
export async function verifyErpRequest(req: NextRequest): Promise<{ actor: string } | null> {
  const key = req.headers.get('x-erp-key');
  if (key && keyMatches(key)) return { actor: 'erp-server' };
  return null;
}
