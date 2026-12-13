-- Migration: 20261212000000_learning_list_and_community_reports
-- Additive, non-destructive schema addition for Sanad Learning List (قائمة التعلم) and Community Post Reporting.
-- Safe to apply on existing production database (uses IF NOT EXISTS / duplicate_object guards).

DO $$ BEGIN
  CREATE TYPE "LearningResourceStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "LearningResourceType" AS ENUM ('LINK', 'PDF', 'DOCUMENT', 'VIDEO', 'TUTORIAL');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "LearningResourceItem" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "titleEn" TEXT,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "learningObjective" TEXT,
    "level" TEXT NOT NULL DEFAULT 'BEGINNER',
    "durationLabel" TEXT,
    "resourceType" "LearningResourceType" NOT NULL DEFAULT 'LINK',
    "resourceUrl" TEXT NOT NULL,
    "isExternal" BOOLEAN NOT NULL DEFAULT true,
    "courseCode" TEXT,
    "academicOfferingId" TEXT,
    "projectId" TEXT,
    "status" "LearningResourceStatus" NOT NULL DEFAULT 'DRAFT',
    "ownerType" TEXT NOT NULL DEFAULT 'COMPANY_ERP',
    "createdByActor" TEXT NOT NULL,
    "reviewedByActor" TEXT,
    "reviewNote" TEXT,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LearningResourceItem_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "LearningResourceItem_status_category_idx" ON "LearningResourceItem"("status", "category");
CREATE INDEX IF NOT EXISTS "LearningResourceItem_courseCode_idx" ON "LearningResourceItem"("courseCode");
CREATE INDEX IF NOT EXISTS "LearningResourceItem_academicOfferingId_idx" ON "LearningResourceItem"("academicOfferingId");
CREATE INDEX IF NOT EXISTS "LearningResourceItem_projectId_idx" ON "LearningResourceItem"("projectId");

CREATE TABLE IF NOT EXISTS "StudentLearningListEntry" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StudentLearningListEntry_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "StudentLearningListEntry_studentId_resourceId_key" ON "StudentLearningListEntry"("studentId", "resourceId");
CREATE INDEX IF NOT EXISTS "StudentLearningListEntry_studentId_completed_idx" ON "StudentLearningListEntry"("studentId", "completed");

CREATE TABLE IF NOT EXISTS "PostReport" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "details" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PostReport_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PostReport_postId_reporterId_key" ON "PostReport"("postId", "reporterId");
CREATE INDEX IF NOT EXISTS "PostReport_postId_idx" ON "PostReport"("postId");
CREATE INDEX IF NOT EXISTS "PostReport_status_idx" ON "PostReport"("status");

DO $$ BEGIN
  ALTER TABLE "StudentLearningListEntry" ADD CONSTRAINT "StudentLearningListEntry_studentId_fkey"
    FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "StudentLearningListEntry" ADD CONSTRAINT "StudentLearningListEntry_resourceId_fkey"
    FOREIGN KEY ("resourceId") REFERENCES "LearningResourceItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "PostReport" ADD CONSTRAINT "PostReport_postId_fkey"
    FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "PostReport" ADD CONSTRAINT "PostReport_reporterId_fkey"
    FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
