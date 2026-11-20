-- Migration: 20261119100000_academic_data_architecture

DO $$ BEGIN
  CREATE TYPE "AcademicEnrollmentStatus" AS ENUM ('ENROLLED', 'COMPLETED', 'PASSED', 'FAILED', 'WITHDRAWN');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "AcademicFaculty" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT,
    "isOfficial" BOOLEAN NOT NULL DEFAULT false,
    "externalId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AcademicFaculty_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AcademicFaculty_code_key" ON "AcademicFaculty"("code");
CREATE UNIQUE INDEX IF NOT EXISTS "AcademicFaculty_externalId_key" ON "AcademicFaculty"("externalId");

CREATE TABLE IF NOT EXISTS "AcademicCourse" (
    "id" TEXT NOT NULL,
    "code" TEXT,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT,
    "facultyId" TEXT,
    "department" TEXT,
    "credits" INTEGER DEFAULT 3,
    "isOfficial" BOOLEAN NOT NULL DEFAULT false,
    "sourceSystem" TEXT DEFAULT 'PROVISIONAL',
    "externalId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AcademicCourse_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AcademicCourse_nameAr_department_key" ON "AcademicCourse"("nameAr", "department");
CREATE UNIQUE INDEX IF NOT EXISTS "AcademicCourse_externalId_key" ON "AcademicCourse"("externalId");
CREATE INDEX IF NOT EXISTS "AcademicCourse_department_idx" ON "AcademicCourse"("department");
CREATE INDEX IF NOT EXISTS "AcademicCourse_isOfficial_idx" ON "AcademicCourse"("isOfficial");

CREATE TABLE IF NOT EXISTS "AcademicOffering" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "academicYear" INTEGER NOT NULL,
    "term" INTEGER NOT NULL,
    "yearCalendar" TEXT DEFAULT '2026-2027',
    "groupName" TEXT DEFAULT 'شعبة 1',
    "instructorId" TEXT,
    "isOfficial" BOOLEAN NOT NULL DEFAULT false,
    "sourceSystem" TEXT DEFAULT 'PROVISIONAL',
    "externalId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AcademicOffering_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AcademicOffering_courseId_academicYear_term_groupName_key" ON "AcademicOffering"("courseId", "academicYear", "term", "groupName");
CREATE UNIQUE INDEX IF NOT EXISTS "AcademicOffering_externalId_key" ON "AcademicOffering"("externalId");
CREATE INDEX IF NOT EXISTS "AcademicOffering_instructorId_idx" ON "AcademicOffering"("instructorId");
CREATE INDEX IF NOT EXISTS "AcademicOffering_courseId_idx" ON "AcademicOffering"("courseId");
CREATE INDEX IF NOT EXISTS "AcademicOffering_academicYear_term_idx" ON "AcademicOffering"("academicYear", "term");

CREATE TABLE IF NOT EXISTS "AcademicEnrollment" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "offeringId" TEXT NOT NULL,
    "status" "AcademicEnrollmentStatus" NOT NULL DEFAULT 'ENROLLED',
    "grade" INTEGER,
    "isOfficial" BOOLEAN NOT NULL DEFAULT false,
    "sourceSystem" TEXT DEFAULT 'PROVISIONAL',
    "externalId" TEXT,
    "enrolledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AcademicEnrollment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AcademicEnrollment_studentId_offeringId_key" ON "AcademicEnrollment"("studentId", "offeringId");
CREATE UNIQUE INDEX IF NOT EXISTS "AcademicEnrollment_externalId_key" ON "AcademicEnrollment"("externalId");
CREATE INDEX IF NOT EXISTS "AcademicEnrollment_studentId_idx" ON "AcademicEnrollment"("studentId");
CREATE INDEX IF NOT EXISTS "AcademicEnrollment_offeringId_idx" ON "AcademicEnrollment"("offeringId");
CREATE INDEX IF NOT EXISTS "AcademicEnrollment_status_idx" ON "AcademicEnrollment"("status");

CREATE TABLE IF NOT EXISTS "AcademicPrerequisite" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "prerequisiteCourseId" TEXT NOT NULL,
    "minimumGrade" INTEGER DEFAULT 50,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sourceSystem" TEXT DEFAULT 'CONFIG',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AcademicPrerequisite_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AcademicPrerequisite_courseId_prerequisiteCourseId_key" ON "AcademicPrerequisite"("courseId", "prerequisiteCourseId");
CREATE INDEX IF NOT EXISTS "AcademicPrerequisite_courseId_idx" ON "AcademicPrerequisite"("courseId");

CREATE TABLE IF NOT EXISTS "ErpSyncAudit" (
    "id" TEXT NOT NULL,
    "sourceSystem" TEXT NOT NULL DEFAULT 'COMPANY_ERP',
    "syncType" TEXT NOT NULL,
    "idempotencyKey" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SUCCESS',
    "recordsCount" INTEGER NOT NULL DEFAULT 0,
    "details" JSONB,
    "errorMessage" TEXT,
    "initiatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ErpSyncAudit_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ErpSyncAudit_idempotencyKey_key" ON "ErpSyncAudit"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "ErpSyncAudit_syncType_createdAt_idx" ON "ErpSyncAudit"("syncType", "createdAt");
CREATE INDEX IF NOT EXISTS "ErpSyncAudit_status_idx" ON "ErpSyncAudit"("status");

ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "academicOfferingId" TEXT;
CREATE INDEX IF NOT EXISTS "Project_academicOfferingId_idx" ON "Project"("academicOfferingId");

DO $$ BEGIN
  ALTER TABLE "AcademicCourse" ADD CONSTRAINT "AcademicCourse_facultyId_fkey"
    FOREIGN KEY ("facultyId") REFERENCES "AcademicFaculty"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "AcademicOffering" ADD CONSTRAINT "AcademicOffering_courseId_fkey"
    FOREIGN KEY ("courseId") REFERENCES "AcademicCourse"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "AcademicOffering" ADD CONSTRAINT "AcademicOffering_instructorId_fkey"
    FOREIGN KEY ("instructorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "AcademicEnrollment" ADD CONSTRAINT "AcademicEnrollment_studentId_fkey"
    FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "AcademicEnrollment" ADD CONSTRAINT "AcademicEnrollment_offeringId_fkey"
    FOREIGN KEY ("offeringId") REFERENCES "AcademicOffering"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "AcademicPrerequisite" ADD CONSTRAINT "AcademicPrerequisite_courseId_fkey"
    FOREIGN KEY ("courseId") REFERENCES "AcademicCourse"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "AcademicPrerequisite" ADD CONSTRAINT "AcademicPrerequisite_prerequisiteCourseId_fkey"
    FOREIGN KEY ("prerequisiteCourseId") REFERENCES "AcademicCourse"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "Project" ADD CONSTRAINT "Project_academicOfferingId_fkey"
    FOREIGN KEY ("academicOfferingId") REFERENCES "AcademicOffering"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
