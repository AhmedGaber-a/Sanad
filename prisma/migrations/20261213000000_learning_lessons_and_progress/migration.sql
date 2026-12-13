-- Migration: 20261213000000_learning_lessons_and_progress
CREATE TABLE IF NOT EXISTS "LearningResourceLesson" (
    "id" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "title" TEXT NOT NULL,
    "videoUrl" TEXT NOT NULL,
    "youtubeVideoId" TEXT,
    "isExternal" BOOLEAN NOT NULL DEFAULT true,
    "transcript" TEXT,
    "durationLabel" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LearningResourceLesson_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "LearningResourceLesson_resourceId_order_idx" ON "LearningResourceLesson"("resourceId", "order");

CREATE TABLE IF NOT EXISTS "LearningLessonProgress" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "bestScore" INTEGER,
    "passed" BOOLEAN NOT NULL DEFAULT false,
    "attemptsCount" INTEGER NOT NULL DEFAULT 0,
    "cheatingLockCount" INTEGER NOT NULL DEFAULT 0,
    "isLocked" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LearningLessonProgress_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LearningLessonProgress_studentId_lessonId_key" ON "LearningLessonProgress"("studentId", "lessonId");
CREATE INDEX IF NOT EXISTS "LearningLessonProgress_studentId_lessonId_idx" ON "LearningLessonProgress"("studentId", "lessonId");

DO $$ BEGIN
  ALTER TABLE "LearningResourceLesson" ADD CONSTRAINT "LearningResourceLesson_resourceId_fkey"
    FOREIGN KEY ("resourceId") REFERENCES "LearningResourceItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "LearningLessonProgress" ADD CONSTRAINT "LearningLessonProgress_studentId_fkey"
    FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "LearningLessonProgress" ADD CONSTRAINT "LearningLessonProgress_lessonId_fkey"
    FOREIGN KEY ("lessonId") REFERENCES "LearningResourceLesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
