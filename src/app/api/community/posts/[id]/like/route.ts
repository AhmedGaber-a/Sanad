// src/app/api/community/posts/[id]/like/route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { canUseCommunity } from '@/lib/departments';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const postId = params.id;
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً للإعجاب' }, { status: 401 });
    }
    const userId = authUser.id;

    const target = await prisma.post.findUnique({
      where: { id: postId },
      select: { community: true, authorId: true },
    });
    if (!target) {
      return NextResponse.json({ error: 'المنشور غير موجود' }, { status: 404 });
    }
    if (!canUseCommunity(authUser.college, target.community)) {
      return NextResponse.json({ error: 'هذا المنشور في مجتمع قسم آخر' }, { status: 403 });
    }

    const existing = await prisma.postLike.findUnique({
      where: {
        postId_userId: {
          postId,
          userId,
        },
      },
    });

    let liked = false;
    if (existing) {
      await prisma.postLike.deleteMany({
        where: { postId, userId },
      });
      liked = false;
    } else {
      let createdNewLike = false;
      try {
        await prisma.postLike.create({
          data: {
            postId,
            userId,
          },
        });
        createdNewLike = true;
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? (err as { code?: unknown }).code
            : undefined;
        // Concurrent double-tap can hit unique (postId, userId) constraint; treat as idempotent like.
        if (code !== 'P2002') throw err;
      }
      liked = true;

      if (createdNewLike && target.authorId !== userId) {
        await prisma.notification.create({
          data: {
            userId: target.authorId,
            senderId: userId,
            category: 'community',
            title: 'إعجاب جديد بمنشورك',
            message: `${authUser.name} أُعجب بمنشورك.`,
            messageAr: `${authUser.name} أُعجب بمنشورك.`,
            actionUrl: `/community#post-${postId}`,
          },
        });
      }
    }

    const totalLikes = await prisma.postLike.count({ where: { postId } });

    return NextResponse.json({ success: true, liked, count: totalLikes });
  } catch (error) {
    console.error('Toggle like error:', error);
    return NextResponse.json({ error: 'Failed to toggle like' }, { status: 500 });
  }
}
