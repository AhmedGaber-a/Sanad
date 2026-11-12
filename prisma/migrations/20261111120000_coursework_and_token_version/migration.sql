-- Session revocation: bumped on password reset.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "tokenVersion" INTEGER NOT NULL DEFAULT 0;

-- Instructor coursework (doctors' grading view).
DO $$ BEGIN
  CREATE TYPE "CourseworkKind" AS ENUM ('PROJECT', 'CASE', 'SKILL_EXCHANGE');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "CourseworkTask" (
    "id" TEXT NOT NULL,
    "instructorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "kind" "CourseworkKind" NOT NULL,
    "projectId" TEXT,
    "college" TEXT,
    "dueDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CourseworkTask_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CourseworkGrade" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "grade" INTEGER,
    "feedback" TEXT,
    "gradedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CourseworkGrade_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "CourseworkTask_instructorId_idx" ON "CourseworkTask"("instructorId");
CREATE INDEX IF NOT EXISTS "CourseworkTask_projectId_idx" ON "CourseworkTask"("projectId");
CREATE UNIQUE INDEX IF NOT EXISTS "CourseworkGrade_taskId_studentId_key" ON "CourseworkGrade"("taskId", "studentId");
CREATE INDEX IF NOT EXISTS "CourseworkGrade_studentId_idx" ON "CourseworkGrade"("studentId");

ALTER TABLE "CourseworkTask" ADD CONSTRAINT "CourseworkTask_instructorId_fkey"
  FOREIGN KEY ("instructorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CourseworkTask" ADD CONSTRAINT "CourseworkTask_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CourseworkGrade" ADD CONSTRAINT "CourseworkGrade_taskId_fkey"
  FOREIGN KEY ("taskId") REFERENCES "CourseworkTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CourseworkGrade" ADD CONSTRAINT "CourseworkGrade_studentId_fkey"
  FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
