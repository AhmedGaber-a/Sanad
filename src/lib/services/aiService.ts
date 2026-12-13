// src/lib/services/aiService.ts
import { GoogleGenAI } from '@google/genai';

const isTestEnvironment = (): boolean =>
  (process.env as Record<string, string | undefined>).NODE_ENV === 'test';

// Lazy-initialize the Google Gen AI client with GEMINI_API_KEY
let _ai: GoogleGenAI | null = null;
function getAi(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!_ai) {
    _ai = new GoogleGenAI({ apiKey });
  }
  return _ai;
}

// gemini-2.5-flash was retired for new users (404). Override with GEMINI_MODEL if needed.
export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const GEMINI_FALLBACK_MODELS = ['gemini-3.6-flash'];

function isTransientAiError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const record = error as { status?: unknown; code?: unknown; message?: unknown };
  const status = typeof record.status === 'number' ? record.status : Number(record.status);
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const msg = String(record.message ?? record.code ?? '').toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('429') ||
    msg.includes('timeout')
  );
}

async function generateJsonWithRetry<T>(client: GoogleGenAI, prompt: string): Promise<T> {
  const models = Array.from(new Set([GEMINI_MODEL, ...GEMINI_FALLBACK_MODELS]));
  let lastError: unknown;

  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await client.models.generateContent({
          model,
          contents: prompt,
          config: { responseMimeType: 'application/json' },
        });
        return JSON.parse(extractJsonFromText(response.text || '')) as T;
      } catch (error) {
        lastError = error;
        if (!isTransientAiError(error)) break;
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 350));
        }
      }
    }
  }

  throw lastError;
}

/** Thrown when the AI plan cannot be generated. Never replaced with a made-up template. */
export class AiUnavailableError extends Error {
  constructor() {
    super('AI_UNAVAILABLE');
    this.name = 'AiUnavailableError';
  }
}

// ─── Interfaces & Types ────────────────────────────────────────────────────────

export interface StudentProfileInput {
  name: string;
  college: string;
  specialty: string;
  skills: string[];
  bio?: string;
  points?: number;
}

export interface AvailableTeamInput {
  id: string;
  name: string;
  projectTitle?: string;
  domain?: string;
  goal?: string;
  level?: string;
  slots: number;
  maxSlots: number;
  existingMembers?: {
    name: string;
    role: string;
    domain: string;
  }[];
}

export interface TeamMatchRecommendation {
  teamId: string;
  teamName: string;
  matchScore: number; // 0 - 100
  recommendedRole: string;
  synergyAnalysis: string;
  reasons: string[];
  skillsMatched: string[];
  learningOpportunities: string[];
}

export interface MatchTeamResult {
  studentName: string;
  source?: 'AI' | 'GROUNDED_MATCH';
  topRecommendation: TeamMatchRecommendation | null;
  allMatches: TeamMatchRecommendation[];
  overallAdvice: string;
}

export interface ProjectBreakdownInput {
  teamName: string;
  projectTitle: string;
  domain: string;
  goal: string;
  teamMembers: {
    name: string;
    role: string;
    domain: string;
    skills?: string[];
  }[];
  deadlineWeeks?: number;
  lang?: 'ar' | 'en';
}

export type ProjectTaskTrack =
  | 'Analysis & Research'
  | 'Business & Strategy'
  | 'Systems & Data'
  | 'Application & UI'
  | 'Quality & Delivery'
  | string;

export interface TaskBreakdownItem {
  id: string;
  title: string;
  description: string;
  track: ProjectTaskTrack;
  suggestedAssignee: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  estimatedHours: number;
  practicalImpact: string;
}

export interface ProjectPhaseBreakdown {
  phaseNumber: number;
  phaseName: string;
  duration: string;
  tasks: TaskBreakdownItem[];
}

export interface ProjectBreakdownResult {
  projectTitle: string;
  teamName: string;
  executiveSummaryEn: string;
  executiveSummaryAr: string;
  architectureOverview: string;
  phases: ProjectPhaseBreakdown[];
  riskMitigation: {
    risk: string;
    mitigation: string;
  }[];
  synergyBestPractices: string[];
}

// ─── Helper Functions ──────────────────────────────────────────────────────────

/**
 * Strips markdown code blocks if the model wrapped the JSON string in ```json ... ```
 */
function extractJsonFromText(rawText: string): string {
  let cleaned = rawText.trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }
  return cleaned.trim();
}

// ─── AI Service Methods ────────────────────────────────────────────────────────

/**
 * 1. Match a student's skills, college, and specialty to available practical teams.
 */
export async function matchStudentToTeams(
  student: StudentProfileInput,
  teams: AvailableTeamInput[]
): Promise<MatchTeamResult> {
  if (teams.length === 0) {
    return {
      studentName: student.name,
      source: 'GROUNDED_MATCH',
      topRecommendation: null,
      allMatches: [],
      overallAdvice: 'لا توجد فرق مفتوحة متاحة حالياً لهذا المشروع.',
    };
  }

  const client = getAi();
  if (!client || isTestEnvironment()) {
    return groundedTeamMatch(student, teams);
  }

  const prompt = `
You are a realistic team-matching assistant for "Sanad", a university practical project platform.
Match the student ONLY to teams listed in AVAILABLE TEAMS below using their exact teamId.
NEVER invent teams, courses, skills, or technical domains not present in the provided data.
If the student's skills are empty or do not match well, state that honestly and keep scores realistic.

STUDENT PROFILE:
- Name: ${student.name}
- College: ${student.college}
- Specialty: ${student.specialty}
- Skills: ${student.skills.join(', ') || 'None specified'}
- Bio: ${student.bio || 'Not provided'}

AVAILABLE TEAMS:
${JSON.stringify(teams, null, 2)}

RESPOND ONLY WITH VALID JSON:
{
  "studentName": "${student.name}",
  "topRecommendation": {
    "teamId": "exact id from AVAILABLE TEAMS",
    "teamName": "exact name",
    "matchScore": 75,
    "recommendedRole": "string",
    "synergyAnalysis": "string in Arabic",
    "reasons": ["string"],
    "skillsMatched": ["string"],
    "learningOpportunities": ["string"]
  },
  "allMatches": [
    {
      "teamId": "exact id from AVAILABLE TEAMS",
      "teamName": "exact name",
      "matchScore": 75,
      "recommendedRole": "string",
      "synergyAnalysis": "string in Arabic",
      "reasons": ["string"],
      "skillsMatched": ["string"],
      "learningOpportunities": ["string"]
    }
  ],
  "overallAdvice": "string in Arabic"
}
`;

  try {
    const parsed = await generateJsonWithRetry<MatchTeamResult>(client, prompt);
    const allowedIds = new Set(teams.map((t) => t.id));
    const filteredMatches = (parsed.allMatches || []).filter((m) => allowedIds.has(m.teamId));
    const top =
      parsed.topRecommendation && allowedIds.has(parsed.topRecommendation.teamId)
        ? parsed.topRecommendation
        : filteredMatches[0] || null;

    if (!top && filteredMatches.length === 0) {
      return groundedTeamMatch(student, teams);
    }

    return {
      studentName: student.name,
      source: 'AI',
      topRecommendation: top,
      allMatches: filteredMatches,
      overallAdvice: parsed.overallAdvice || 'مقترح مساعد مبني على بيانات الفريق والملف الشخصي.',
    };
  } catch (error) {
    console.error('Gemini API team matching error:', error);
    return groundedTeamMatch(student, teams);
  }
}

/**
 * 2. Break down a team's project goal into actionable academic and practical milestones.
 */
export async function generateProjectPlan(
  projectData: ProjectBreakdownInput
): Promise<ProjectBreakdownResult> {
  if (!process.env.GEMINI_API_KEY || process.env.NODE_ENV === 'test') {
    throw new AiUnavailableError();
  }

  const isAr = projectData.lang !== 'en';

  const prompt = `
You are a practical Academic & Technical Project Advisor for "Sanad" (سند), a university experiential learning platform across Business Information Systems, Accounting, Business Administration, and Computer Science.
Generate a realistic, discipline-appropriate project breakdown strictly grounded in the team and project details below.
${isAr ? 'IMPORTANT LANGUAGE RULE: The student is using the Arabic interface. Write ALL human-readable fields (phaseName, duration, track, task title, task description, practicalImpact, risk, mitigation, synergyBestPractices, executiveSummaryAr) in clear, natural Arabic. You may keep standard technical/business terms bilingual in parentheses when helpful, e.g. "تحليل نقاط القوة والضعف (SWOT)" or "تحليل البيانات (Data Analysis)".' : 'Write all fields in clear English.'}

TEAM & PROJECT DETAILS:
- Team Name: ${projectData.teamName}
- Project Title: ${projectData.projectTitle}
- Domain: ${projectData.domain}
- Project Goal: ${projectData.goal}
- Duration (Weeks): ${projectData.deadlineWeeks || 12}
- Team Members & Roles:
${projectData.teamMembers.map((m) => `  * ${m.name} | Role: ${m.role} | Domain: ${m.domain} | Skills: ${m.skills?.join(', ') || 'N/A'}`).join('\n')}

INSTRUCTIONS:
1. Provide an executive summary in both English and clear Arabic (friendly, practical academic tone).
2. Define a clean 3-phase roadmap suited to the project's actual domain (do NOT force IoT, hardware, or unrelated tech stacks if the project is business, accounting, management, or web/data):
   - Phase 1: ${isAr ? 'الاستكشاف والبحث وتحليل المتطلبات' : 'Scoping, Research & Requirements Analysis'}
   - Phase 2: ${isAr ? 'التنفيذ الأساسي والنمذجة وبناء الحل' : 'Core Execution, Domain Modeling & Implementation'}
   - Phase 3: ${isAr ? 'الاختبار ومراجعة الجودة والعرض النهائي' : 'Testing, Quality Review & Final Presentation'}
3. Map every task to an appropriate track ${isAr ? 'in Arabic (e.g. "التحليل والبحث"، "الأعمال والاستراتيجية"، "النظم والبيانات"، "التطبيق والواجهة"، "الجودة والتسليم")' : "such as: 'Analysis & Research' | 'Business & Strategy' | 'Systems & Data' | 'Application & UI' | 'Quality & Delivery'"}.
4. Assign tasks ONLY to members listed above in TEAM MEMBERS & ROLES (never invent member names).
5. Highlight the practical academic/business deliverable outcome ("practicalImpact") for each task.
6. List top 3 realistic project risks with concrete mitigations.

RESPOND ONLY WITH A VALID JSON OBJECT conforming to this exact TypeScript structure:
{
  "projectTitle": "${projectData.projectTitle}",
  "teamName": "${projectData.teamName}",
  "executiveSummaryEn": "string",
  "executiveSummaryAr": "string in Arabic",
  "architectureOverview": "string",
  "phases": [
    {
      "phaseNumber": 1,
      "phaseName": "string",
      "duration": "Weeks 1-3",
      "tasks": [
        {
          "id": "task-1",
          "title": "string",
          "description": "string",
          "track": "Analysis & Research",
          "suggestedAssignee": "exact member name from input",
          "priority": "HIGH",
          "estimatedHours": 18,
          "practicalImpact": "string"
        }
      ]
    }
  ],
  "riskMitigation": [
    {
      "risk": "string",
      "mitigation": "string"
    }
  ],
  "synergyBestPractices": [
    "string",
    "string"
  ]
}
`;

  const client = getAi();
  if (!client || isTestEnvironment()) {
    throw new AiUnavailableError();
  }

  try {
    return await generateJsonWithRetry<ProjectBreakdownResult>(client, prompt);
  } catch (error) {
    console.error('Gemini API project assistant error:', error);
    throw new AiUnavailableError();
  }
}

// ─── Grounded Deterministic Matching (No fabricated boilerplate) ─────────────

function groundedTeamMatch(
  student: StudentProfileInput,
  teams: AvailableTeamInput[]
): MatchTeamResult {
  const openTeams = teams.filter((t) => t.slots > 0);
  if (openTeams.length === 0) {
    return {
      studentName: student.name,
      source: 'GROUNDED_MATCH',
      topRecommendation: null,
      allMatches: [],
      overallAdvice: 'لا توجد فرق بها مقاعد شاغرة متاحة حالياً.',
    };
  }

  const normalizedSkills = student.skills.map((s) => s.trim()).filter(Boolean);
  const studentTerms = [
    ...normalizedSkills,
    student.specialty || '',
    student.college || '',
  ]
    .map((v) => v.trim().toLowerCase())
    .filter((v) => v.length >= 2);

  const matches: TeamMatchRecommendation[] = openTeams.map((team) => {
    const haystack = `${team.name} ${team.goal || ''} ${team.projectTitle || ''} ${team.domain || ''}`.toLowerCase();
    const skillsMatched = normalizedSkills.filter((sk) => haystack.includes(sk.toLowerCase()));
    const memberDomains = new Set((team.existingMembers || []).map((m) => m.domain.toLowerCase()));
    const complementsDomain =
      Boolean(student.college) && !memberDomains.has(student.college.toLowerCase());

    const termHits = studentTerms.filter((t) => haystack.includes(t)).length;
    const rawScore =
      skillsMatched.length * 25 +
      (termHits > 0 ? 15 : 0) +
      (complementsDomain ? 15 : 0) +
      10; // open slot baseline
    const matchScore = Math.min(100, Math.max(10, rawScore));

    const memberLearning = Array.from(
      new Set((team.existingMembers || []).map((m) => m.role).filter(Boolean))
    ).slice(0, 3);

    const reasons: string[] = [
      `الفريق يضم ${team.slots} مقاعد شاغرة من أصل ${team.maxSlots}.`,
    ];
    if (skillsMatched.length > 0) {
      reasons.push(`تطابق مهاراتك المعلنة مع وصف/مجال المشروع: ${skillsMatched.join('، ')}.`);
    }
    if (complementsDomain && student.college) {
      reasons.push(`تخصصك (${student.college}) يضيف تنوعاً معرفياً لأعضاء الفريق الحاليين.`);
    }

    return {
      teamId: team.id,
      teamName: team.name,
      matchScore,
      recommendedRole: student.specialty?.trim() || 'عضو فريق',
      synergyAnalysis:
        skillsMatched.length > 0
          ? `فريق "${team.name}" يتقاطع مع مهاراتك (${skillsMatched.join('، ')}) ولديه ${team.slots} مقاعد متاحة.`
          : `فريق "${team.name}" لديه ${team.slots} مقاعد متاحة${team.domain ? ` في مجال ${team.domain}` : ''}. لا توجد مهارات مطابقة نصياً، راجع هدف الفريق قبل الانضمام.`,
      reasons,
      skillsMatched,
      learningOpportunities:
        memberLearning.length > 0
          ? memberLearning.map((r) => `التعاون مع ${r}`)
          : ['التنسيق الجماعي وتنفيذ المخرجات العملية'],
    };
  });

  matches.sort((a, b) => b.matchScore - a.matchScore);

  return {
    studentName: student.name,
    source: 'GROUNDED_MATCH',
    topRecommendation: matches[0] || null,
    allMatches: matches,
    overallAdvice:
      normalizedSkills.length === 0
        ? 'أضف مهاراتك في ملفك الشخصي لتحصل على ترشيحات أدق للفرق المناسبة.'
        : 'هذه الترشيحات استرشادية ومبنية على المهارات المسجلة في ملفك وبيانات الفرق الفعلية.',
  };
}

/**
 * 3. Suggest PROJECTS (not teams) that fit a student's skills and enrolled subjects.
 * General projects (no subject) and subject projects are both candidates.
 */
export interface ProjectMatchInput {
  id: string;
  title: string;
  description: string;
  domain: string;
  type: string;
  courseName?: string | null;
  isGeneral: boolean;
  tasks: string[];
}

export interface ProjectMatchRecommendation {
  projectId: string;
  projectTitle: string;
  matchScore: number;
  reasons: string[];
  skillsMatched: string[];
}

export interface MatchProjectResult {
  studentName: string;
  source?: 'AI' | 'GROUNDED_MATCH';
  recommendations: ProjectMatchRecommendation[];
  overallAdvice: string;
}

export interface StudentProjectMatchInput {
  name: string;
  skills: string[];
  enrolledCourses: string[];
}

function fallbackProjectMatch(
  student: StudentProjectMatchInput,
  projects: ProjectMatchInput[]
): MatchProjectResult {
  const courses = new Set(student.enrolledCourses.map((c) => c.toLowerCase()));

  const recommendations = projects
    .map((p) => {
      const haystack = `${p.title} ${p.description} ${p.domain} ${p.tasks.join(' ')}`.toLowerCase();
      const skillsMatched = student.skills.filter((s) => haystack.includes(s.toLowerCase()));
      const courseMatch = !p.isGeneral && !!p.courseName && courses.has(p.courseName.toLowerCase());
      const raw = skillsMatched.length * 25 + (courseMatch ? 40 : 0);
      const matchScore = Math.min(100, raw);
      return {
        projectId: p.id,
        projectTitle: p.title,
        matchScore,
        reasons: [
          ...(courseMatch ? [`مرتبط بمادة مسجلة لديك: ${p.courseName}`] : []),
          ...(skillsMatched.length ? [`يتطابق مع مهاراتك: ${skillsMatched.join(', ')}`] : []),
        ],
        skillsMatched,
      };
    })
    .filter((r) => r.matchScore > 0)
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 10);

  return {
    studentName: student.name,
    source: 'GROUNDED_MATCH',
    recommendations,
    overallAdvice:
      recommendations.length === 0
        ? 'لم نجد مشروعات تطابق مهاراتك ومقرراتك حالياً. جرّب تحديث مهاراتك أو تصفح المشروعات العامة.'
        : 'ترشيحات استرشادية مبنية على تطابق مهاراتك ومقرراتك المسجلة فعلياً، وتظل قائمة التعلم والتطبيق العملي متاحة لاختيارك.',
  };
}

export async function matchStudentToProjects(
  student: StudentProjectMatchInput,
  projects: ProjectMatchInput[]
): Promise<MatchProjectResult> {
  if (projects.length === 0) {
    return {
      studentName: student.name,
      source: 'GROUNDED_MATCH',
      recommendations: [],
      overallAdvice: 'لا توجد مشروعات متاحة لك حالياً.',
    };
  }

  const client = getAi();
  if (!client || isTestEnvironment()) {
    return fallbackProjectMatch(student, projects);
  }

  const prompt = `
You match a university student to practical projects for the Sanad (سند) platform.
Only recommend projects listed in PROJECTS below using their exact projectId. Never invent projects or skills.

STUDENT:
- Name: ${student.name}
- Skills: ${student.skills.join(', ') || 'none listed'}
- Enrolled subjects: ${student.enrolledCourses.join(', ') || 'none'}

PROJECTS (only these are allowed; use their exact ids):
${JSON.stringify(projects, null, 2)}

TASK:
1. Score each project 0-100 for this student based on real skill overlap and enrolled subject match.
2. Prefer projects that match the student's enrolled subjects. General projects (isGeneral true) are valid for any student.
3. Only include projects with a score above 0.

RESPOND ONLY WITH VALID JSON:
{
  "studentName": "${student.name}",
  "recommendations": [
    { "projectId": "string", "projectTitle": "string", "matchScore": 90, "reasons": ["string"], "skillsMatched": ["string"] }
  ],
  "overallAdvice": "string"
}
`;

  try {
    const parsed = await generateJsonWithRetry<MatchProjectResult>(client, prompt);
    const byId = new Map(projects.map((p) => [p.id, p]));
    const recommendations = (parsed.recommendations || [])
      .filter((r) => byId.has(r.projectId))
      .map((r) => {
        const real = byId.get(r.projectId)!;
        const score = Number(r.matchScore);
        return {
          ...r,
          projectTitle: real.title,
          matchScore: Number.isFinite(score) ? Math.min(100, Math.max(1, Math.round(score))) : 50,
          reasons: Array.isArray(r.reasons) ? r.reasons.slice(0, 4) : [],
          skillsMatched: Array.isArray(r.skillsMatched) ? r.skillsMatched : [],
        };
      });
    return {
      studentName: student.name,
      source: 'AI',
      recommendations,
      overallAdvice: parsed.overallAdvice || 'مقترحات استرشادية مبنية على مقرراتك ومهاراتك المسجلة.',
    };
  } catch (error) {
    console.error('Gemini API project matching error:', error);
    return fallbackProjectMatch(student, projects);
  }
}
