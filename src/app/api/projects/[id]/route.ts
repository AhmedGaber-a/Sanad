// src/app/api/projects/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import {
  authorizeStudentForProjectDb,
  isInstructorAuthorizedForProject,
} from '@/lib/services/projectAccess';
import { resolveCourseCode } from '@/lib/services/academicData';
import { communityFileSrc } from '@/lib/utils/communityUpload';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً للوصول إلى تفاصيل المشروع.' }, { status: 401 });
    }

    const projectParam = params.id;
    const currentUserId = authUser.id;

    // Search project by slug or cuid id with bounded nested relations (F-28)
    const project = await prisma.project.findFirst({
      where: {
        OR: [{ slug: projectParam }, { id: projectParam }],
      },
      include: {
        academicOffering: {
          include: {
            course: true,
          },
        },
        teams: {
          include: {
            members: {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    fullName: true,
                    avatar: true,
                    avatarType: true,
                    college: true,
                    specialty: true,
                  },
                },
              },
              orderBy: { joinedAt: 'asc' },
            },
            messages: {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    avatar: true,
                    avatarType: true,
                  },
                },
              },
              orderBy: { createdAt: 'desc' },
              take: 200,
            },
            files: {
              include: {
                uploadedBy: {
                  select: {
                    id: true,
                    name: true,
                    avatar: true,
                  },
                },
              },
              orderBy: { createdAt: 'desc' },
              take: 100,
            },
          },
          orderBy: { createdAt: 'asc' },
          take: 50,
        },
        soloSubmissions: {
          where: authUser.userRole === 'STUDENT' ? { userId: currentUserId } : undefined,
          include: {
            user: {
              select: {
                id: true,
                name: true,
                fullName: true,
                avatar: true,
                avatarType: true,
                college: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
      },
    });

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    // Strict fail-closed Project Visibility & Authorization Policy (F-10, F-15)
    if (authUser.userRole === 'STUDENT') {
      const authCheck = await authorizeStudentForProjectDb(authUser, project);
      if (!authCheck.allowed) {
        return NextResponse.json(
          { error: authCheck.error || 'عذراً، هذا المشروع غير متاح لك حالياً.' },
          { status: authCheck.status }
        );
      }
    } else if (authUser.userRole === 'INSTRUCTOR') {
      const assigned = await isInstructorAuthorizedForProject(currentUserId, project);
      if (!assigned) {
        return NextResponse.json(
          { error: 'غير مصرح: هذا المشروع غير مرتبط بمقرر دراسي مسند إليك.' },
          { status: 403 }
        );
      }
    } else {
      return NextResponse.json({ error: 'غير مصرح بالوصول.' }, { status: 403 });
    }

    const availableTeamsCount = Math.max(0, project.maxTeams - project.teams.length);

    // Identify user's own team under this project (private messages & files ONLY for user's own team, F-19)
    let myTeam = null;
    if (currentUserId && project.type === 'TEAM') {
      const found = project.teams.find((t) =>
        t.members.some((m) => m.userId === currentUserId)
      );
      if (found) {
        myTeam = {
          id: found.slug || found.id,
          dbId: found.id,
          slug: found.slug,
          name: found.name,
          emoji: found.emoji,
          slots: found.slots,
          maxSlots: found.maxSlots,
          level: found.level,
          goal: found.goal,
          isLead: found.members.some(
            (m) => m.userId === currentUserId && m.role.toLowerCase().includes('lead')
          ),
          members: found.members.map((m) => ({
            userId: m.userId,
            name: m.user.name,
            fullName: m.user.fullName,
            role: m.role,
            domain: m.domain,
            online: m.online,
            avatar: m.user.avatar || '',
            avatarType: m.user.avatarType,
          })),
          messages: [...found.messages].reverse().map((msg) => ({
            id: msg.id,
            author: msg.user.name,
            authorAvatar: msg.user.avatar || '',
            authorAvatarType: msg.user.avatarType,
            text: msg.text,
            time: new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            isMe: msg.userId === currentUserId,
          })),
          files: found.files.map((file) => ({
            id: file.id,
            name: file.name,
            size: file.size,
            type: file.type,
            url: file.url ? (communityFileSrc(file.url) || null) : null,
            uploadedBy: file.uploadedBy.name,
            time: new Date(file.createdAt).toLocaleDateString(),
            isMe: file.uploadedById === currentUserId,
          })),
        };
      }
    }

    const userSubmissions = project.soloSubmissions.filter((s) => s.userId === currentUserId);

    return NextResponse.json(
      {
        project: {
          id: project.id,
          slug: project.slug,
          title: project.title,
          description: project.description,
          type: project.type,
          maxTeams: project.maxTeams,
          teamsCount: project.teams.length,
          availableTeamsCount,
          domain: project.domain,
          forStudents: project.forStudents,
          level: project.level,
          doctor: project.doctor,
          score: project.score,
          completionTime: project.completionTime,
          maxSlots: project.maxSlots,
          isMega: project.isMega,
          phases: project.phases,
          companyBackground: project.companyBackground,
          businessProblem: project.businessProblem,
          relevantData: project.relevantData,
          tasksToSolve: project.tasksToSolve,
          expectedDeliverables: project.expectedDeliverables,
          illustration: project.illustration,
          category: project.category,
          academicOfferingId: project.academicOfferingId,
          courseName: project.academicOffering?.course?.nameAr || null,
          courseCode: project.academicOffering?.course
            ? resolveCourseCode(project.academicOffering.course, project.academicOffering.academicYear)
            : null,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt,
        },
        teams: project.teams.map((t) => ({
          id: t.slug || t.id,
          dbId: t.id,
          slug: t.slug,
          name: t.name,
          emoji: t.emoji,
          slots: t.slots,
          maxSlots: t.maxSlots,
          level: t.level,
          goal: t.goal,
          isMyTeam: t.members.some((m) => m.userId === currentUserId),
          membersCount: t.members.length,
          members: t.members.map((m) => ({
            userId: m.userId,
            name: m.user.name,
            role: m.role,
            avatar: m.user.avatar || '',
            avatarType: m.user.avatarType,
          })),
          filesCount: t.files.length,
        })),
        myTeam,
        mySubmissions: userSubmissions.map((s) => ({
          id: s.id,
          name: s.name,
          size: s.size,
          type: s.type,
          url: s.url ? (communityFileSrc(s.url) || null) : null,
          notes: s.notes,
          createdAt: s.createdAt,
        })),
        allSubmissionsCount: project.soloSubmissions.length,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    console.error('Fetch project detail error:', error);
    return NextResponse.json({ error: 'Failed to fetch project detail' }, { status: 500 });
  }
}
