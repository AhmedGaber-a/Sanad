// scripts/create-doctor-account.ts
// Provisioning script for official development instructor account (Section 4, 5, 6).
// Provisions Dr. Romany Shafik (or env DOCTOR_EMAIL) with mandatory first-login password change
// and assigns provisional course offerings (Enterprise Information Systems, Systems Analysis & Design).
// Usage:
//   DOCTOR_EMAIL=romany.shafik@fa-hists.edu.eg DOCTOR_PASSWORD="TemporarySecurePassword123!" npx tsx scripts/create-doctor-account.ts
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { provisionKnownInstructor, KNOWN_PROVISIONAL_INSTRUCTOR } from '../src/lib/services/academicData';

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.DOCTOR_EMAIL || KNOWN_PROVISIONAL_INSTRUCTOR.email).trim().toLowerCase();
  const password = process.env.DOCTOR_PASSWORD || '';

  if (password.length < 12) {
    console.error('❌ Set DOCTOR_PASSWORD with at least 12 characters.');
    process.exit(1);
  }

  console.log(`⏳ Provisioning instructor account for ${email}...`);
  const hash = await bcrypt.hash(password, 10);

  if (email === KNOWN_PROVISIONAL_INSTRUCTOR.email) {
    const instructor = await provisionKnownInstructor(hash);
    console.log(`✅ Official provisional instructor provisioned: ${instructor.email}`);
    console.log(`   - Name: ${instructor.name} (${instructor.fullName})`);
    console.log(`   - Role: ${instructor.userRole}`);
    console.log(`   - Flag mustChangePassword: true`);
    console.log(`   - Assigned Course 1: أنظمة معلومات المؤسسات (Year 4, BIS)`);
    console.log(`   - Assigned Course 2: تحليل وتصميم نظم معلومات (Year 3, BIS)`);
  } else {
    const user = await prisma.user.upsert({
      where: { email },
      create: {
        email,
        name: 'دكتور',
        fullName: 'Faculty Instructor',
        password: hash,
        userRole: 'INSTRUCTOR',
        isVerified: true,
        mustChangePassword: true,
      },
      update: {
        password: hash,
        userRole: 'INSTRUCTOR',
        isVerified: true,
        mustChangePassword: true,
        failedLoginAttempts: 0,
        lockedUntil: null,
        tokenVersion: { increment: 1 },
      },
      select: { id: true, email: true, userRole: true },
    });
    console.log(`✅ Instructor account ready: ${user.email} (${user.userRole}) with mustChangePassword=true`);
  }
}

main()
  .catch((err) => {
    console.error('❌ Provisioning failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
