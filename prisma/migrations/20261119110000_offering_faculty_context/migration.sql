-- Migration: 20261119110000_offering_faculty_context
-- Safe, non-destructive addition of facultyId and department to AcademicOffering
-- This allows reusable AcademicCourse definitions to be offered across multiple faculties/departments and academic contexts

ALTER TABLE "AcademicOffering" ADD COLUMN IF NOT EXISTS "facultyId" TEXT;
ALTER TABLE "AcademicOffering" ADD COLUMN IF NOT EXISTS "department" TEXT;

CREATE INDEX IF NOT EXISTS "AcademicOffering_facultyId_idx" ON "AcademicOffering"("facultyId");
CREATE INDEX IF NOT EXISTS "AcademicOffering_department_idx" ON "AcademicOffering"("department");

DO $$ BEGIN
  ALTER TABLE "AcademicOffering" ADD CONSTRAINT "AcademicOffering_facultyId_fkey"
    FOREIGN KEY ("facultyId") REFERENCES "AcademicFaculty"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Non-destructively populate offering department & facultyId from associated course if available
UPDATE "AcademicOffering" o
SET "department" = c."department",
    "facultyId" = c."facultyId"
FROM "AcademicCourse" c
WHERE o."courseId" = c."id" AND o."department" IS NULL;
