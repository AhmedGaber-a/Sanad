// src/app/api/erp/v2/learning-list/youtube-import/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { verifyErpRequest } from '@/lib/services/erpAuth';
import { importYouTubeLessons } from '@/lib/services/youtubeService';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const erp = await verifyErpRequest(req, { allowedModes: ['HMAC', 'STAFF_JWT'], rawBody });
  if (!erp) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { url?: string } = {};
  try {
    body = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const url = typeof body.url === 'string' ? body.url.trim() : '';
  if (!url) {
    return NextResponse.json({ error: 'رابط يوتيوب مطلوب' }, { status: 400 });
  }

  const result = await importYouTubeLessons(url);
  if (result.lessons.length === 0) {
    return NextResponse.json({ error: 'تعذر استخراج دروس من رابط يوتيوب المحدد' }, { status: 400 });
  }

  return NextResponse.json(result);
}
