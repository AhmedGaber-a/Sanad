// src/lib/utils/communityUpload.ts
import { upload } from '@vercel/blob/client';
import { compressImageFile } from '@/lib/utils/compressImage';
import { compressVideoFile } from '@/lib/utils/compressVideo';

export type UploadKind = 'image' | 'video' | 'file';

// Final size after compression. Everything uploaded to the community is at most 40 MB.
export const UPLOAD_LIMIT_MB: Record<UploadKind, number> = {
  image: 40,
  video: 40,
  file: 40,
};

// Size a user may pick. Videos can be bigger than 40 MB because they get compressed before upload.
const INPUT_LIMIT_MB: Record<UploadKind, number> = {
  image: 40,
  video: 1024,
  file: 40,
};

// Returns an Arabic error message if the picked file is too large, otherwise null.
export function checkUploadSize(file: File, kind: UploadKind): string | null {
  if (file.size > INPUT_LIMIT_MB[kind] * 1024 * 1024) {
    return `حجم الملف يتجاوز الحد المسموح (${INPUT_LIMIT_MB[kind]} ميجابايت)`;
  }
  return null;
}

const EXT_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  zip: 'application/zip',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

// Community files are stored PRIVATE. The browser must open them through /api/community/file,
// which checks the login first. Returns the URL to use in img, video or a link.
export function communityFileSrc(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  if (url.includes('.blob.vercel-storage.com/')) {
    return `/api/community/file?url=${encodeURIComponent(url)}`;
  }
  // Allow local preview object URLs created with URL.createObjectURL()
  if (url.startsWith('blob:')) {
    return url;
  }
  // Reject protocol-relative URLs (e.g. '//evil.com')
  if (url.startsWith('//')) {
    return undefined;
  }
  // Only permit safe web protocols or relative asset paths; reject javascript:, data:, vbscript:, file:
  if (url.startsWith('https://') || url.startsWith('http://') || url.startsWith('/')) {
    return url;
  }
  return undefined;
}

// Uploads the file to Vercel Blob (private) and resolves with its blob URL.
export async function uploadCommunityFile(file: File, kind: UploadKind): Promise<string> {
  // Photos are shrunk first, long videos are re-encoded to fit 40 MB, documents go up as they are.
  let toSend = file;
  if (kind === 'image') toSend = await compressImageFile(file);
  if (kind === 'video') toSend = await compressVideoFile(file);
  const safeName = toSend.name.replace(/[^\w.-]+/g, '_');
  try {
    const ext = (toSend.name.split('.').pop() || '').toLowerCase();
    const contentType = toSend.type || EXT_TYPES[ext] || undefined;
    const blob = await upload(`community/${kind}/${safeName}`, toSend, {
      access: 'private',
      handleUploadUrl: '/api/community/upload',
      clientPayload: kind,
      contentType,
    });
    return blob.url;
  } catch (err) {
    const reason = err instanceof Error ? err.message : '';
    throw new Error(reason.startsWith('الفيديو') || reason.startsWith('المتصفح') ? reason : `تعذر رفع الملف${reason ? `: ${reason}` : ''}`);
  }
}
