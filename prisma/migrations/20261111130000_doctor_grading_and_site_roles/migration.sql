-- Site roles: only STUDENT and INSTRUCTOR (doctor). Existing ADMIN accounts become doctors.
UPDATE "User" SET "userRole" = 'INSTRUCTOR' WHERE "userRole"::text = 'ADMIN';
ALTER TYPE "UserRole" RENAME TO "UserRole_old";
CREATE TYPE "UserRole" AS ENUM ('STUDENT', 'INSTRUCTOR');
ALTER TABLE "User" ALTER COLUMN "userRole" DROP DEFAULT;
ALTER TABLE "User" ALTER COLUMN "userRole" TYPE "UserRole" USING ("userRole"::text::"UserRole");
ALTER TABLE "User" ALTER COLUMN "userRole" SET DEFAULT 'STUDENT';
DROP TYPE "UserRole_old";

-- Replace the first coursework draft (task/grade) with per-project and per-swap grades.
DROP TABLE IF EXISTS "CourseworkGrade";
DROP TABLE IF EXISTS "CourseworkTask";
DROP TYPE IF EXISTS "CourseworkKind";

CREATE TABLE "ProjectGrade" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "mode" "ProjectType" NOT NULL,
    "grade" INTEGER NOT NULL,
    "feedback" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProjectGrade_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SkillExchangeGrade" (
    "id" TEXT NOT NULL,
    "swapId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "grade" INTEGER NOT NULL,
    "feedback" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SkillExchangeGrade_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProjectGrade_projectId_studentId_key" ON "ProjectGrade"("projectId", "studentId");
CREATE INDEX "ProjectGrade_studentId_idx" ON "ProjectGrade"("studentId");
CREATE INDEX "ProjectGrade_doctorId_idx" ON "ProjectGrade"("doctorId");
CREATE UNIQUE INDEX "SkillExchangeGrade_swapId_studentId_key" ON "SkillExchangeGrade"("swapId", "studentId");
CREATE INDEX "SkillExchangeGrade_studentId_idx" ON "SkillExchangeGrade"("studentId");
CREATE INDEX "SkillExchangeGrade_doctorId_idx" ON "SkillExchangeGrade"("doctorId");

ALTER TABLE "ProjectGrade" ADD CONSTRAINT "ProjectGrade_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProjectGrade" ADD CONSTRAINT "ProjectGrade_studentId_fkey"
  FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProjectGrade" ADD CONSTRAINT "ProjectGrade_doctorId_fkey"
  FOREIGN KEY ("doctorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SkillExchangeGrade" ADD CONSTRAINT "SkillExchangeGrade_swapId_fkey"
  FOREIGN KEY ("swapId") REFERENCES "SkillSwap"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SkillExchangeGrade" ADD CONSTRAINT "SkillExchangeGrade_studentId_fkey"
  FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SkillExchangeGrade" ADD CONSTRAINT "SkillExchangeGrade_doctorId_fkey"
  FOREIGN KEY ("doctorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
