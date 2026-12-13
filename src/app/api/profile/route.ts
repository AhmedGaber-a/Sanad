// src/app/api/profile/route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { resolveCourseCode } from '@/lib/services/academicData';
import { sanitizeSafeUrl } from '@/lib/utils/sanitize';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const authUser = await getAuthUser(req);

    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const fullUser = await prisma.user.findUnique({
      where: { id: authUser.id },
      include: {
        priorProjects: {
          orderBy: { createdAt: 'desc' },
        },
        platformProjects: {
          orderBy: { createdAt: 'desc' },
        },
        teamMemberships: {
          include: {
            team: {
              include: {
                project: true,
              },
            },
          },
        },
      },
    });

    if (!fullUser) {
      return NextResponse.json({ error: 'User profile not found' }, { status: 404 });
    }

    const responseData = {
      id: fullUser.id,
      name: fullUser.name,
      fullName: fullUser.fullName,
      email: fullUser.email,
      specialty: fullUser.specialty,
      avatarType: fullUser.avatarType,
      avatar: fullUser.avatar || '',
      avatarUrl: fullUser.avatar || '',
      image: fullUser.avatar || '',
      college: fullUser.college,
      discipline: fullUser.discipline || fullUser.college,
      age: fullUser.age || null,
      role: fullUser.role,
      userRole: fullUser.userRole,
      address: fullUser.address || '',
      points: fullUser.points,
      bio: fullUser.bio || '',
      matchScore: fullUser.matchScore ?? 95,
      isVerified: fullUser.isVerified,
      resumeUrl: fullUser.resumeUrl || '',
      skills: fullUser.skills,
      languages: fullUser.languages || [],
      toolSkills: fullUser.toolSkills || [],
      extraSkills: fullUser.extraSkills || [],
      socialLinks: fullUser.socialLinks || {},
      priorProjects: fullUser.priorProjects.map((p) => ({
        id: p.id,
        title: p.title,
        desc: p.desc,
        skill: p.skill,
        emoji: p.emoji,
        uploadDate: p.uploadDate,
        source: p.source,
        fileUrl: p.fileUrl,
      })),
      platformProjects: fullUser.platformProjects.map((p) => ({
        id: p.id,
        title: p.title,
        desc: p.desc,
        domain: p.domain,
        role: p.role,
        teamName: p.teamName,
        supervisor: p.supervisor,
        grade: p.grade,
        score: p.score,
        completedDate: p.completedDate,
        status: p.status,
        badge: p.badge,
      })),
      teams: fullUser.teamMemberships.map((tm) => ({
        id: tm.team.id,
        slug: tm.team.slug,
        name: tm.team.name,
        emoji: tm.team.emoji,
        roleInTeam: tm.role,
        domain: tm.domain,
        projectTitle: tm.team.project?.title || '',
      })),
    };

    let enrolledCourses: Array<{
      id: string
      offeringId: string
      courseName: string
      courseNameEn: string | null
      courseCode: string | null
      department: string
      facultyName: string | null
      instructorName: string | null
      academicYear: number
      term: number
      groupName: string
      yearCalendar: string | null
      credits: number | null
      isOfficial: boolean
      projectsCount: number
      projects: Array<{ id: string; slug: string; title: string; type: string }>
    }> = []

    try {
      if (typeof prisma.academicEnrollment?.findMany === 'function') {
        const enrollments = await prisma.academicEnrollment.findMany({
          where: { studentId: authUser.id, status: 'ENROLLED' },
          include: {
            offering: {
              include: {
                course: { include: { faculty: true } },
                instructor: { select: { id: true, name: true, fullName: true } },
                projects: {
                  where: { isPublished: true },
                  select: { id: true, slug: true, title: true, type: true },
                },
              },
            },
          },
          orderBy: [{ offering: { academicYear: 'asc' } }, { offering: { term: 'asc' } }],
        })

        enrolledCourses = (enrollments || [])
          .filter((e) => e?.offering && e.offering.course)
          .map((e) => {
            const off = e.offering
            const course = off.course
            return {
              id: e.id,
              offeringId: off.id,
              courseName: course.nameAr,
              courseNameEn: course.nameEn || null,
              courseCode: resolveCourseCode(course, off.academicYear),
              department: off.department || course.department || '',
              facultyName: course.faculty?.nameAr || null,
              instructorName: off.instructor?.fullName || off.instructor?.name || null,
              academicYear: off.academicYear,
              term: off.term,
              groupName: off.groupName || 'عام',
              yearCalendar: off.yearCalendar || null,
              credits: course.credits ?? null,
              isOfficial: Boolean(e.isOfficial),
              projectsCount: off.projects?.length || 0,
              projects: off.projects || [],
            }
          })
      }
    } catch {
      enrolledCourses = []
    }

    return NextResponse.json(
      { ...responseData, enrolledCourses },
      {
        headers: { 'Cache-Control': 'private, no-store' },
      }
    );
  } catch (error) {
    console.error('Fetch profile error:', error);
    return NextResponse.json({ error: 'Failed to fetch profile' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));

    // Security check (F-14 / F-17): users cannot modify protected role or official academic fields
    if (body.userRole !== undefined && body.userRole !== authUser.userRole) {
      return NextResponse.json({ error: 'لا يمكن تعديل صلاحيات الحساب' }, { status: 403 });
    }
    if (body.universityId !== undefined && body.universityId !== authUser.universityId) {
      return NextResponse.json({ error: 'لا يمكن تعديل الرقم الجامعي يدوياً' }, { status: 403 });
    }
    if (body.academicYear !== undefined && body.academicYear !== authUser.academicYear) {
      return NextResponse.json({ error: 'لا يمكن تعديل السنة الدراسية من هذا المسار' }, { status: 403 });
    }
    if (
      authUser.userRole === 'STUDENT' &&
      ((body.college !== undefined && body.college !== authUser.college) ||
        (body.discipline !== undefined && body.discipline !== authUser.discipline && body.discipline !== authUser.college))
    ) {
      return NextResponse.json(
        { error: 'لا يمكن تعديل الكلية أو القسم الأكاديمي يدوياً. يتم التحديث فقط عبر السجلات الرسمية.' },
        { status: 403 }
      );
    }

    const { action } = body;

    // Sub-action: Add a prior project
    if (action === 'add_prior_project' || body.priorProject) {
      const proj = body.priorProject || body;
      const rawPriorUrl = proj.fileUrl;
      const safePriorUrl = sanitizeSafeUrl(rawPriorUrl);
      if (rawPriorUrl !== undefined && rawPriorUrl !== null && rawPriorUrl !== '' && !safePriorUrl) {
        return NextResponse.json({ error: 'رابط ملف المشروع غير صالح أو يحتوي على بروتوكول غير آمن' }, { status: 400 });
      }
      const createdProject = await prisma.priorProject.create({
        data: {
          userId: authUser.id,
          title: typeof proj.title === 'string' && proj.title.trim() ? proj.title.trim().slice(0, 160) : 'Untitled Project',
          desc: typeof (proj.desc || proj.description) === 'string' ? (proj.desc || proj.description).trim().slice(0, 2000) : '',
          skill: typeof proj.skill === 'string' && proj.skill.trim() ? proj.skill.trim().slice(0, 80) : 'General',
          emoji: typeof proj.emoji === 'string' && proj.emoji.trim() ? proj.emoji.trim().slice(0, 8) : '💼',
          uploadDate: typeof proj.uploadDate === 'string' ? proj.uploadDate.slice(0, 32) : new Date().toISOString().split('T')[0],
          fileUrl: safePriorUrl,
          source: 'profile_upload',
        },
      });

      return NextResponse.json({ success: true, priorProject: createdProject });
    }

    // Sub-action: Add a single skill
    if (action === 'add_skill' && typeof body.skill === 'string' && body.skill.trim()) {
      const currentSkills = authUser.skills || [];
      const trimmedSkill = body.skill.trim().slice(0, 80);
      if (!currentSkills.includes(trimmedSkill)) {
        await prisma.user.update({
          where: { id: authUser.id },
          data: {
            skills: { push: trimmedSkill },
          },
        });
      }
      return NextResponse.json({ success: true, skill: trimmedSkill });
    }

    // A full profile save (name, skills, bio, links...) may also carry resumeUrl.
    // Only treat the request as a CV-only update when no other profile field is present,
    // otherwise the early return would silently drop name/skills/bio changes.
    const isGeneralProfileUpdate = [
      'name', 'fullName', 'specialty', 'bio', 'skills', 'socialLinks',
      'languages', 'toolSkills', 'extraSkills', 'address', 'age', 'avatar', 'avatarType',
    ].some((key) => body[key] !== undefined);

    // Sub-action: Upload / Update CV
    if (action === 'update_cv' || (body.resumeUrl !== undefined && !isGeneralProfileUpdate)) {
      const rawCvUrl = body.resumeUrl !== undefined ? body.resumeUrl : body.cvUrl;
      const safeResumeUrl = sanitizeSafeUrl(rawCvUrl);
      if (rawCvUrl !== undefined && rawCvUrl !== null && rawCvUrl !== '' && !safeResumeUrl) {
        return NextResponse.json({ error: 'رابط السيرة الذاتية غير صالح أو يحتوي على بروتوكول غير آمن' }, { status: 400 });
      }
      const updated = await prisma.user.update({
        where: { id: authUser.id },
        data: {
          resumeUrl: safeResumeUrl,
        },
      });
      return NextResponse.json({ success: true, resumeUrl: updated.resumeUrl });
    }

    const avatarValue = body.avatar !== undefined ? body.avatar : body.avatarUrl;
    let validatedAvatar: string | null | undefined = undefined;
    if (avatarValue !== undefined) {
      if (!avatarValue) {
        validatedAvatar = null;
      } else {
        const safeAvatar = sanitizeSafeUrl(avatarValue);
        if (!safeAvatar) {
          return NextResponse.json({ error: 'رابط الصورة الشخصية غير صالح أو غير آمن' }, { status: 400 });
        }
        validatedAvatar = safeAvatar;
      }
    }

    // Strictly normalize AvatarType to base categories: 'male' or 'female'
    let avatarTypeValue: 'male' | 'female' | undefined = undefined;
    if (body.avatarType !== undefined) {
      avatarTypeValue = (body.avatarType === 'female' || body.avatarType === 'hijab' || body.avatarType === 'niqab')
        ? 'female'
        : 'male';
    }

    // Sub-action: Update avatar / profile picture
    if (action === 'update_avatar') {
      const updateData: { avatar?: string | null; avatarType?: 'male' | 'female' } = {};
      if (validatedAvatar !== undefined) updateData.avatar = validatedAvatar;
      if (avatarTypeValue !== undefined) updateData.avatarType = avatarTypeValue;

      const updated = await prisma.user.update({
        where: { id: authUser.id },
        data: updateData,
      });
      const userSafe = { ...updated };
      delete (userSafe as { password?: string | null }).password;

      const normalizedType: 'male' | 'female' =
        userSafe.avatarType === 'female' || (userSafe.avatarType as string) === 'hijab' || (userSafe.avatarType as string) === 'niqab'
          ? 'female'
          : 'male';

      return NextResponse.json({
        success: true,
        user: {
          ...userSafe,
          avatarUrl: userSafe.avatar || null,
          image: userSafe.avatar || null,
          avatarType: normalizedType,
        },
        avatar: updated.avatar,
        avatarType: normalizedType,
      });
    }

    // Validate socialLinks URLs if supplied
    let sanitizedSocialLinks: Record<string, string> | undefined = undefined;
    if (body.socialLinks !== undefined) {
      if (body.socialLinks && typeof body.socialLinks === 'object' && !Array.isArray(body.socialLinks)) {
        sanitizedSocialLinks = {};
        for (const [key, val] of Object.entries(body.socialLinks as Record<string, unknown>)) {
          const cleanKey = key.trim().slice(0, 40);
          if (!cleanKey || val === null || val === undefined || val === '') continue;
          const safeLink = sanitizeSafeUrl(val);
          if (!safeLink) {
            return NextResponse.json(
              { error: `رابط التواصل (${cleanKey}) غير صالح أو يحتوي على بروتوكول غير آمن` },
              { status: 400 }
            );
          }
          sanitizedSocialLinks[cleanKey] = safeLink;
        }
      } else if (body.socialLinks === null) {
        sanitizedSocialLinks = {};
      } else {
        return NextResponse.json({ error: 'صيغة روابط التواصل غير صالحة' }, { status: 400 });
      }
    }

    let generalResumeUrl: string | null | undefined = undefined;
    if (body.resumeUrl !== undefined) {
      const rawResume = body.resumeUrl;
      const safeResume = sanitizeSafeUrl(rawResume);
      if (rawResume !== undefined && rawResume !== null && rawResume !== '' && !safeResume) {
        return NextResponse.json({ error: 'رابط السيرة الذاتية غير صالح أو يحتوي على بروتوكول غير آمن' }, { status: 400 });
      }
      generalResumeUrl = safeResume || null;
    }

    // Standard profile fields update (protected academic fields intentionally excluded for students)
    const updatedUser = await prisma.user.update({
      where: { id: authUser.id },
      data: {
        resumeUrl: generalResumeUrl,
        avatar: validatedAvatar,
        avatarType: avatarTypeValue,
        name: typeof body.name === 'string' ? body.name.trim().slice(0, 120) : undefined,
        fullName: typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 160) : undefined,
        specialty: typeof body.specialty === 'string' ? body.specialty.trim().slice(0, 120) : undefined,
        age: body.age !== undefined ? (body.age ? Number(body.age) : null) : undefined,
        address: typeof body.address === 'string' ? body.address.trim().slice(0, 200) : undefined,
        bio: typeof body.bio === 'string' ? body.bio.trim().slice(0, 2000) : undefined,
        skills: Array.isArray(body.skills) ? body.skills.filter((s: unknown) => typeof s === 'string').slice(0, 50) : undefined,
        languages: Array.isArray(body.languages) ? body.languages.filter((s: unknown) => typeof s === 'string').slice(0, 20) : undefined,
        toolSkills: Array.isArray(body.toolSkills) ? body.toolSkills.filter((s: unknown) => typeof s === 'string').slice(0, 50) : undefined,
        extraSkills: Array.isArray(body.extraSkills) ? body.extraSkills.filter((s: unknown) => typeof s === 'string').slice(0, 50) : undefined,
        socialLinks: sanitizedSocialLinks,
      },
      include: {
        priorProjects: true,
        platformProjects: true,
      },
    });

    const userSafe = { ...updatedUser };
    delete (userSafe as { password?: string | null }).password;

    const normalizedUpdatedType: 'male' | 'female' =
      userSafe.avatarType === 'female' || (userSafe.avatarType as string) === 'hijab' || (userSafe.avatarType as string) === 'niqab'
        ? 'female'
        : 'male';

    return NextResponse.json({
      success: true,
      user: {
        ...userSafe,
        avatarUrl: userSafe.avatar || null,
        image: userSafe.avatar || null,
        avatarType: normalizedUpdatedType,
      },
      avatar: updatedUser.avatar,
      avatarType: normalizedUpdatedType,
    });
  } catch (error) {
    console.error('Update profile error:', error);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  return PATCH(req);
}
