-- Migration: 20261119120000_company_project_evaluation
-- Safe, non-destructive addition of CompanyProjectEvaluation and isPublished flag on ProjectGrade
-- Establishes two completely independent evaluation systems (Academic vs. Professional Company)

ALTER TABLE "ProjectGrade" ADD COLUMN IF NOT EXISTS "isPublished" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS "CompanyProjectEvaluation" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "evaluatorEmail" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "solutionQuality" TEXT,
    "implementationQuality" TEXT,
    "professionalStandards" TEXT,
    "marketRelevance" TEXT,
    "feedback" TEXT,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "evaluatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompanyProjectEvaluation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CompanyProjectEvaluation_projectId_studentId_key" ON "CompanyProjectEvaluation"("projectId", "studentId");
CREATE INDEX IF NOT EXISTS "CompanyProjectEvaluation_studentId_idx" ON "CompanyProjectEvaluation"("studentId");
CREATE INDEX IF NOT EXISTS "CompanyProjectEvaluation_projectId_idx" ON "CompanyProjectEvaluation"("projectId");

DO $$ BEGIN
  ALTER TABLE "CompanyProjectEvaluation" ADD CONSTRAINT "CompanyProjectEvaluation_projectId_fkey"
    FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "CompanyProjectEvaluation" ADD CONSTRAINT "CompanyProjectEvaluation_studentId_fkey"
    FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
