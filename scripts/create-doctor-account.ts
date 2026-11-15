// Creates or updates a doctor (INSTRUCTOR) test account, verified and ready to log in.
// The email and password come from the environment. Nothing secret is written into the repo.
// Usage (in a terminal, with DATABASE_URL pointing at the database you want):
//   DOCTOR_EMAIL=... DOCTOR_PASSWORD=... npx tsx scripts/create-doctor-account.ts
import { PrismaClient, UserRole, AvatarType } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.DOCTOR_EMAIL || '').trim().toLowerCase();
  const password = process.env.DOCTOR_PASSWORD || '';
  if (!email || password.length < 12) {
    console.error('Set DOCTOR_EMAIL and DOCTOR_PASSWORD (password must be 12+ characters).');
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 10);
  const user = await prisma.user.upsert({
    where: { email },
    create: {
      email,
      name: 'Doctor',
      fullName: 'Test Doctor',
      password: hash,
      avatarType: AvatarType.male,
      userRole: UserRole.INSTRUCTOR,
      isVerified: true,
    },
    update: {
      password: hash,
      userRole: UserRole.INSTRUCTOR,
      isVerified: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      tokenVersion: { increment: 1 },
    },
    select: { id: true, email: true, userRole: true },
  });
  console.log(`Doctor account ready: ${user.email} (${user.userRole})`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
