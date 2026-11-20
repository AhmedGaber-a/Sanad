// src/app/api/peers/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { connectionWith } from '@/lib/services/connections';
import { availabilityOf } from '@/lib/services/availability';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Student profiles are for logged-in students only.
    const viewer = await getAuthUser(req);
    if (!viewer) {
      return NextResponse.json({ error: 'سجّل دخولك عشان تشوف البروفايل' }, { status: 401 });
    }

    const peerId = params.id;

    const user = await prisma.user.findFirst({
      where: {
        id: peerId,
        isVerified: true,
        userRole: 'STUDENT',
      },
      select: {
        id: true,
        name: true,
        fullName: true,
        discipline: true,
        specialty: true,
        college: true,
        avatar: true,
        avatarType: true,
        skills: true,
        bio: true,
        points: true,
        matchScore: true,
        availableForSwaps: true,
        availableForProjects: true,
        priorProjects: {
          take: 25,
          select: {
            id: true,
            title: true,
            skill: true,
            desc: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'Peer not found' }, { status: 404 });
    }

    const connection = await connectionWith(viewer.id, user.id);
    const availability = await availabilityOf(user);

    const peer = {
      id: user.id,
      connection,
      availability,
      name: user.name,
      fullName: user.fullName,
      discipline: user.discipline || user.college,
      specialty: user.specialty,
      college: user.college,
      avatar: user.avatar || '',
      avatarType: user.avatarType,
      skills: user.skills,
      bio: user.bio || '',
      points: user.points,
      matchScore: user.matchScore ?? 85,
      isFriend: false,
      projects: user.priorProjects.map((p) => ({
        id: p.id,
        title: p.title,
        skill: p.skill,
        description: p.desc,
        image: '/assets/illustrations/feature_practical.jpg',
      })),
    };

    return NextResponse.json(
      { peer },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    console.error('Fetch peer error:', error);
    return NextResponse.json({ error: 'Failed to fetch peer details' }, { status: 500 });
  }
}
