// src/app/api/community/upload/route.ts
import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { getAuthUser } from '@/lib/services/authService';

export const dynamic = 'force-dynamic';

// Max file sizes (in bytes)
const MAX_SIZES = {
  image: 10 * 1024 * 1024,      // 10 MB
  video: 50 * 1024 * 1024,      // 50 MB
  file: 25 * 1024 * 1024,       // 25 MB
};

// Allowed MIME types and extensions
const ALLOWED_TYPES: Record<string, { category: 'image' | 'video' | 'file'; ext: string }> = {
  'image/jpeg': { category: 'image', ext: 'jpg' },
  'image/jpg': { category: 'image', ext: 'jpg' },
  'image/png': { category: 'image', ext: 'png' },
  'image/webp': { category: 'image', ext: 'webp' },
  'image/gif': { category: 'image', ext: 'gif' },
  'video/mp4': { category: 'video', ext: 'mp4' },
  'video/webm': { category: 'video', ext: 'webm' },
  'video/quicktime': { category: 'video', ext: 'mov' },
  'application/pdf': { category: 'file', ext: 'pdf' },
  'application/msword': { category: 'file', ext: 'doc' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { category: 'file', ext: 'docx' },
  'application/vnd.ms-powerpoint': { category: 'file', ext: 'ppt' },
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': { category: 'file', ext: 'pptx' },
  'application/vnd.ms-excel': { category: 'file', ext: 'xls' },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': { category: 'file', ext: 'xlsx' },
  'application/zip': { category: 'file', ext: 'zip' },
  'application/x-zip-compressed': { category: 'file', ext: 'zip' },
  'text/plain': { category: 'file', ext: 'txt' },
};

/**
 * Validate magic bytes / file header signature to prevent spoofing
 */
function validateMagicBytes(buffer: Buffer, mime: string): boolean {
  if (buffer.length < 4) return false;

  // JPEG: FF D8 FF
  if (mime.includes('jpeg') || mime.includes('jpg')) {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  // PNG: 89 50 4E 47
  if (mime.includes('png')) {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  // GIF: 47 49 46
  if (mime.includes('gif')) {
    return buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46;
  }
  // WebP: RIFF ... WEBP
  if (mime.includes('webp')) {
    const isRiff = buffer.toString('ascii', 0, 4) === 'RIFF';
    const isWebp = buffer.length >= 12 && buffer.toString('ascii', 8, 12) === 'WEBP';
    return isRiff && isWebp;
  }
  // PDF: %PDF (25 50 44 46)
  if (mime.includes('pdf')) {
    return buffer.toString('ascii', 0, 4) === '%PDF';
  }
  // ZIP / DOCX / PPTX / XLSX: PK.. (50 4B 03 04 or 50 4B 05 06)
  if (
    mime.includes('zip') ||
    mime.includes('word') ||
    mime.includes('presentation') ||
    mime.includes('spreadsheet') ||
    mime.includes('officedocument')
  ) {
    return buffer[0] === 0x50 && buffer[1] === 0x4b;
  }
  // MP4 / MOV: ftyp box
  if (mime.includes('mp4') || mime.includes('quicktime')) {
    if (buffer.length >= 12) {
      const brand = buffer.toString('ascii', 4, 8);
      return brand === 'ftyp' || brand === 'moov';
    }
    return true;
  }
  // WebM / MKV: 1A 45 DF A3
  if (mime.includes('webm')) {
    return buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3;
  }
  // Plain text
  if (mime.includes('text/plain')) {
    return true;
  }

  return true;
}

/**
 * Sanitize original file name to prevent path traversal and script execution
 */
function sanitizeOriginalName(rawName: string): string {
  const base = path.basename(rawName);
  return base
    .replace(/[^\w\s.-]/gi, '_')
    .replace(/\.{2,}/g, '.')
    .trim()
    .slice(0, 100);
}

export async function POST(req: NextRequest) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً لرفع الملفات' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'لم يتم العثور على أي ملف للرفع' }, { status: 400 });
    }

    const rawMime = (file.type || '').toLowerCase();
    const typeConfig = ALLOWED_TYPES[rawMime];

    if (!typeConfig) {
      return NextResponse.json(
        {
          error: 'نوع الملف غير مدعوم. الأنواع المدعومة: صور (JPG, PNG, WebP, GIF)، فيديوهات (MP4, WebM)، مستندات (PDF, Word, PPTX, Excel, ZIP, TXT).',
        },
        { status: 400 }
      );
    }

    const category = typeConfig.category;
    const maxAllowed = MAX_SIZES[category];

    if (file.size > maxAllowed) {
      const maxMb = (maxAllowed / (1024 * 1024)).toFixed(0);
      return NextResponse.json(
        { error: `حجم الملف يتجاوز الحد الأقصى المسموح به لهذا النوع وهو ${maxMb} ميجابايت.` },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Verify magic bytes
    if (!validateMagicBytes(buffer, rawMime)) {
      return NextResponse.json(
        { error: 'محتوى الملف غير متطابق مع الامتداد المصرح به. تم إلغاء الرفع لأسباب أمنية.' },
        { status: 400 }
      );
    }

    const safeOriginalName = sanitizeOriginalName(file.name || `file.${typeConfig.ext}`);
    const uniqueSuffix = crypto.randomUUID();
    const storedFileName = `${category}_${Date.now()}_${uniqueSuffix}.${typeConfig.ext}`;

    let publicUrl = '';

    // Check if Vercel Blob storage is configured
    if (process.env.BLOB_READ_WRITE_TOKEN) {
      try {
        const { put } = await import('@vercel/blob');
        const blob = await put(storedFileName, buffer, {
          access: 'public',
          contentType: rawMime,
        });
        publicUrl = blob.url;
      } catch (blobErr) {
        console.warn('Vercel Blob upload failed, falling back to local disk storage:', blobErr);
      }
    }

    // Fallback to local storage (e.g. for development or self-hosting)
    if (!publicUrl) {
      const uploadDir = path.join(process.cwd(), 'public', 'uploads');
      if (!fs.existsSync(uploadDir)) {
        await fs.promises.mkdir(uploadDir, { recursive: true });
      }
      const filePath = path.join(uploadDir, storedFileName);
      await fs.promises.writeFile(filePath, buffer);
      publicUrl = `/uploads/${storedFileName}`;
    }

    const sizeInKB = Math.round(file.size / 1024);
    const sizeDisplay = sizeInKB > 1024 ? `${(sizeInKB / 1024).toFixed(1)} MB` : `${sizeInKB} KB`;

    return NextResponse.json(
      {
        success: true,
        message: 'تم رفع الملف بنجاح',
        url: publicUrl,
        fileName: safeOriginalName,
        fileType: category,
        fileExt: typeConfig.ext,
        size: sizeDisplay,
        bytes: file.size,
        mimeType: rawMime,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Community upload endpoint error:', err);
    return NextResponse.json(
      { error: 'حدث خطأ أثناء معالجة وحفظ الملف على الخادم. يرجى المحاولة مرة أخرى.' },
      { status: 500 }
    );
  }
}
