// prisma/seed.ts
// Safe, idempotent seed script.
// NEVER wipes production or existing records by default.
// Destructive reset is strictly disabled unless ALL explicit non-production safety gates are set.
import { PrismaClient } from '@prisma/client';
import { KNOWN_FACULTIES } from '../src/lib/services/academicData';
import { COURSES } from '../src/lib/data/courses';

const prisma = new PrismaClient();

async function resetDisposableDatabaseIfExplicitlyAuthorized() {
  const isProd = process.env.NODE_ENV === 'production';
  const allowDestructive = process.env.ALLOW_DESTRUCTIVE_SEED === 'true';
  const confirmedDisposable = process.env.CONFIRM_DISPOSABLE_DB === 'YES';

  if (!allowDestructive) return;

  if (isProd || !confirmedDisposable) {
    throw new Error(
      'Refusing destructive seed: NODE_ENV must not be production and both ALLOW_DESTRUCTIVE_SEED=true and CONFIRM_DISPOSABLE_DB=YES are required.'
    );
  }

  console.warn('⚠️ Destructive reset explicitly authorized on non-production disposable DB.');
  await prisma.soloSubmission.deleteMany();
  await prisma.teamSubmission.deleteMany();
  await prisma.teamFile.deleteMany();
  await prisma.teamMessage.deleteMany();
  await prisma.teamMember.deleteMany();
  await prisma.team.deleteMany();
  await prisma.project.deleteMany();
  await prisma.peerProject.deleteMany();
  await prisma.priorProject.deleteMany();
  await prisma.platformProject.deleteMany();
  await prisma.collaborationRequest.deleteMany();
  await prisma.commentReply.deleteMany();
  await prisma.postComment.deleteMany();
  await prisma.postLike.deleteMany();
  await prisma.post.deleteMany();
  await prisma.message.deleteMany();
  await prisma.conversationParticipant.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.verificationToken.deleteMany();
  await prisma.user.deleteMany();
}

async function main() {
  await resetDisposableDatabaseIfExplicitlyAuthorized();

  console.log('🌱 Running safe idempotent seed (baseline provisional faculties only)...');
  for (const fac of KNOWN_FACULTIES) {
    await prisma.academicFaculty.upsert({
      where: { code: fac.code },
      create: {
        code: fac.code,
        nameAr: fac.nameAr,
        nameEn: fac.nameEn,
        isOfficial: false,
      },
      update: {}, // Never overwrite existing or official faculty records
    });
  }

  const bisFaculty = await prisma.academicFaculty.findUnique({ where: { code: 'BIS' } });
  for (const c of COURSES) {
    const existing = await prisma.academicCourse.findUnique({
      where: { nameAr_department: { nameAr: c.nameAr, department: c.dept } },
    });
    if (!existing) {
      await prisma.academicCourse.create({
        data: {
          code: c.code,
          nameAr: c.nameAr,
          nameEn: c.nameEn ?? null,
          department: c.dept,
          facultyId: bisFaculty?.id ?? null,
          credits: 3,
          isOfficial: false,
          sourceSystem: 'PROVISIONAL',
        },
      });
    } else if (!existing.code) {
      await prisma.academicCourse.update({
        where: { id: existing.id },
        data: { code: c.code, nameEn: existing.nameEn ?? c.nameEn ?? null },
      });
    }
  }

  console.log('✅ Idempotent seed completed safely without destroying existing records.');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
