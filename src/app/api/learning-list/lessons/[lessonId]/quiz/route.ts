// src/app/api/learning-list/lessons/[lessonId]/quiz/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import prisma from '@/lib/prisma';
import { getAuthUser } from '@/lib/services/authService';
import { GEMINI_MODEL } from '@/lib/services/aiService';

export const dynamic = 'force-dynamic';

interface QuizQuestion {
  id: string;
  type: 'MCQ' | 'ESSAY';
  question: string;
  options: string[];
  correctIndex: number;
}

async function generateRagQuiz(params: {
  lessonTitle: string;
  resourceTitle: string;
  description: string;
  learningObjective: string | null;
  transcript: string | null;
  ragContext: string;
}): Promise<QuizQuestion[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  const ai = new GoogleGenAI({ apiKey });
  const prompt = `
You are an academic assessment engine for "Sanad" (سند).
Generate 4 multiple-choice questions AND 1 short essay question in clear Arabic (keeping key technical terms bilingual in parentheses when helpful) strictly grounded in the lesson & RAG context below.

LESSON: ${params.lessonTitle}
COURSE/RESOURCE: ${params.resourceTitle}
DESCRIPTION: ${params.description}
OBJECTIVE: ${params.learningObjective || 'N/A'}
TRANSCRIPT/NOTES: ${params.transcript || 'N/A'}
RAG KNOWLEDGE CONTEXT: ${params.ragContext || 'N/A'}

Return ONLY valid JSON array of 5 items (first 4 with "type": "MCQ", 5th with "type": "ESSAY" and empty options):
[
  {
    "id": "q1",
    "type": "MCQ",
    "question": "Arabic question text",
    "options": ["opt1", "opt2", "opt3", "opt4"],
    "correctIndex": 0
  },
  {
    "id": "q5",
    "type": "ESSAY",
    "question": "Arabic essay question asking the student to explain a concept or practical application",
    "options": [],
    "correctIndex": 0
  }
]
`;
  const res = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: { responseMimeType: 'application/json' },
  });
  const text = (res.text || '').trim().replace(/^```json\s*/, '').replace(/\s*```$/, '');
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('Invalid quiz response');
  }
  return parsed.slice(0, 5).map((q, i) => ({
    id: String(q.id || `q${i + 1}`),
    type: q.type === 'ESSAY' ? 'ESSAY' : 'MCQ',
    question: String(q.question || ''),
    options: Array.isArray(q.options) ? q.options.map(String).slice(0, 4) : [],
    correctIndex: Number(q.correctIndex) || 0,
  }));
}

export async function POST(req: NextRequest, { params }: { params: { lessonId: string } }) {
  const authUser = await getAuthUser(req);
  if (!authUser) {
    return NextResponse.json({ error: 'يرجى تسجيل الدخول أولاً' }, { status: 401 });
  }

  const lesson = await prisma.learningResourceLesson.findUnique({
    where: { id: params.lessonId },
    include: { resource: true },
  });
  if (!lesson) {
    return NextResponse.json({ error: 'الدرس غير موجود' }, { status: 404 });
  }

  const prog = await prisma.learningLessonProgress.findUnique({
    where: { studentId_lessonId: { studentId: authUser.id, lessonId: lesson.id } },
  });
  if (prog?.isLocked) {
    return NextResponse.json(
      { error: 'تم إغلاق امتحان هذا الدرس بسبب مغادرة صفحة الامتحان مرتين.' },
      { status: 403 }
    );
  }

  const chunks = await prisma.knowledgeChunk.findMany({
    where: {
      resource: {
        OR: [
          lesson.resource.academicOfferingId ? { academicOfferingId: lesson.resource.academicOfferingId } : {},
          { title: { contains: lesson.resource.title.slice(0, 20), mode: 'insensitive' } },
        ],
      },
    },
    take: 5,
    select: { content: true },
  }).catch(() => []);

  const ragContext = chunks.map((c) => c.content).join('\n---\n');

  try {
    const questions = await generateRagQuiz({
      lessonTitle: lesson.title,
      resourceTitle: lesson.resource.title,
      description: lesson.resource.description,
      learningObjective: lesson.resource.learningObjective,
      transcript: lesson.transcript,
      ragContext,
    });
    return NextResponse.json({ questions });
  } catch {
    return NextResponse.json(
      { error: 'تعذر توليد أسئلة الامتحان بالذكاء الاصطناعي حالياً.' },
      { status: 503 }
    );
  }
}

export async function PUT(req: NextRequest, { params }: { params: { lessonId: string } }) {
  const authUser = await getAuthUser(req);
  if (!authUser) {
    return NextResponse.json({ error: 'يرجى تسجيل الدخول' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const cheatingViolation = Boolean(body.cheatingViolation);
  const rawScore = Number(body.scorePercent);

  const existing = await prisma.learningLessonProgress.findUnique({
    where: { studentId_lessonId: { studentId: authUser.id, lessonId: params.lessonId } },
  });

  if (cheatingViolation) {
    const nextCheat = (existing?.cheatingLockCount ?? 0) + 1;
    const isLocked = nextCheat >= 2;
    const updated = await prisma.learningLessonProgress.upsert({
      where: { studentId_lessonId: { studentId: authUser.id, lessonId: params.lessonId } },
      create: {
        studentId: authUser.id,
        lessonId: params.lessonId,
        cheatingLockCount: 1,
        isLocked: false,
      },
      update: {
        cheatingLockCount: nextCheat,
        isLocked,
      },
    });
    return NextResponse.json({
      lockedPermanently: updated.isLocked,
      cheatingLockCount: updated.cheatingLockCount,
      message: updated.isLocked
        ? 'تم إغلاق الدرس نهائياً لتكرار مغادرة صفحة الامتحان.'
        : 'تم إيقاف الامتحان لأنك خرجت من الصفحة. لديك محاولة ثانية أخيرة.',
    });
  }

  if (existing?.isLocked) {
    return NextResponse.json({ error: 'الدرس مغلق بسبب مخالفة نظام الامتحان' }, { status: 403 });
  }

  const scorePercent = Number.isFinite(rawScore) ? Math.min(100, Math.max(0, Math.round(rawScore))) : 0;
  const passed = scorePercent >= 70;

  const updated = await prisma.learningLessonProgress.upsert({
    where: { studentId_lessonId: { studentId: authUser.id, lessonId: params.lessonId } },
    create: {
      studentId: authUser.id,
      lessonId: params.lessonId,
      bestScore: scorePercent,
      passed,
      attemptsCount: 1,
    },
    update: {
      bestScore: Math.max(existing?.bestScore ?? 0, scorePercent),
      passed: Boolean(existing?.passed) || passed,
      attemptsCount: { increment: 1 },
    },
  });

  return NextResponse.json({
    scorePercent,
    passed: updated.passed,
    bestScore: updated.bestScore,
    message: passed
      ? 'مبروك! اجتزت الدرس بنجاح وتم فتح الدرس التالي.'
      : 'حصلت على أقل من 70%. الأحسن تعيد مراجعة الدرس وإعادة الامتحان.',
  });
}
