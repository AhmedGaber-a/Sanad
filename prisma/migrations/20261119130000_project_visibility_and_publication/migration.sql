-- Migration: 20261119130000_project_visibility_and_publication
-- Smallest safe, additive, non-destructive schema change for approved Project visibility policy
-- Safe for existing records: defaults isPublished to false and visibility to 'COURSE_ENROLLED'
-- Ensures existing historical records are never automatically treated as public.

DO $$ BEGIN
    CREATE TYPE "ProjectVisibility" AS ENUM ('COURSE_ENROLLED', 'PUBLIC');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "isPublished" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "visibility" "ProjectVisibility" NOT NULL DEFAULT 'COURSE_ENROLLED';

CREATE INDEX IF NOT EXISTS "Project_isPublished_visibility_idx" ON "Project"("isPublished", "visibility");
