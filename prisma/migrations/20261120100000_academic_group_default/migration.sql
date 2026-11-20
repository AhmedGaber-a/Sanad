-- Remove the "شعبة" wording from new offerings: the default group name becomes "عام".
-- Existing rows are left untouched.
ALTER TABLE "AcademicOffering" ALTER COLUMN "groupName" SET DEFAULT 'عام';
