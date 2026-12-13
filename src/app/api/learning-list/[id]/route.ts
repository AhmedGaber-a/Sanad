// src/app/api/learning-list/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { extractYouTubePlaylistId, extractYouTubeVideoId, importYouTubeLessons } from '@/lib/services/youtubeService';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const authUser = await getAuthUser(req);
  const resource = await prisma.learningResourceItem.findUnique({
    where: { id: params.id },
    include: {
      lessons: { orderBy: { order: 'asc' } },
    },
  });

  if (!resource || resource.status !== 'PUBLISHED') {
    return NextResponse.json({ error: 'المورد غير موجود أو غير منشور' }, { status: 404 });
  }

  let lessons = resource.lessons;
  const ytVideo = extractYouTubeVideoId(resource.resourceUrl);
  const ytList = extractYouTubePlaylistId(resource.resourceUrl);
  if (lessons.length === 0 && (resource.resourceType === 'VIDEO' || ytVideo || ytList)) {
    if (ytVideo || ytList) {
      const imported = await importYouTubeLessons(resource.resourceUrl);
      if (imported.lessons.length > 0) {
        await prisma.learningResourceLesson.createMany({
          data: imported.lessons.map((l) => ({
            resourceId: resource.id,
            order: l.order,
            title: l.title,
            videoUrl: l.videoUrl,
            youtubeVideoId: l.youtubeVideoId,
            isExternal: true,
          })),
        });
        lessons = await prisma.learningResourceLesson.findMany({
          where: { resourceId: resource.id },
          orderBy: { order: 'asc' },
        });
      } else if (ytList) {
        lessons = [
          await prisma.learningResourceLesson.create({
            data: {
              resourceId: resource.id,
              order: 0,
              title: resource.title,
              videoUrl: resource.resourceUrl,
              youtubeVideoId: `playlist:${ytList}`,
              isExternal: true,
            },
          }),
        ];
      }
    } else {
      lessons = [
        await prisma.learningResourceLesson.create({
          data: {
            resourceId: resource.id,
            order: 0,
            title: resource.title,
            videoUrl: resource.resourceUrl,
            isExternal: resource.isExternal,
          },
        }),
      ];
    }
  }

  const progressRows = authUser
    ? await prisma.learningLessonProgress.findMany({
        where: {
          studentId: authUser.id,
          lessonId: { in: lessons.map((l) => l.id) },
        },
      })
    : [];

  const progMap = new Map(progressRows.map((p) => [p.lessonId, p]));

  const serializedLessons = lessons.map((lesson, idx) => {
    const prog = progMap.get(lesson.id);
    const prevLesson = idx > 0 ? lessons[idx - 1] : null;
    const prevProg = prevLesson ? progMap.get(prevLesson.id) : null;
    const unlocked = idx === 0 || Boolean(prevProg?.passed);
    return {
      id: lesson.id,
      order: lesson.order,
      title: lesson.title,
      videoUrl: lesson.videoUrl,
      youtubeVideoId: lesson.youtubeVideoId,
      isExternal: lesson.isExternal,
      durationLabel: lesson.durationLabel,
      unlocked,
      passed: Boolean(prog?.passed),
      bestScore: prog?.bestScore ?? null,
      attemptsCount: prog?.attemptsCount ?? 0,
      cheatingLockCount: prog?.cheatingLockCount ?? 0,
      isLocked: Boolean(prog?.isLocked),
    };
  });

  const enrolled = authUser
    ? Boolean(
        await prisma.studentLearningListEntry.findUnique({
          where: { studentId_resourceId: { studentId: authUser.id, resourceId: resource.id } },
          select: { id: true },
        })
      )
    : false;

  return NextResponse.json({
    enrolled,
    resource: {
      id: resource.id,
      title: resource.title,
      titleEn: resource.titleEn,
      description: resource.description,
      category: resource.category,
      learningObjective: resource.learningObjective,
      level: resource.level,
      durationLabel: resource.durationLabel,
      resourceType: resource.resourceType,
      resourceUrl: resource.resourceUrl,
      isExternal: resource.isExternal,
      courseCode: resource.courseCode,
    },
    lessons: serializedLessons,
  });
}
