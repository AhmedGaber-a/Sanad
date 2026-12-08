// scripts/create-erp-staff.ts
// Provisions (or resets) a Company ERP staff account on the Sanad website.
// The Flutter ERP logs in with this email + password at POST /api/erp/auth/login.
// Usage:
//   ERP_STAFF_EMAIL="you@example.com" ERP_STAFF_PASSWORD="AtLeast12Chars!" ERP_STAFF_ROLE=ADMIN npx tsx scripts/create-erp-staff.ts
import bcrypt from 'bcryptjs';
import prisma from '../src/lib/prisma';

const ROLES = ['STAFF', 'REVIEWER', 'ADMIN'];

async function main() {
  const email = (process.env.ERP_STAFF_EMAIL || '').trim().toLowerCase();
  const password = process.env.ERP_STAFF_PASSWORD || '';
  const role = (process.env.ERP_STAFF_ROLE || 'ADMIN').trim().toUpperCase();

  if (!email.includes('@') || email.length < 5) {
    console.error('❌ Set ERP_STAFF_EMAIL to a valid email address.');
    process.exit(1);
  }
  if (password.length < 12) {
    console.error('❌ Set ERP_STAFF_PASSWORD with at least 12 characters.');
    process.exit(1);
  }
  if (!ROLES.includes(role)) {
    console.error(`❌ ERP_STAFF_ROLE must be one of: ${ROLES.join(', ')}`);
    process.exit(1);
  }

  console.log(`⏳ Provisioning ERP staff account for ${email} (${role})...`);
  const passwordHash = await bcrypt.hash(password, 10);

  const staff = await prisma.erpStaff.upsert({
    where: { email },
    create: { email, passwordHash, role, active: true },
    update: { passwordHash, role, active: true, failedAttempts: 0, lockedUntil: null },
    select: { id: true, email: true, role: true, active: true },
  });

  console.log(`✅ ERP staff ready: ${staff.email} (${staff.role}, active=${staff.active})`);
  console.log('   The ERP app can now log in with this email + password.');
}

main()
  .catch((err) => {
    console.error('❌ Provisioning failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
