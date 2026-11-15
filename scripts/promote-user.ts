// Trusted administrative CLI script to promote or change a user's system role.
// Usage:
//   USER_EMAIL=user@fa-hists.edu.eg NEW_ROLE=INSTRUCTOR npx tsx scripts/promote-user.ts
import { PrismaClient, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.USER_EMAIL || process.argv[2] || '').trim().toLowerCase();
  const rawRole = (process.env.NEW_ROLE || process.argv[3] || 'INSTRUCTOR').trim().toUpperCase();

  if (!email) {
    console.error('Usage: USER_EMAIL=<email> NEW_ROLE=<STUDENT|INSTRUCTOR> npx tsx scripts/promote-user.ts');
    process.exit(1);
  }

  if (rawRole !== 'STUDENT' && rawRole !== 'INSTRUCTOR') {
    console.error(`Invalid role: "${rawRole}". Must be STUDENT or INSTRUCTOR.`);
    process.exit(1);
  }

  const role = rawRole as UserRole;
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, userRole: true, tokenVersion: true },
  });

  if (!user) {
    console.error(`User with email "${email}" not found.`);
    process.exit(1);
  }

  // Update role and revoke previous sessions
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      userRole: role,
      tokenVersion: { increment: 1 },
    },
    select: { id: true, email: true, userRole: true, tokenVersion: true },
  });

  console.log(`✅ Successfully updated role for ${updated.email}: ${user.userRole} -> ${updated.userRole} (tokenVersion bumped to ${updated.tokenVersion})`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
