// src/app/api/learning-list/route.ts
// GET /api/learning-list?category=&search=&courseCode=&resourceType=&projectId=
// Public/student read endpoint for PUBLISHED Learning List resources.
// When authenticated as a student, also includes personal saved & completed resource IDs.
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { isMissingTableError, LEARNING_CATEGORIES } from '@/lib/services/learningListService';
import { normalizeCourseCode } from '@/lib/data/courses';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = (searchParams.get('category') || '').trim().toUpperCase();
  const search = (searchParams.get('search') || '').trim().toLowerCase();
  const courseCodeFilter = normalizeCourseCode(searchParams.get('courseCode'));
  const resourceType = (searchParams.get('resourceType') || '').trim().toUpperCase();
  const projectId = (searchParams.get('projectId') || '').trim();

  const authUser = await getAuthUser(req).catch(() => null);

  try {
    const items = await prisma.learningResourceItem.findMany({
      where: {
        status: 'PUBLISHED',
        ...(category && category !== 'ALL' ? { category } : {}),
        ...(resourceType && resourceType !== 'ALL' ? { resourceType: resourceType as never } : {}),
        ...(projectId ? { projectId } : {}),
      },
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
      take: 150,
    });

    const filtered = items.filter((item) => {
      if (courseCodeFilter && normalizeCourseCode(item.courseCode) !== courseCodeFilter) {
        return false;
      }
      if (search) {
        const hay = `${item.title} ${item.titleEn || ''} ${item.description} ${item.learningObjective || ''} ${item.courseCode || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    let personalEntries: Array<{ resourceId: string; completed: boolean; completedAt: Date | null; notes: string | null }> = [];
    if (authUser && authUser.userRole === 'STUDENT') {
      personalEntries = await prisma.studentLearningListEntry.findMany({
        where: { studentId: authUser.id },
        select: { resourceId: true, completed: true, completedAt: true, notes: true },
      });
    }

    const entryMap = new Map(personalEntries.map((e) => [e.resourceId, e]));

    const serialized = filtered.map((item) => {
      const entry = entryMap.get(item.id);
      return {
        id: item.id,
        title: item.title,
        titleEn: item.titleEn,
        description: item.description,
        category: item.category,
        learningObjective: item.learningObjective,
        level: item.level,
        durationLabel: item.durationLabel,
        resourceType: item.resourceType,
        resourceUrl: item.resourceUrl,
        isExternal: item.isExternal,
        courseCode: item.courseCode,
        academicOfferingId: item.academicOfferingId,
        projectId: item.projectId,
        ownerType: item.ownerType,
        publishedAt: item.publishedAt?.toISOString() ?? null,
        saved: Boolean(entry),
        completed: Boolean(entry?.completed),
        completedAt: entry?.completedAt?.toISOString() ?? null,
      };
    });

    return NextResponse.json(
      {
        items: serialized,
        categories: LEARNING_CATEGORIES,
        savedCount: personalEntries.length,
        completedCount: personalEntries.filter((e) => e.completed).length,
        schemaPending: false,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (err) {
    if (isMissingTableError(err)) {
      return NextResponse.json(
        {
          items: [],
          categories: LEARNING_CATEGORIES,
          savedCount: 0,
          completedCount: 0,
          schemaPending: true,
        },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }
    console.error('Fetch learning list error:', err);
    return NextResponse.json({ error: 'تعذر تحميل قائمة التعلم' }, { status: 500 });
  }
}
