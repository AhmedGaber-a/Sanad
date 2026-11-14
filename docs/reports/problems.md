# Elite Synergy — Platform Problems & Audit Report

**Branch**: `audit/security-and-quality`  
**Base Commit**: `634740a` (`origin/site-polish`)  
**Audit Date**: November 2026  
**Stack**: Next.js 14.2.35 (App Router), Prisma 5.22.0, PostgreSQL (Neon), Vercel Blob (Private Store)

---

## 1. Executive Summary

A comprehensive security, quality, database, and architectural audit was performed on the current production head of `site-polish` (`634740a`). All 21 historical findings from `docs/ANALYSIS.md` were re-verified against live source code, and 8 new security and robustness findings were identified.

### Severity Breakdown (29 Total Cataloged Problems)

| Severity | Total | Still Open | Already Fixed | Not Reproducible |
| :--- | :---: | :---: | :---: | :---: |
| **Critical** | 3 | 2 | 1 | 0 |
| **High** | 8 | 6 | 2 | 0 |
| **Medium** | 12 | 12 | 0 | 0 |
| **Low** | 6 | 6 | 0 | 0 |
| **Total** | **29** | **26** | **3** | **0** |

- **Already Fixed (3 items)**:
  - `CRIT-01`: Public routes in `AppLayout.tsx` (`/auth/forgot`, `/auth/reset`, `/privacy`, `/terms`, `/resources` now in `PUBLIC_ROUTES`).
  - `HIGH-01`: Orphaned mock meeting page (`src/app/meeting/[id]/page.tsx` replaced with clean redirect to `/`).
  - `HIGH-05`: Password recovery for allowed emails (`forgot/route.ts` uses `isLoginAllowed` instead of `isUniversityEmail`).
  - *Additionally confirmed fixed in git history*: Community private upload token proxy (`/api/community/file`), video guard (no skip/download/speedup), English "Practical" -> "Projects" label translations, community image retry on slow networks, mobile community post header stacking.
- **Still Open (26 items)**: 2 Critical, 6 High, 12 Medium, 6 Low requiring prioritized remediation in Phase 2.

---

## 2. Master Problems Table

| ID | Severity | Area | File Path & Lines | Impact (Plain Arabic-friendly English) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CRIT-01** | Critical | Auth / Routing | `src/components/layout/AppLayout.tsx` (L8-23) | Logged-out users who forgot passwords or visited public legal pages were kicked to `/auth/login`. | **Already Fixed** |
| **CRIT-02** | Critical | Auth / Token Claims | `src/app/api/auth/login/route.ts` (L98-103) | JWT token payload sets `role: user.role` (display string e.g. "Student") instead of `user.userRole` (`STUDENT` \| `INSTRUCTOR`). Any claim-based role verification receives job title rather than system authorization permission. | **Still Open** |
| **CRIT-03** | Critical | Auth / Rate Limiting | `src/app/api/auth/resend-otp/route.ts` (L9-37) | No IP-based rate limiting on OTP resend. An attacker can iterate student emails and flood Egyptian university student inboxes, exhausting SMTP quotas and causing Denial of Service. | **Still Open** |
| **HIGH-01** | High | Quality / Data Policy | `src/app/meeting/[id]/page.tsx` (L1-8) | Orphaned meeting page contained hardcoded fake participant arrays and simulated chat transcripts, violating zero-mock policy. | **Already Fixed** |
| **HIGH-02** | High | API Routes / UX | `src/app/api/teams/route.ts` (L195-198) | Meaningful Arabic transaction validation errors (e.g. project slot limits, existing team membership) are caught and swallowed, returning a generic 500 error instead of a descriptive 400 response. | **Still Open** |
| **HIGH-03** | High | UI / Role Separation | `src/components/layout/Navbar.tsx` (L53-59) & `AppLayout.tsx` (L58-61) | Doctors navigating to home, community, or projects are trapped in the student navbar with no link back to `/instructor/grading`. Furthermore, `AppLayout` renders the student navbar and footer over the doctor shell on `/instructor/*` pages. | **Still Open** |
| **HIGH-04** | High | Database / Performance | `src/app/api/instructor/projects/route.ts` (L64-82) | Nested Prisma `findMany` queries submissions on `teamMember` up to 1,000 members, generating heavy repetitive N+1 subqueries on Neon Postgres during doctor grading. | **Still Open** |
| **HIGH-05** | High | Auth / Recovery | `src/app/api/auth/forgot/route.ts` (L26) | Password recovery previously rejected `EXTRA_LOGIN_EMAILS` (evaluator and test accounts) because it strictly enforced `isUniversityEmail`. | **Already Fixed** |
| **SEC-01** | High | Security / Stored XSS | `src/app/api/projects/[id]/submissions/route.ts` (L49), `src/app/api/profile/route.ts` (L158), `src/app/instructor/grading/page.tsx` (L348) | User-submitted URLs (`fileUrl`, `resumeUrl`, `collabItem.url`) are stored without protocol validation. A malicious user can inject `javascript:...` links that execute arbitrary JavaScript when clicked by doctors in grading or students in profiles. | **Still Open** |
| **SEC-02** | High | Auth / Abuse | `src/app/api/auth/register/route.ts` (L11-60) | Registration endpoint lacks IP rate limiting. An automated attacker can spam sign-up submissions, creating unverified user records and triggering thousands of unsolicited OTP emails. | **Still Open** |
| **SEC-03** | High | Role Separation | `src/app/api/teams/route.ts` (L89), `teams/join/route.ts` (L9), `projects/[id]/submissions/route.ts` (L13) | Student team operations and project submissions do not enforce `authUser.userRole === 'STUDENT'`. Doctors (`INSTRUCTOR`) can create or join student teams and submit coursework solutions to their own assignments. | **Still Open** |
| **SEC-04** | Medium | AI / Quota Exhaustion | `src/app/api/ai/match-team/route.ts` (L9-15), `ai/project-assistant/route.ts` (L8-14) | Gemini AI endpoints lack per-user hourly rate limiting. Any authenticated user can flood requests, exhausting monthly Google Gemini API quotas and incurring unnecessary API costs. | **Still Open** |
| **SEC-05** | Medium | Upload Security | `src/app/api/community/upload/route.ts` (L39-55) | Vercel Blob client token generator ignores the requested pathname. Clients can request upload tokens for arbitrary blob store paths instead of being restricted to `community/`. | **Still Open** |
| **SEC-06** | Medium | Security / Client XSS | `src/lib/utils/communityUpload.ts` (L47-53) & `src/app/community/page.tsx` (L1147) | `communityFileSrc` returns non-blob URLs verbatim without scheme validation. If a post's `fileUrl` contains `javascript:...`, clicking the attachment button executes malicious script in the viewer's browser. | **Still Open** |
| **MED-01** | Medium | UI / UX Content | `src/components/home/TestimonialsSection.tsx` (L6-28) | Production homepage contains informal jokes ("مشروع يدخلنا السجن 😂", "El mawke3 da top el top"), damaging the academic credibility of the university platform. | **Still Open** |
| **MED-02** | Medium | Assets / Performance | `public/` & `public/assets/` (L1-10) | Over 7 MB of uncompressed large PNG illustration files (up to 2 MB each) consume student cellular mobile data and slow initial load times on Egyptian networks. | **Still Open** |
| **MED-03** | Medium | UI / Layout Shift | `src/app/layout.tsx` (L46) | Server-rendered HTML outputs `<html lang="en">` without `dir="rtl"`. Direction is applied client-side in React `useEffect`, causing an annoying LTR-to-RTL layout flash on first paint. | **Still Open** |
| **MED-04** | Medium | Code Duplication | `src/app/api/teams/[id]/route.ts` (L169-247) & `teams/join/route.ts` (L23-128) | Atomic team slot checks, active project limits, and member insertion transactions are copy-pasted in two separate routes, causing maintenance divergence. | **Still Open** |
| **MED-05** | Medium | Code Duplication | `src/lib/services/publicUser.ts` (L3-12) & 6 route files | Ad-hoc Prisma user projection objects (`AUTHOR_FIELDS`, `PERSON`, `STUDENT_FIELDS`) exist across 6 route files instead of sharing standard public user projections. | **Still Open** |
| **MED-06** | Medium | Database / Indexing | `prisma/schema.prisma` (L49, L181, L273) | Missing database indexes on `User.points(sort: Desc)`, `User.academicYear`, `Team.slots`, and `TeamMessage.[teamId, createdAt]`, forcing full table scans on leaderboards and team chats. | **Still Open** |
| **MED-07** | Medium | Database / Schema | `prisma/schema.prisma` (L80, L368, L375-387) | Dead `CommentReply` model remains in schema despite comments using self-referencing `nestedReplies` on `PostComment`. | **Still Open** |
| **MED-08** | Medium | Code Quality / Policy | `src/lib/data/` (7 files) | 7 unused legacy mock data files (`community.ts`, `messages.ts`, `mock-user.ts`, `notifications.ts`, `peers.ts`, `projects.ts`, `testimonials.ts`) totaling ~1,500 lines violate zero mock data policy. | **Still Open** |
| **MED-09** | Medium | Architecture | `src/app/api/auth/login/register`, `login/verify`, `community/posts`, `community/posts/[id]` | Redundant re-export shim routes increase routing confusion without providing functional value. | **Still Open** |
| **LOW-01** | Low | Performance / Auth | `src/app/api/auth/login/route.ts` (L35-50) | Every login attempt eagerly loads the user's full project portfolio and team memberships before validating the password hash. | **Still Open** |
| **LOW-02** | Low | Dependencies | `package.json` & `npm audit` | 25 reported dependency vulnerabilities (1 critical, 9 high, 11 moderate, 4 low) in transitive packages (report only; do not run `--force`). | **Still Open** |
| **LOW-03** | Low | Validation | `src/app/api/teams/[id]/route.ts` (L144-150) | Team workspace messages lack maximum length validation, allowing arbitrarily large text payloads into `TeamMessage`. | **Still Open** |
| **LOW-04** | Low | Build Tooling | `tsconfig.json` (L25) | `.next/types/**/*.ts` in tsconfig include list can cause type-check failures if stale build artifacts exist from previous branch switches. | **Still Open** |
| **SEC-07** | Low | DX / Clean Logs | `src/lib/services/aiModeration.ts` (L8-9) & `aiService.ts` (L5-6) | Top-level eager instantiation `new GoogleGenAI(...)` without API key logs 10 warning lines to console during production build. | **Still Open** |
| **SEC-08** | Low | Privacy / Caching | Authenticated API routes (`/api/profile`, `/api/messages`, `/api/notifications`, `/api/points`, `/api/collab/[id]`) | Private authenticated JSON responses lack explicit `Cache-Control: private, no-store` headers, risking caching by aggressive intermediate proxies. | **Still Open** |

---

## 3. Detailed Problem Specifications

### CRIT-02: User Role Token Payload Mismatch
- **Severity**: Critical
- **Area**: Authentication & Authorization
- **Location**: `src/app/api/auth/login/route.ts` (L98-103)
- **Evidence**:
  ```ts
  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role, // <-- user.role is display title (e.g. "Student" or "Cloud Architect")
    tv: user.tokenVersion,
  });
  ```
- **Impact (Arabic-friendly English)**:
  الـ JWT يحمل في حقل `role` المسمى الوظيفي للطالب وليس صلاحيته النظامية `userRole` (`STUDENT` أو `INSTRUCTOR`). إذا تم فحص الـ token في أي طبقة وسيطة للتحقق من صلاحيات الدكتور، تفشل العملية أو يتم تجاوزها.
- **Proposed Fix**:
  تعديل `signToken` ليمرر `userRole: user.userRole` و `role: user.userRole` لضمان صحة التحقق من صلاحيات الدكتور والطالب في الـ JWT.
- **Status**: Still Open

---

### CRIT-03: Missing IP Rate Limiting on OTP Resend
- **Severity**: Critical
- **Area**: Security & Anti-Abuse
- **Location**: `src/app/api/auth/resend-otp/route.ts` (L9-37)
- **Evidence**:
  ```ts
  // Only email cooldown exists, no IP limit:
  const latest = await prisma.verificationToken.findFirst({
    where: { identifier: trimmedEmail },
    orderBy: { createdAt: 'desc' },
  });
  if (latest && Date.now() - latest.createdAt.getTime() < 60 * 1000) return genericOk();
  ```
- **Impact (Arabic-friendly English)**:
  المسار يمنع فقط تكرار الإرسال لنفس الإيميل خلال دقيقة، لكن لا يوجد أي حد على الـ IP. يستطيع المهاجم عمل Loop على آلاف إيميلات الطلاب وإرسال رسائل لهم جميعاً دفعة واحدة، مما يؤدي لاستهلاك رصيد الـ SMTP وإزعاج الطلاب وحجب الخدمة (Email Bombing / DoS).
- **Proposed Fix**:
  إضافة فحص `ipOverLimit('resend-otp', clientIp(req.headers), 10)` كما هو متبع في مسار `forgot/route.ts`.
- **Status**: Still Open

---

### HIGH-02: Swallowed Team Creation Validation Errors
- **Severity**: High
- **Area**: API Routes / UX
- **Location**: `src/app/api/teams/route.ts` (L195-198)
- **Evidence**:
  ```ts
  } catch (error) {
    console.error('Create team error:', error);
    return NextResponse.json({ error: 'Failed to create team' }, { status: 500 });
  }
  ```
- **Impact (Arabic-friendly English)**:
  عندما يحاول الطالب إنشاء فريق وتفشل العملية بسبب منطقي (مثل اكتمال الحد الأقصى للفرق في المشروع أو كونه مسجلاً بالفعل في فريق آخر)، يتم ابتلاع رسالة الخطأ العربية الواضحة وإرجاع خطأ 500 عام يوحي بانهيار السيرفر.
- **Proposed Fix**:
  استخراج رسالة الخطأ `error instanceof Error ? error.message : 'فشل إنشاء الفريق'` وإرجاع كود 400، متطابقاً مع ما تم تنفيذه في `teams/join/route.ts`.
- **Status**: Still Open

---

### HIGH-03: Doctor Navigation Trapped in Student Navbar & Shell Conflict
- **Severity**: High
- **Area**: UI / Role Separation & Navigation
- **Location**: `src/components/layout/Navbar.tsx` (L53-59) & `src/components/layout/AppLayout.tsx` (L58-61)
- **Evidence**:
  ```tsx
  // src/components/layout/AppLayout.tsx:
  return (
    <>
      <Navbar />
      <main className="min-h-screen">{children}</main>
      <Footer />
    </>
  )
  ```
- **Impact (Arabic-friendly English)**:
  الدكتور يمتلك Shell منفصل في `/instructor/grading`، ولكن عند الدخول إلى الصفحة يظهر له شريط تنقل الطلاب (Navbar) بالإضافة لشريط الدكتور مما يسبب ازدواجية. وإذا انتقل لصفحة أخرى مثل المعرض أو المجتمع، يختفي رابط العودة للوحة تقييم الدكتور ويظل محبوساً في صفحات الطلاب.
- **Proposed Fix**:
  1. في `AppLayout.tsx`: إخفاء `Navbar` و `Footer` إذا كان المسار يبدأ بـ `/instructor`.
  2. في `Navbar.tsx`: إضافة رابط واضح "لوحة الدكتور / Doctor Dashboard" في القائمة الرئيسية والقائمة المنسدلة عند `user.userRole === 'INSTRUCTOR'`.
- **Status**: Still Open

---

### HIGH-04: N+1 Subqueries in Instructor Grading API
- **Severity**: High
- **Area**: Database / Performance
- **Location**: `src/app/api/instructor/projects/route.ts` (L64-82)
- **Evidence**:
  ```ts
  const members = await prisma.teamMember.findMany({
    where: { user: STUDENT_WHERE, team: { projectId: { not: null } } },
    select: {
      user: { select: STUDENT_FIELDS },
      team: {
        select: {
          submissions: { orderBy: { createdAt: 'desc' }, take: 1, select: { url: true, status: true } },
        },
      },
    },
    take: 1000,
  });
  ```
- **Impact (Arabic-friendly English)**:
  استعلام تقييم مشاريع الفرق للدكاترة يقوم بجلب حتى 1000 عضو فريق مع استعلام فرعي `submissions: take 1` لكل فريق، مما يولد مئات الاستعلامات المتكررة (N+1 queries) ويسبب بطء شديد في لوحة تحكم الدكتور مع زيادة عدد الفرق.
- **Proposed Fix**:
  فصل جلب أحدث تسليمات الفرق في استعلام مجمّع واحد `teamSubmission.findMany` أو تجميع النتائج عبر `teamId` المباشر.
- **Status**: Still Open

---

### SEC-01: Stored XSS via Unvalidated Link Protocols
- **Severity**: High
- **Area**: Security / Injection
- **Location**:
  - `src/app/api/projects/[id]/submissions/route.ts` (L49)
  - `src/app/api/profile/route.ts` (L130, L158)
  - `src/app/api/collab/[id]/route.ts` (L79)
  - `src/app/instructor/grading/page.tsx` (L348)
- **Evidence**:
  ```tsx
  // src/app/instructor/grading/page.tsx:
  <a href={row.work.url} target="_blank" rel="noreferrer" className="text-indigo-600 underline">
    عرض التسليم
  </a>
  ```
- **Impact (Arabic-friendly English)**:
  يستطيع أي طالب إرسال رابط حل أو سيرة ذاتية بصيغة `javascript:alert(document.cookie)`. عندما يضغط الدكتور أو الطالب الآخر على زر "عرض التسليم" أو "تحميل السيرة الذاتية"، يتم تنفيذ كود JavaScript خبيث في متصفح الضحية (Stored XSS).
- **Proposed Fix**:
  التحقق في الـ API وعند العرض في الواجهة أن أي رابط يبدأ حصراً بـ `https://` أو `http://` أو مسار محلي آمن، ورفض أي رابط يحتوي على `javascript:` أو بروتوكولات غير آمنة.
- **Status**: Still Open

---

### SEC-02: Missing IP Rate Limiting on User Registration
- **Severity**: High
- **Area**: Security / Anti-Abuse
- **Location**: `src/app/api/auth/register/route.ts` (L11-60)
- **Evidence**:
  مسار إنشاء الحساب لا يحتوي على أي فحص `ipOverLimit`.
- **Impact (Arabic-friendly English)**:
  يستطيع أي شخص كتابة سكربت يقوم بعمل آلاف طلبات التسجيل من نفس الـ IP، مما يؤدي لحشو قاعدة البيانات بحسابات غير مفعلة وإغراق خادم الإيميلات بآلاف الرسائل.
- **Proposed Fix**:
  تطبيق حد على مستوى الـ IP (مثلاً 10 طلبات تسجيل في الساعة لكل IP).
- **Status**: Still Open

---

### SEC-03: Lack of Student Role Verification on Team & Submission APIs
- **Severity**: High
- **Area**: Role Separation & Business Logic
- **Location**:
  - `src/app/api/teams/route.ts` (L89)
  - `src/app/api/teams/join/route.ts` (L9)
  - `src/app/api/projects/[id]/submissions/route.ts` (L13)
- **Evidence**:
  المسارات تفحص فقط `getAuthUser(req)` وتتأكد من وجود المستخدم، لكنها لا تفحص `authUser.userRole === 'STUDENT'`.
- **Impact (Arabic-friendly English)**:
  يستطيع حساب الدكتور (`INSTRUCTOR`) إنشاء فرق طلابية، أو الانضمام كعضو في فريق طلابي، أو رفع حل لمشروعه العملي الخاص، مما يخل بالانفصال الصارم بين مسار الطالب ومسار الدكتور.
- **Proposed Fix**:
  إضافة شرط `if (authUser.userRole !== 'STUDENT') return NextResponse.json({ error: 'هذا الإجراء مخصص للطلاب فقط' }, { status: 403 })` في مسارات الفرق والتسليمات الفردية.
- **Status**: Still Open

---

### SEC-04: Missing Rate Limiting on Gemini AI Endpoints
- **Severity**: Medium
- **Area**: Anti-Abuse & Resource Management
- **Location**: `src/app/api/ai/match-team/route.ts` & `src/app/api/ai/project-assistant/route.ts`
- **Evidence**:
  يتم استدعاء `matchStudentToTeams` و `generateProjectPlan` مباشرة بمجرد تسجيل الدخول بدون أي عداد أو فحص سقف استهلاك.
- **Impact (Arabic-friendly English)**:
  أي مستخدم مسجل يستطيع إرسال مئات الطلبات الآلية للـ AI خلال ثوانٍ، مما يستنزف الحصة الشهرية للـ Gemini API على الفور ويعطل ميزات الذكاء الاصطناعي لباقي الطلاب.
- **Proposed Fix**:
  إضافة حد استخدام بمعدل 15 طلباً في الساعة لكل مستخدم مسجل باستخدام `limits.ts`.
- **Status**: Still Open

---

### SEC-05: Missing Pathname Enclosure on Vercel Blob Token Generation
- **Severity**: Medium
- **Area**: Upload Security
- **Location**: `src/app/api/community/upload/route.ts` (L39-55)
- **Evidence**:
  ```ts
  onBeforeGenerateToken: async (_pathname, clientPayload) => {
    // _pathname is ignored, never verified to start with "community/"
  ```
- **Impact (Arabic-friendly English)**:
  توكن الرفع الصادر من الخادم لا يقيد المسار داخل مخزن Vercel Blob بـ `community/`، مما يسمح للعميل باختيار أي مسار عشوائي في الـ Blob Store الخاص بالمشروع.
- **Proposed Fix**:
  التحقق في `onBeforeGenerateToken` أن `pathname.startsWith('community/')`.
- **Status**: Still Open

---

### SEC-06: Unsafe URL Passthrough in communityFileSrc
- **Severity**: Medium
- **Area**: Security / Client-side XSS
- **Location**: `src/lib/utils/communityUpload.ts` (L47-53) & `src/app/community/page.tsx` (L1147)
- **Evidence**:
  ```ts
  export function communityFileSrc(url: string | null | undefined): string | undefined {
    if (!url) return undefined;
    if (url.includes('.blob.vercel-storage.com/')) {
      return `/api/community/file?url=${encodeURIComponent(url)}`;
    }
    return url; // <-- returns raw unverified URL verbatim
  }
  ```
- **Impact (Arabic-friendly English)**:
  إذا كان الرابط المرفق لا يتبع مخزن Vercel Blob، يتم إرجاعه كما هو واستخدامه في `<a href={communityFileSrc(post.fileUrl)}>`. إذا وضع المهاجم `javascript:evil()`, يؤدي للضغط عليه لتنفيذ كود في متصفح المستخدم.
- **Proposed Fix**:
  تقييد الإرجاع لروابط Vercel Blob المصرح بها فقط أو الروابط التي تبدأ صراحة بـ `https://`.
- **Status**: Still Open

---

### MED-01: Informal Joke Testimonials on Production Homepage
- **Severity**: Medium
- **Area**: UI / UX Content
- **Location**: `src/components/home/TestimonialsSection.tsx` (L6-28)
- **Evidence**:
  `text: 'قدرت اشارك مع طلاب تانين زي جابر، وعملنا احلى مشروع يدخلنا السجن 😂'`
- **Impact (Arabic-friendly English)**:
  نصوص الهزار والفرانكو تظهر في الصفحة الرئيسية لمنصة جامعية رسمية مما يقلل من الثقة والاحترافية.
- **Proposed Fix**:
  استبدال النصوص بآراء طلابية حقيقية وأكاديمية باللغة العربية والإنجليزية.
- **Status**: Still Open

---

### MED-02: Multi-Megabyte Illustration PNG Assets
- **Severity**: Medium
- **Area**: Assets & Performance
- **Location**: `public/` & `public/assets/`
- **Evidence**:
  `Collaborative Study in a Sunlit Library.png` (1.92 MB), `Focused Study Workspace.png` (2.03 MB), `Collaborative Study in a Cozy Workspace.png` (1.85 MB).
- **Impact (Arabic-friendly English)**:
  أكثر من 7 ميجابايت من الصور الكبيرة غير المضغوطة تبطئ تحميل الموقع للطلاب على شبكات الموبايل في مصر.
- **Proposed Fix**:
  تحويل الصور إلى صيغة WebP بأحجام أقل من 120 كيلوبايت لكل صورة.
- **Status**: Still Open

---

### MED-03: Root SSR HTML LTR-to-RTL Layout Shift
- **Severity**: Medium
- **Area**: UI / Layout
- **Location**: `src/app/layout.tsx` (L46)
- **Evidence**:
  `<html lang="en">` (Default rendered from server without `dir="rtl"`).
- **Impact (Arabic-friendly English)**:
  الصفحة تبدأ بالعرض من اليسار لليمين ثم تقفز إلى اليمين لليسار بعد تحميل الـ JavaScript في المتصفح.
- **Proposed Fix**:
  تحديد `<html lang="ar" dir="rtl">` كافتراضي في `layout.tsx`.
- **Status**: Still Open

---

### MED-04: Duplicate Team Join Transaction Logic
- **Severity**: Medium
- **Area**: Code Architecture
- **Location**: `src/app/api/teams/[id]/route.ts` (L169-247) & `src/app/api/teams/join/route.ts` (L23-128)
- **Evidence**:
  نفس خطوات فحص الشواغر ومشاريع الطالب المفتوحة وتحديث الفريق مكررة في ملفين.
- **Impact (Arabic-friendly English)**:
  تكرار الكود يزيد من احتمالية حدوث أخطاء واختلاف المعالجة بين المسارين مستقبلاً.
- **Proposed Fix**:
  استخراج العملية في دالة مشتركة `joinTeamWorkspace` في `src/lib/services/teamService.ts`.
- **Status**: Still Open

---

### MED-05: Fragmented Safe User Projections
- **Severity**: Medium
- **Area**: Code Duplication / Data Safety
- **Location**: `src/lib/services/publicUser.ts` ومسارات `community`, `collab`, `learning`, `peers`, `instructor`
- **Evidence**:
  تعريف كائنات select مستقلة (`AUTHOR_FIELDS`, `PERSON`, `STUDENT_FIELDS`) بدلاً من استخدام كائن مركزي موحد.
- **Impact (Arabic-friendly English)**:
  خطر تسريب حقول حساسة بالخطأ في أحد المسارات مع تكرار الكود.
- **Proposed Fix**:
  توحيد التوقعات في `PUBLIC_USER_SELECT` و `ACADEMIC_STUDENT_SELECT`.
- **Status**: Still Open

---

### MED-06: Missing Database Indexes on High-Traffic Query Columns
- **Severity**: Medium
- **Area**: Database / Performance
- **Location**: `prisma/schema.prisma` (L49, L181, L273)
- **Evidence**:
  غياب الفهارس عن: `User.points(sort: Desc)`, `User.academicYear`, `Team.slots`, `TeamMessage.[teamId, createdAt]`.
- **Impact (Arabic-friendly English)**:
  تنفيذ مسح كامل للجدول (Full Table Scan) عند ترتيب قائمة المتصدرين أو استرجاع رسائل الدردشة، مما يرفع زمن الاستجابة على Neon Postgres.
- **Proposed Fix**:
  إضافة الفهارس المركبة المناسبة في `schema.prisma`.
- **Status**: Still Open

---

### MED-07: Deprecated Dead Schema Model CommentReply
- **Severity**: Medium
- **Area**: Database / Schema Cleanliness
- **Location**: `prisma/schema.prisma` (L80, L368, L375-387)
- **Evidence**:
  جدول `CommentReply` غير مستخدم إطلاقاً في الكود لأن الردود تعتمد على علاقة `nestedReplies` في `PostComment`.
- **Impact (Arabic-friendly English)**:
  جدول مهجور يزيد من تعقيد المخطط ومساحة التخزين بدون أي استخدام وظيفي.
- **Proposed Fix**:
  توثيق إيقاف استخدامه في المخطط تمهيداً لإزالته بترحيل معتمد.
- **Status**: Still Open

---

### MED-08: 7 Unused Legacy Mock Data Files in Production Codebase
- **Severity**: Medium
- **Area**: Clean Code / Data Policy
- **Location**: `src/lib/data/` (7 files: `community.ts`, `messages.ts`, `mock-user.ts`, `notifications.ts`, `peers.ts`, `projects.ts`, `testimonials.ts`)
- **Evidence**:
  الملفات السبعة تحتوي على بيانات وهمية وأسماء افتراضية ولا يتم استيراد أي منها في الموقع (الملف الوحيد المستورد هو `egyptFaculties.ts`).
- **Impact (Arabic-friendly English)**:
  وجود ملفات mock وهمية تزن أكثر من 50 كيلوبايت يخالف القاعدة الصارمة رقم 6 بعدم وجود بيانات وهمية في كود الإنتاج.
- **Proposed Fix**:
  حذف الملفات السبعة غير المستخدمة والإبقاء فقط على `egyptFaculties.ts`.
- **Status**: Still Open

---

### MED-09: Redundant Re-Export Route Shims
- **Severity**: Medium
- **Area**: API Architecture
- **Location**:
  - `src/app/api/auth/login/register/route.ts`
  - `src/app/api/auth/login/verify/route.ts`
  - `src/app/api/community/posts/route.ts`
  - `src/app/api/community/posts/[id]/route.ts`
- **Evidence**:
  ملفات لا تفعل شيئاً سوى إعادة تصدير مسارات أخرى (`export { POST } from '...'`).
- **Impact (Arabic-friendly English)**:
  ازدواجية في المسارات تزيد من تعقيد التوجيه بدون فائدة حقيقية.
- **Proposed Fix**:
  توجيه طلبات الواجهة للمسارات الأصلية المباشرة وحذف ملفات الـ shim.
- **Status**: Still Open

---

### LOW-01: Full Portfolio Loaded Prior to Password Validation
- **Severity**: Low
- **Area**: Performance / Auth
- **Location**: `src/app/api/auth/login/route.ts` (L35-50)
- **Evidence**:
  استعلام تسجيل الدخول يجلب المشاريع السابقة ومشاريع المنصة وتفاصيل فرق العمل قبل حتى مطابقة كلمة المرور المدخلة مع الـ hash.
- **Impact (Arabic-friendly English)**:
  تحميل بيانات غير ضرورية من قاعدة البيانات حتى في حالات إدخال كلمة مرور خاطئة.
- **Proposed Fix**:
  جلب الحقول الأساسية للتحقق فقط أولاً، وتأجيل باقي البيانات إلى ما بعد التحقق من صحة كلمة المرور.
- **Status**: Still Open

---

### LOW-02: Transitive Dependency Vulnerabilities Reported by npm audit
- **Severity**: Low
- **Area**: Dependencies & Security Tooling
- **Location**: `package.json`
- **Evidence**:
  `npm audit` يبلغ عن 25 ثغرة أمنية في حزم فرعية (منها `next`, `zod`, `postcss`, `nodemailer`).
- **Impact (Arabic-friendly English)**:
  تنبيهات أمنية ناتجة عن حزم تابعة. الترقية الإجبارية عبر `--force` قد تكسر بيئة التشغيل أو التوافق مع Next 14.
- **Proposed Fix**:
  توثيق الحزم في تقرير الأمان ومتابعة التحديثات الرسمية المتوافقة في نوافذ الصيانة المخصصة بدون استخدام `--force`.
- **Status**: Still Open (Report Only per Hard Rule #3)

---

### LOW-03: Unvalidated Team Chat Message Length
- **Severity**: Low
- **Area**: Security / Input Validation
- **Location**: `src/app/api/teams/[id]/route.ts` (L144-150)
- **Evidence**:
  `text: (text || '').trim()` لا يفحص الحد الأقصى للحروف.
- **Impact (Arabic-friendly English)**:
  إمكانية إرسال نصوص ضخمة جداً في شات الفريق واستهلاك قاعدة البيانات.
- **Proposed Fix**:
  تطبيق `validateTextContent(text, { maxLength: 2000 })` أسوة بالمجتمع والرسائل المباشرة.
- **Status**: Still Open

---

### LOW-04: Stale .next/types Artifacts in tsconfig Include
- **Severity**: Low
- **Area**: Tooling / Build
- **Location**: `tsconfig.json` (L25)
- **Evidence**:
  وجود `.next/types/**/*.ts` في `include` قد يسبب أخطاء `tsc` عند التنقل بين الفروع إذا وُجدت ملفات قديمة.
- **Impact (Arabic-friendly English)**:
  فشل محتمل لـ `tsc` المستقل إذا كانت ملفات الـ cache تالفة قبل تشغيل `next build`.
- **Proposed Fix**:
  توثيق مسح كاش `.next` أو تحديث إعدادات التضمين.
- **Status**: Still Open

---

### SEC-07: Eager GoogleGenAI Instantiation Warnings in Production Build
- **Severity**: Low
- **Area**: Clean Logs & Developer Experience
- **Location**: `src/lib/services/aiModeration.ts` (L8-9) & `aiService.ts` (L5-6)
- **Evidence**:
  التهيئة المباشرة في أعلى الملف `new GoogleGenAI(apiKey ? { apiKey } : undefined)` تطبع 10 أسطر تحذيرية أثناء الـ build إذا كان المفتاح غير معرّف محلياً.
- **Impact (Arabic-friendly English)**:
  رسائل تحذيرية تملأ سجلات البناء والتشغيل بالرغم من أن النظام مصمم ليعمل بدون AI تلقائياً.
- **Proposed Fix**:
  جعل إنشاء الـ client داخل دالة مساعدة يتم استدعاؤها فقط عند الحاجة (Lazy instantiation).
- **Status**: Still Open

---

### SEC-08: Missing Cache-Control Headers on Private Authenticated APIs
- **Severity**: Low
- **Area**: Privacy & Caching
- **Location**: `/api/profile`, `/api/messages`, `/api/conversations`, `/api/collab/[id]`, `/api/notifications`, `/api/points`
- **Evidence**:
  المسارات تستخدم `dynamic = 'force-dynamic'` ولكنها لا تضع صراحة ترويسة `Cache-Control: private, no-store`.
- **Impact (Arabic-friendly English)**:
  احتمالية قيام بعض البروكسيات الوسيطة أو المتصفحات بحفظ ردود الـ JSON الحاوية على بيانات شخصية للطلاب.
- **Proposed Fix**:
  إضافة ترويسة `Cache-Control: private, no-store` صريحة لجميع الردود الخاصة.
- **Status**: Still Open
