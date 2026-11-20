// src/app/api/teams/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { PUBLIC_USER_SELECT } from '@/lib/services/publicUser';
import {
  authorizeStudentForProjectDb,
  isInstructorAuthorizedForProject,
} from '@/lib/services/projectAccess';
import { sanitizeSafeUrl, validateTextContent } from '@/lib/utils/sanitize';
import { communityFileSrc } from '@/lib/utils/communityUpload';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً للوصول إلى تفاصيل الفريق' }, { status: 401 });
    }

    const teamParam = params.id;
    const currentUserId = authUser.id;

    // Search by slug first (e.g. 'alpha', 'gamma') or by cuid id
    const team = await prisma.team.findFirst({
      where: {
        OR: [{ slug: teamParam }, { id: teamParam }],
      },
      include: {
        project: {
          select: {
            id: true,
            slug: true,
            title: true,
            type: true,
            academicOfferingId: true,
            isPublished: true,
            visibility: true,
          },
        },
        members: {
          include: {
            user: { select: PUBLIC_USER_SELECT },
          },
          orderBy: { joinedAt: 'asc' },
        },
        messages: {
          include: {
            user: { select: PUBLIC_USER_SELECT },
          },
          orderBy: { createdAt: 'desc' },
          take: 200,
        },
        files: {
          include: {
            uploadedBy: { select: PUBLIC_USER_SELECT },
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
      },
    });

    if (!team) {
      return NextResponse.json({ error: 'Team not found' }, { status: 404 });
    }

    const isMember = team.members.some((m) => m.userId === currentUserId);
    let canReadPrivateWorkspace = false;

    // Fail-closed authorization scoping (F-01, F-15, F-19)
    if (authUser.userRole === 'STUDENT') {
      const authCheck = await authorizeStudentForProjectDb(authUser, team.project);
      if (!authCheck.allowed) {
        return NextResponse.json(
          { error: authCheck.error || 'عذراً، لا تملك صلاحية الوصول إلى تفاصيل هذا الفريق أو هذا المشروع.' },
          { status: authCheck.status }
        );
      }
      // Same-course non-member rivals must NEVER read private team chat messages or files (F-19)
      canReadPrivateWorkspace = isMember;
    } else if (authUser.userRole === 'INSTRUCTOR') {
      const assigned = await isInstructorAuthorizedForProject(currentUserId, team.project);
      if (!assigned) {
        return NextResponse.json(
          { error: 'غير مصرح: هذا الفريق غير مرتبط بمقرر دراسي مسند إليك.' },
          { status: 403 }
        );
      }
      canReadPrivateWorkspace = true;
    } else {
      return NextResponse.json({ error: 'غير مصرح بالوصول.' }, { status: 403 });
    }

    const members = team.members.map((m) => ({
      userId: m.userId,
      name: m.user.name,
      fullName: m.user.fullName,
      role: m.role,
      avatar: m.user.avatar || '',
      avatarType: m.user.avatarType,
      domain: m.domain,
      online: m.online,
    }));

    const messages = canReadPrivateWorkspace
      ? [...team.messages].reverse().map((msg) => ({
          id: msg.id,
          author: msg.user.name,
          authorAvatarType: msg.user.avatarType,
          text: msg.text,
          time: new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isMe: msg.userId === currentUserId,
        }))
      : [];

    const files = canReadPrivateWorkspace
      ? team.files.map((file) => ({
          id: file.id,
          name: file.name,
          size: file.size,
          uploadedBy: file.uploadedBy.name,
          time: new Date(file.createdAt).toLocaleDateString(),
          type: file.type,
          url: file.url ? (communityFileSrc(file.url) || null) : null,
        }))
      : [];

    return NextResponse.json(
      {
        id: team.slug || team.id,
        dbId: team.id,
        name: team.name,
        emoji: team.emoji,
        slots: team.slots,
        maxSlots: team.maxSlots,
        level: team.level,
        goal: team.goal,
        project: team.project,
        isMyTeam: isMember,
        members,
        messages,
        files,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    console.error('Fetch team details error:', error);
    return NextResponse.json({ error: 'Failed to fetch team details' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً' }, { status: 401 });
    }

    const team = await prisma.team.findFirst({
      where: {
        OR: [{ slug: params.id }, { id: params.id }],
      },
      include: {
        project: {
          select: { id: true, academicOfferingId: true, isPublished: true, visibility: true, type: true },
        },
      },
    });

    if (!team) {
      return NextResponse.json({ error: 'الفريق غير موجود' }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const { action, text, role = 'Software Engineer', domain = 'Engineering', fileName, fileSize, fileType, fileUrl } = body;

    // Security check: Only enrolled team members with valid project authorization can post messages or upload files
    if (action !== 'join') {
      const isMember = await prisma.teamMember.findUnique({
        where: {
          teamId_userId: {
            teamId: team.id,
            userId: authUser.id,
          },
        },
      });

      if (!isMember) {
        return NextResponse.json(
          { error: 'عذراً، يجب أن تكون عضواً في هذا الفريق للمشاركة في المحادثة أو رفع الملفات.' },
          { status: 403 }
        );
      }

      if (authUser.userRole === 'STUDENT') {
        const authCheck = await authorizeStudentForProjectDb(authUser, team.project);
        if (!authCheck.allowed) {
          return NextResponse.json(
            { error: authCheck.error || 'غير مصرح بالوصول لمساحة هذا المشروع.' },
            { status: authCheck.status }
          );
        }
      }
    }

    // Action 1: Post a message in the team chat
    if (action === 'message' || (action !== 'join' && action !== 'file' && text)) {
      const textValidation = validateTextContent(text, {
        maxLength: 2000,
        required: true,
        fieldName: 'نص الرسالة',
      });

      if (!textValidation.valid) {
        return NextResponse.json({ error: textValidation.error }, { status: 400 });
      }

      const message = await prisma.teamMessage.create({
        data: {
          teamId: team.id,
          userId: authUser.id,
          text: textValidation.sanitized,
        },
        include: {
          user: { select: PUBLIC_USER_SELECT },
        },
      });

      return NextResponse.json({
        success: true,
        message: {
          id: message.id,
          author: message.user.name,
          text: message.text,
          time: new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isMe: true,
        },
      });
    }

    // Action 2: Join team with atomic concurrency transaction and strict project authorization (F-01, F-10)
    if (action === 'join') {
      if (authUser.userRole !== 'STUDENT') {
        return NextResponse.json({ error: 'الانضمام لفرق العمل مخصص للطلاب فقط' }, { status: 403 });
      }

      const result = await prisma.$transaction(async (tx) => {
        const freshTeam = await tx.team.findUnique({
          where: { id: team.id },
          include: { members: true },
        });

        if (!freshTeam) {
          const err = new Error('الفريق غير موجود');
          (err as { status?: number }).status = 404;
          throw err;
        }

        if (!freshTeam.projectId) {
          const err = new Error('عذراً، هذا الفريق غير مرتبط بمشروع معتمد ولا يمكن الانضمام إليه');
          (err as { status?: number }).status = 403;
          throw err;
        }

        const project = await tx.project.findUnique({
          where: { id: freshTeam.projectId },
          select: { id: true, academicOfferingId: true, isPublished: true, visibility: true, type: true },
        });

        const authCheck = await authorizeStudentForProjectDb(authUser, project, tx);
        if (!authCheck.allowed) {
          const err = new Error(authCheck.error || 'غير مصرح بالانضمام لفرق هذا المشروع');
          (err as { status?: number }).status = authCheck.status;
          throw err;
        }

        if (project?.type && project.type !== 'TEAM') {
          throw new Error('هذا المشروع فردي (SOLO) ولا يسمح بالانضمام لفرق داخله');
        }

        if (freshTeam.members.some((m) => m.userId === authUser.id)) {
          throw new Error('أنت عضو بالفعل في هذا الفريق');
        }

        // One active project at a time: must submit the current team first
        const activeTeam = await tx.teamMember.findFirst({
          where: { userId: authUser.id, team: { submissions: { none: {} } } },
          select: { id: true },
        });
        if (activeTeam) {
          throw new Error('انت في مشروع شغال حالياً. لازم تسلّمه الأول قبل ما تنضم لفريق تاني');
        }

        // Check if student is already in another team under the same project
        const existingProjectMembership = await tx.teamMember.findFirst({
          where: {
            userId: authUser.id,
            team: {
              projectId: freshTeam.projectId,
            },
          },
        });
        if (existingProjectMembership) {
          throw new Error('أنت مسجل بالفعل في فريق عمل ضمن هذا المشروع الأكاديمي');
        }

        if (freshTeam.slots <= 0 || freshTeam.members.length >= freshTeam.maxSlots) {
          throw new Error('عذراً، هذا الفريق مكتمل بالكامل');
        }

        const decrementResult = await tx.team.updateMany({
          where: {
            id: freshTeam.id,
            slots: { gt: 0 },
          },
          data: {
            slots: { decrement: 1 },
          },
        });

        if (decrementResult.count === 0) {
          throw new Error('عذراً، هذا الفريق مكتمل بالكامل');
        }

        const newMember = await tx.teamMember.create({
          data: {
            teamId: freshTeam.id,
            userId: authUser.id,
            role: typeof role === 'string' && role.trim() ? role.trim().slice(0, 80) : 'Software Engineer',
            domain: typeof domain === 'string' && domain.trim() ? domain.trim().slice(0, 80) : 'Engineering',
            online: true,
          },
        });

        const updated = await tx.team.findUnique({
          where: { id: freshTeam.id },
          include: { members: { include: { user: { select: PUBLIC_USER_SELECT } } } },
        });

        return { member: newMember, team: updated };
      });

      return NextResponse.json({
        success: true,
        message: 'تم الانضمام إلى الفريق بنجاح!',
        result,
      });
    }

    // Action 3: Upload Deliverable (TeamFile)
    if (action === 'file') {
      if (typeof fileName !== 'string' || !fileName.trim()) {
        return NextResponse.json({ error: 'اسم الملف مطلوب' }, { status: 400 });
      }
      const cleanName = fileName.trim().replace(/[\\/\0]/g, '_').slice(0, 200);

      let safeUrl: string | null = null;
      if (fileUrl !== undefined && fileUrl !== null && fileUrl !== '') {
        safeUrl = sanitizeSafeUrl(fileUrl);
        if (!safeUrl) {
          return NextResponse.json({ error: 'رابط الملف غير صالح أو يحتوي على بروتوكول غير آمن' }, { status: 400 });
        }
      }

      const file = await prisma.teamFile.create({
        data: {
          teamId: team.id,
          uploadedById: authUser.id,
          name: cleanName,
          size: typeof fileSize === 'string' && fileSize.trim() ? fileSize.trim().slice(0, 40) : '0 KB',
          type: typeof fileType === 'string' && fileType.trim() ? fileType.trim().slice(0, 20) : 'pdf',
          url: safeUrl,
        },
        include: {
          uploadedBy: { select: PUBLIC_USER_SELECT },
        },
      });

      return NextResponse.json({
        success: true,
        file: {
          id: file.id,
          name: file.name,
          size: file.size,
          uploadedBy: file.uploadedBy.name,
          time: 'الآن',
          type: file.type,
          url: file.url ? (communityFileSrc(file.url) || null) : null,
        },
      });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'فشل تنفيذ الإجراء';
    const status = (error as { status?: number })?.status;
    const httpStatus = status === 403 || status === 404 ? status : 400;
    console.error('Team action error:', message);
    return NextResponse.json({ error: message }, { status: httpStatus });
  }
}
