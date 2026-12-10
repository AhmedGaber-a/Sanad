-- Migration: 20261211000000_erp_v2_companies_cases_tickets
-- Additive and non-destructive: five new tables for the Company ERP v2 API.

CREATE TABLE IF NOT EXISTS "PartnerCompany" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contactEmail" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PartnerCompany_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PartnerCompany_name_idx" ON "PartnerCompany"("name");

CREATE TABLE IF NOT EXISTS "CompanyCase" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'SOLO',
    "state" TEXT NOT NULL DEFAULT 'RECEIVED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompanyCase_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "CompanyCase_companyId_idx" ON "CompanyCase"("companyId");
CREATE INDEX IF NOT EXISTS "CompanyCase_state_idx" ON "CompanyCase"("state");

CREATE TABLE IF NOT EXISTS "CaseProfessionalEvaluation" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "scorePercent" INTEGER NOT NULL,
    "notes" TEXT,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "evaluatorEmail" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CaseProfessionalEvaluation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CaseProfessionalEvaluation_caseId_studentId_key" ON "CaseProfessionalEvaluation"("caseId", "studentId");
CREATE INDEX IF NOT EXISTS "CaseProfessionalEvaluation_studentId_idx" ON "CaseProfessionalEvaluation"("studentId");

CREATE TABLE IF NOT EXISTS "SecurityReview" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "result" TEXT NOT NULL,
    "notes" TEXT,
    "reviewedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SecurityReview_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "SecurityReview_submissionId_idx" ON "SecurityReview"("submissionId");

CREATE TABLE IF NOT EXISTS "SupportTicket" (
    "id" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "description" TEXT,
    "studentEmail" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SupportTicket_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "SupportTicket_status_idx" ON "SupportTicket"("status");

DO $$ BEGIN
  ALTER TABLE "CompanyCase" ADD CONSTRAINT "CompanyCase_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "PartnerCompany"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "CaseProfessionalEvaluation" ADD CONSTRAINT "CaseProfessionalEvaluation_caseId_fkey"
    FOREIGN KEY ("caseId") REFERENCES "CompanyCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
