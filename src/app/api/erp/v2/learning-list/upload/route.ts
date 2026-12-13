// src/app/api/erp/v2/learning-list/upload/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import { verifyErpRequest } from '@/lib/services/erpAuth';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 100 * 1024 * 1024; // 100 MB
const ALLOWED_EXT = new Set(['mp4', 'webm', 'mov', 'm4v', 'pdf', 'doc', 'docx', 'ppt', 'pptx']);

export async function POST(req: NextRequest) {
  const erp = await verifyErpRequest(req, { allowedModes: ['HMAC', 'STAFF_JWT'] });
  if (!erp) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      { error: 'تخزين الملفات غير مفعّل على الخادم (BLOB_READ_WRITE_TOKEN)' },
      { status: 503 }
    );
  }

  try {
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'الملف مطلوب' }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'حجم الملف يجب أن يكون أقل من 100 ميجابايت' }, { status: 400 });
    }

    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!ALLOWED_EXT.has(ext)) {
      return NextResponse.json({ error: 'صيغة الملف غير مدعومة (mp4, webm, mov, pdf, doc, ppt)' }, { status: 400 });
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const blob = await put(`learning-list/${Date.now()}-${safeName}`, file, {
      access: 'public',
      addRandomSuffix: true,
    });

    const isVideo = ['mp4', 'webm', 'mov', 'm4v'].includes(ext);
    const resourceType = isVideo ? 'VIDEO' : ext === 'pdf' ? 'PDF' : 'DOCUMENT';

    return NextResponse.json({
      url: blob.url,
      fileName: file.name,
      resourceType,
      isExternal: false,
    });
  } catch (err) {
    console.error('[ERP v2] learning-list upload failed:', err);
    return NextResponse.json({ error: 'فشل رفع الملف' }, { status: 500 });
  }
}
