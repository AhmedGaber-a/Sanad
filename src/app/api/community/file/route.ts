// src/app/api/community/file/route.ts
// Serves uploads stored in a PRIVATE Vercel Blob store.
// Security (F-13):
//  1. Requires authenticated session.
//  2. Pins allowed hostnames strictly to our configured Blob store (never forwards Bearer tokens to arbitrary hosts).
//  3. Rejects HTTP redirects so Bearer tokens cannot leak to third-party origins.
//  4. Verifies per-file database ownership / project / team / community authorization before streaming.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { canUseCommunity, GENERAL_COMMUNITY } from '@/lib/departments';
import {
  authorizeStudentForProjectDb,
  isInstructorAuthorizedForProject,
} from '@/lib/services/projectAccess';
import { resolveAllowedBlobHosts } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

const ALLOWED_PREFIX = '/community/';

export async function GET(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: 'سجّل دخولك الأول عشان تشوف الملف' }, { status: 401 });
  }

  const rawUrl = req.nextUrl.searchParams.get('url') || '';
  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: 'رابط غير صالح' }, { status: 400 });
  }

  const token = process.env.BLOB_READ_WRITE_TOKEN;
  const allowedHosts = resolveAllowedBlobHosts();
  if (!token || allowedHosts.size === 0) {
    return NextResponse.json({ error: 'خدمة الملفات غير مهيأة' }, { status: 500 });
  }

  // Strict URL & pinned host allowlist validation (prevents SSRF and Bearer token exfiltration)
  if (
    target.protocol !== 'https:' ||
    target.username ||
    target.password ||
    (target.port && target.port !== '443') ||
    !allowedHosts.has(target.hostname.toLowerCase()) ||
    !target.pathname.startsWith(ALLOWED_PREFIX) ||
    target.pathname.includes('..')
  ) {
    return NextResponse.json({ error: 'رابط غير صالح أو غير مصرح به' }, { status: 400 });
  }

  const canonicalUrl = `${target.origin}${target.pathname}`;
  const candidateUrls = Array.from(new Set([canonicalUrl, rawUrl.trim()]));

  // Per-file authorization check: user MUST be authorized for a database record referencing this file.
  let authorized = false;

  // 1. Check Community Posts
  const post = await prisma.post.findFirst({
    where: {
      OR: [
        { mediaUrl: { in: candidateUrls } },
        { fileUrl: { in: candidateUrls } },
      ],
    },
    select: {
      authorId: true,
      community: true,
      academicYear: true,
      moderationStatus: true,
    },
  });
  if (post) {
    if (post.authorId === user.id) {
      authorized = true;
    } else if (
      post.moderationStatus === 'APPROVED' &&
      canUseCommunity(user.college, post.community)
    ) {
      if (
        post.community === GENERAL_COMMUNITY ||
        user.userRole !== 'STUDENT' ||
        (user.academicYear !== null && post.academicYear === user.academicYear)
      ) {
        authorized = true;
      }
    }
  }

  // 2. Check Team Workspace Files (members or assigned instructor only)
  if (!authorized) {
    const teamFile = await prisma.teamFile.findFirst({
      where: { url: { in: candidateUrls } },
      select: {
        uploadedById: true,
        team: {
          select: {
            members: { where: { userId: user.id }, select: { userId: true } },
            project: {
              select: {
                id: true,
                academicOfferingId: true,
                isPublished: true,
                visibility: true,
              },
            },
          },
        },
      },
    });
    if (teamFile) {
      if (user.userRole === 'STUDENT') {
        if (
          teamFile.team.members.length > 0 &&
          teamFile.team.project &&
          (await authorizeStudentForProjectDb(user, teamFile.team.project)).allowed
        ) {
          authorized = true;
        }
      } else if (user.userRole === 'INSTRUCTOR') {
        if (await isInstructorAuthorizedForProject(user.id, teamFile.team.project)) {
          authorized = true;
        }
      }
    }
  }

  // 3. Check Team Submissions (members or assigned instructor only)
  if (!authorized) {
    const teamSub = await prisma.teamSubmission.findFirst({
      where: { url: { in: candidateUrls } },
      select: {
        team: {
          select: {
            members: { where: { userId: user.id }, select: { userId: true } },
            project: {
              select: {
                id: true,
                academicOfferingId: true,
                isPublished: true,
                visibility: true,
              },
            },
          },
        },
      },
    });
    if (teamSub) {
      if (user.userRole === 'STUDENT') {
        if (
          teamSub.team.members.length > 0 &&
          teamSub.team.project &&
          (await authorizeStudentForProjectDb(user, teamSub.team.project)).allowed
        ) {
          authorized = true;
        }
      } else if (user.userRole === 'INSTRUCTOR') {
        if (await isInstructorAuthorizedForProject(user.id, teamSub.team.project)) {
          authorized = true;
        }
      }
    }
  }

  // 4. Check Solo Submissions (owner student or assigned instructor only)
  if (!authorized) {
    const soloSub = await prisma.soloSubmission.findFirst({
      where: { url: { in: candidateUrls } },
      select: {
        userId: true,
        project: {
          select: {
            id: true,
            academicOfferingId: true,
            isPublished: true,
            visibility: true,
          },
        },
      },
    });
    if (soloSub) {
      if (user.userRole === 'STUDENT' && soloSub.userId === user.id) {
        authorized = true;
      } else if (user.userRole === 'INSTRUCTOR') {
        if (await isInstructorAuthorizedForProject(user.id, soloSub.project)) {
          authorized = true;
        }
      }
    }
  }

  // 5. Check Skill-Exchange Collaboration Files (participants only)
  if (!authorized) {
    const collabItem = await prisma.collabItem.findFirst({
      where: { url: { in: candidateUrls } },
      select: {
        room: {
          select: { userAId: true, userBId: true },
        },
      },
    });
    if (collabItem && (collabItem.room.userAId === user.id || collabItem.room.userBId === user.id)) {
      authorized = true;
    }
  }

  // 6. Check Owner's Prior Project Files or User Avatar / Resume
  if (!authorized) {
    const prior = await prisma.priorProject.findFirst({
      where: { fileUrl: { in: candidateUrls }, userId: user.id },
      select: { id: true },
    });
    if (prior) {
      authorized = true;
    }
  }

  if (!authorized) {
    const userAsset = await prisma.user.findFirst({
      where: {
        OR: [
          { avatar: { in: candidateUrls } },
          { id: user.id, resumeUrl: { in: candidateUrls } },
        ],
      },
      select: { id: true },
    });
    if (userAsset) {
      authorized = true;
    }
  }

  if (!authorized) {
    return NextResponse.json({ error: 'غير مصرح لك بالوصول إلى هذا الملف' }, { status: 403 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(target.toString(), {
      headers: { authorization: `Bearer ${token}` },
      cache: 'no-store',
      redirect: 'error',
    });
  } catch {
    return NextResponse.json({ error: 'تعذر جلب الملف بأمان' }, { status: 502 });
  }

  if (!upstream.ok || !upstream.body) {
    return NextResponse.json({ error: 'الملف غير موجود' }, { status: 404 });
  }

  const headers = new Headers();
  headers.set('Content-Type', upstream.headers.get('content-type') || 'application/octet-stream');
  const length = upstream.headers.get('content-length');
  if (length) headers.set('Content-Length', length);
  headers.set('Cache-Control', 'private, no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(upstream.body, { status: 200, headers });
}
