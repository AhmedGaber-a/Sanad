// src/app/api/community/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { PUBLIC_USER_SELECT } from '@/lib/services/publicUser';
import { sanitizeSafeUrl, sanitizeUserText, validateTextContent } from '@/lib/utils/sanitize';
import { classifyCommunityPost } from '@/lib/services/aiModeration';

export const dynamic = 'force-dynamic';

const ALLOWED_MEDIA_TYPES = new Set(['image', 'video', 'file']);

// Files are uploaded straight to Vercel Blob by the browser; the server only stores their URLs.
// A base64 payload means the client skipped the upload, so it is refused here.
function hasInlineData(...urls: (string | null | undefined)[]): boolean {
  return urls.some((u) => typeof u === 'string' && (u.startsWith('data:') || u.startsWith('blob:')));
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً' }, { status: 401 });
    }

    const post = await prisma.post.findUnique({
      where: { id: params.id },
      include: { author: { select: PUBLIC_USER_SELECT } },
    });

    if (!post) {
      return NextResponse.json({ error: 'المنشور غير موجود' }, { status: 404 });
    }

    if (post.authorId !== authUser.id) {
      return NextResponse.json(
        { error: 'غير مصرح لك بتعديل هذا المنشور. التعديل متاح فقط لصاحب المنشور.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const rawContent = body.content !== undefined ? body.content : body.text;
    const rawContentAr = body.contentAr !== undefined ? body.contentAr : undefined;
    let mediaType = body.mediaType !== undefined ? body.mediaType : undefined;
    let mediaUrl = body.mediaUrl !== undefined ? body.mediaUrl : undefined;
    let fileName = body.fileName !== undefined ? body.fileName : undefined;
    let fileUrl = body.fileUrl !== undefined ? body.fileUrl : undefined;

    if (mediaType !== undefined && mediaType !== null) {
      if (typeof mediaType !== 'string' || !ALLOWED_MEDIA_TYPES.has(mediaType)) {
        return NextResponse.json({ error: 'نوع الوسائط غير صالح' }, { status: 400 });
      }
    }

    if (hasInlineData(mediaUrl, fileUrl)) {
      return NextResponse.json({ error: 'ارفع الملف أولاً ثم انشر المنشور' }, { status: 400 });
    }

    if (mediaUrl !== undefined && mediaUrl !== null && mediaUrl !== '') {
      const safeMediaUrl = sanitizeSafeUrl(mediaUrl);
      if (!safeMediaUrl) {
        return NextResponse.json(
          { error: 'رابط الوسائط غير صالح أو يحتوي على بروتوكول غير آمن' },
          { status: 400 }
        );
      }
      mediaUrl = safeMediaUrl;
    } else if (mediaUrl === '') {
      mediaUrl = null;
    }

    if (fileUrl !== undefined && fileUrl !== null && fileUrl !== '') {
      const safeFileUrl = sanitizeSafeUrl(fileUrl);
      if (!safeFileUrl) {
        return NextResponse.json(
          { error: 'رابط الملف غير صالح أو يحتوي على بروتوكول غير آمن' },
          { status: 400 }
        );
      }
      fileUrl = safeFileUrl;
    } else if (fileUrl === '') {
      fileUrl = null;
    }

    if (typeof fileName === 'string') {
      fileName = fileName.trim()
        ? sanitizeUserText(fileName).replace(/[\\/]+/g, '_').slice(0, 200)
        : null;
    }

    if (mediaType === 'file' && !fileUrl && mediaUrl) {
      fileUrl = mediaUrl;
    }

    const effectiveMediaUrl = mediaUrl !== undefined ? mediaUrl : post.mediaUrl;
    const effectiveFileUrl = fileUrl !== undefined ? fileUrl : post.fileUrl;
    const hasMedia = Boolean(effectiveMediaUrl || effectiveFileUrl);

    let sanitizedContent: string | undefined;
    if (rawContent !== undefined) {
      const validation = validateTextContent(rawContent, {
        maxLength: 5000,
        required: !hasMedia,
        fieldName: 'محتوى المنشور',
      });
      if (!validation.valid) {
        return NextResponse.json({ error: validation.error }, { status: 400 });
      }
      sanitizedContent = validation.sanitized;
    }

    let sanitizedContentAr: string | null | undefined;
    if (rawContentAr !== undefined) {
      if (rawContentAr === null || (typeof rawContentAr === 'string' && !rawContentAr.trim())) {
        sanitizedContentAr = null;
      } else {
        const arValidation = validateTextContent(rawContentAr, {
          maxLength: 5000,
          required: false,
          fieldName: 'النص العربي للمنشور',
        });
        if (!arValidation.valid) {
          return NextResponse.json({ error: arValidation.error }, { status: 400 });
        }
        sanitizedContentAr = arValidation.sanitized;
      }
    }

    const finalContent = sanitizedContent !== undefined ? sanitizedContent : post.content;
    const hasContent = Boolean(finalContent && finalContent.trim());

    if (!hasContent && !hasMedia) {
      return NextResponse.json({ error: 'محتوى المنشور لا يمكن أن يكون فارغاً بدون مرفق' }, { status: 400 });
    }

    // Re-run AI moderation when post text is edited so edits cannot bypass moderation
    let moderationUpdate: { moderationStatus?: 'PENDING' | 'APPROVED' | 'REMOVED'; moderationNote?: string | null } = {};
    if (sanitizedContent !== undefined && sanitizedContent !== post.content) {
      const screening = sanitizedContent
        ? await classifyCommunityPost(sanitizedContent)
        : { verdict: 'UNCERTAIN' as const, reason: '' };
      if (screening.verdict === 'NOT_SCIENTIFIC') {
        moderationUpdate = {
          moderationStatus: 'PENDING',
          moderationNote: (screening.reason || 'AI: not academic').slice(0, 500),
        };
      }
    }

    const updated = await prisma.post.update({
      where: { id: params.id },
      data: {
        content: sanitizedContent,
        contentAr: sanitizedContentAr,
        mediaType: mediaType !== undefined ? mediaType : undefined,
        mediaUrl: mediaUrl !== undefined ? mediaUrl : undefined,
        fileName: fileName !== undefined ? fileName : undefined,
        fileUrl: fileUrl !== undefined ? fileUrl : undefined,
        ...moderationUpdate,
      },
      include: {
        author: { select: PUBLIC_USER_SELECT },
        likes: {
          include: {
            user: { select: PUBLIC_USER_SELECT },
          },
        },
        comments: {
          include: {
            author: { select: PUBLIC_USER_SELECT },
            replies: {
              include: {
                author: { select: PUBLIC_USER_SELECT },
              },
              orderBy: { createdAt: 'asc' },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    const diffMs = Date.now() - new Date(updated.createdAt).getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const timeAgo = diffHours <= 0 ? 'Just now' : `${diffHours} hours ago`;
    const timeAgoAr = diffHours <= 0 ? 'دلوقتي حالا' : `من ${diffHours} ساعات`;

    return NextResponse.json({
      id: updated.id,
      authorId: updated.authorId,
      author: updated.author.name,
      authorAvatar: updated.author.avatar || '',
      authorAvatarType: updated.author.avatarType,
      authorDetails: {
        id: updated.author.id,
        name: updated.author.name,
        fullName: updated.author.fullName,
        avatar: updated.author.avatar || '',
        avatarType: updated.author.avatarType,
        college: updated.author.college,
        specialty: updated.author.specialty,
      },
      role: `${updated.author.college}`,
      content: updated.content,
      contentAr: updated.contentAr,
      mediaType: updated.mediaType as 'image' | 'video' | 'file' | null | undefined,
      mediaUrl: updated.mediaUrl,
      fileName: updated.fileName,
      fileUrl: updated.fileUrl,
      likes: updated.likes ? updated.likes.map((like) => like.user?.name || '') : [],
      comments: updated.comments
        ? updated.comments.map((comment) => ({
            id: comment.id,
            author: comment.author?.name || '',
            authorAvatar: comment.author?.avatar || '',
            authorAvatarType: comment.author?.avatarType,
            text: comment.text,
            textAr: comment.textAr,
            timeAgo: 'Recently',
            replies: comment.replies
              ? comment.replies.map((reply) => ({
                  id: reply.id,
                  author: reply.author?.name || '',
                  authorAvatar: reply.author?.avatar || '',
                  authorAvatarType: reply.author?.avatarType,
                  text: reply.text,
                  textAr: reply.textAr,
                }))
              : [],
          }))
        : [],
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
      timeAgo,
      timeAgoAr,
    });
  } catch (error) {
    console.error('Update community post error:', error);
    return NextResponse.json({ error: 'فشل تعديل المنشور' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, ctx: { params: { id: string } }) {
  return PATCH(req, ctx);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً' }, { status: 401 });
    }

    const post = await prisma.post.findUnique({
      where: { id: params.id },
    });

    if (!post) {
      return NextResponse.json({ error: 'المنشور غير موجود' }, { status: 404 });
    }

    // Only the post author can delete
    if (post.authorId !== authUser.id) {
      return NextResponse.json({ error: 'غير مصرح لك بحذف هذا المنشور' }, { status: 403 });
    }

    await prisma.post.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ success: true, message: 'تم حذف المنشور بنجاح' });
  } catch (error) {
    console.error('Delete community post error:', error);
    return NextResponse.json({ error: 'فشل حذف المنشور' }, { status: 500 });
  }
}
