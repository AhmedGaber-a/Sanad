-- Student number (رقم الطالب) shown to doctors. Nullable, unique when set.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "universityId" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "User_universityId_key" ON "User"("universityId");
