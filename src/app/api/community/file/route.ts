// src/app/api/community/file/route.ts
// Serves community uploads stored in a PRIVATE Vercel Blob store.
// Only logged-in users can open them: the server checks the session first,
// then fetches the file with the store's read-write token and streams it back.
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/services/authService';

export const dynamic = 'force-dynamic';

const BLOB_HOST_SUFFIX = '.blob.vercel-storage.com';
const ALLOWED_PREFIX = '/community/';

export async function GET(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: 'سجّل دخولك الأول عشان تشوف الملف' }, { status: 401 });
  }

  // Only accept links that point to our own blob store, so this route cannot be used as an open proxy.
  let target: URL;
  try {
    target = new URL(req.nextUrl.searchParams.get('url') || '');
  } catch {
    return NextResponse.json({ error: 'رابط غير صالح' }, { status: 400 });
  }
  if (
    target.protocol !== 'https:' ||
    !target.hostname.endsWith(BLOB_HOST_SUFFIX) ||
    !target.pathname.startsWith(ALLOWED_PREFIX)
  ) {
    return NextResponse.json({ error: 'رابط غير صالح' }, { status: 400 });
  }

  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    return NextResponse.json({ error: 'خدمة الملفات غير مهيأة' }, { status: 500 });
  }

  const upstream = await fetch(target.toString(), {
    headers: { authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!upstream.ok || !upstream.body) {
    return NextResponse.json({ error: 'الملف غير موجود' }, { status: 404 });
  }

  const headers = new Headers();
  headers.set('Content-Type', upstream.headers.get('content-type') || 'application/octet-stream');
  const length = upstream.headers.get('content-length');
  if (length) headers.set('Content-Length', length);
  headers.set('Cache-Control', 'private, max-age=3600');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(upstream.body, { status: 200, headers });
}
