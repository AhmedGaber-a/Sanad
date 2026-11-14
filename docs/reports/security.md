# Elite Synergy — Dedicated Security & Threat Model Review

**Branch**: `audit/security-and-quality`  
**Base Commit**: `634740a` (`origin/site-polish`)  
**Scope**: Full Stack Platform Security (Auth, Authorization/IDOR, Role Separation, ERP, Injection/XSS, Upload Abuse, Secrets, Headers/CORS, Dependencies)

---

## 1. Authentication Architecture

### 1.1 JWT Signing, Verification & Expiration
- **Mechanism**: Handled in `src/lib/services/authService.ts` via `jsonwebtoken`.
- **Secret Management**:
  - `getJwtSecret()` strictly requires `process.env.JWT_SECRET`.
  - Zero hardcoded fallback strings. If the variable is unset, the server throws an error immediately rather than falling back to an insecure default.
- **Expiration**: Standard token lifetime is 30 days (`JWT_EXPIRES_IN = '30d'`).
- **Identified Defect (CRIT-02)**:
  - In `src/app/api/auth/login/route.ts` (L98-103), `signToken` sets `role: user.role` (which represents the display job title, e.g. "Student" or "Cloud Architect") rather than `user.userRole` (`STUDENT` | `INSTRUCTOR`).
  - While server-side endpoints currently use `getAuthUser` (which queries the database for the verified user record), any middleware, edge worker, or downstream service decoding token claims without a database roundtrip will read an invalid system role.

### 1.2 Session Storage & Cookie Flags
- **Transport**: Sessions support both `Authorization: Bearer <token>` and HTTP-only browser cookie `token`.
- **Cookie Security Flags**:
  ```ts
  response.cookies.set('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  });
  ```
  - `httpOnly: true`: Prevents client-side scripts from reading the session token via `document.cookie`.
  - `secure: true` in production: Enforces HTTPS transmission.
  - `sameSite: 'lax'`: Mitigates Cross-Site Request Forgery (CSRF) on cross-origin requests while permitting top-level navigation.
  - `logout`: Correctly expires the cookie with `maxAge: 0` and `expires: new Date(0)`.

### 1.3 Session Revocation (tokenVersion)
- **Implementation**:
  - Every `User` record possesses a `tokenVersion Int @default(0)` field in `prisma/schema.prisma`.
  - On password reset (`src/app/api/auth/reset/route.ts` L65), the system atomically executes `tokenVersion: { increment: 1 }`.
  - In `getAuthUser(req)`, the token's embedded claim `payload.tv` is strictly compared to `user.tokenVersion`:
    ```ts
    if ((payload.tv ?? 0) !== user.tokenVersion) {
      return null;
    }
    ```
  - This immediately revokes all active sessions across all devices when a password reset occurs.

### 1.4 Rate Limiting & Brute-Force Lockout
- **Login Defense**:
  - Per-IP failure tracking via `prisma.loginAttempt`.
  - Per-account lock: 3 consecutive failed login attempts locks the user account for 15 minutes (`lockedUntil = now + 15m`).
  - VPN/Proxy screening via `isBlockedIp` (`src/lib/services/ipRisk.ts`).
- **Password Reset Defense**:
  - Per-IP rate limiting: maximum 10 reset code requests per hour (`ipOverLimit('forgot-ip', clientIp, 10)`).
  - Reset submission rate limiting: maximum 30 attempts per hour (`ipOverLimit('reset-ip', clientIp, 30)`).
  - Code guessing defense: maximum 3 wrong attempts per 6-digit code (`RESET_MAX_WRONG = 3`). On the 3rd wrong attempt, the code is permanently invalidated.
- **Identified Flaws (CRIT-03 & SEC-02)**:
  - `resend-otp/route.ts`: Only checks a 60-second cooldown per target email. Lacks IP rate limiting, enabling distributed email flooding (DoS).
  - `register/route.ts`: Completely lacks IP rate limiting, allowing automated scripts to spam account creation.

---

## 2. Authorization & IDOR Audit

Every API route under `src/app/api/**` was reviewed for object-level access control.

| Object / Domain | API Route | Ownership / Access Verification Mechanism | Verdict |
| :--- | :--- | :--- | :---: |
| **Community Posts** | `PATCH /api/community/[id]` | `if (post.authorId !== authUser.id) return 403` | **Secure** |
| **Community Posts** | `DELETE /api/community/[id]` | `if (post.authorId !== authUser.id) return 403` | **Secure** |
| **Comments** | `DELETE /api/community/comments/[id]` | `if (comment.authorId !== authUser.id) return 403` | **Secure** |
| **Direct Messages** | `GET /api/messages` | `prisma.conversationParticipant.findUnique({ conversationId, userId })` | **Secure** |
| **Direct Messages** | `POST /api/messages` | Validates participant membership + `areConnected(authUser.id, other.userId)` | **Secure** |
| **Conversations** | `GET /api/conversations` | `participants: { some: { userId: authUser.id } }` | **Secure** |
| **Team Chat & Files**| `POST /api/teams/[id]` | Verifies `team.members.some(m => m.userId === authUser.id)` before chat/file actions | **Secure** |
| **Team Submissions**| `POST /api/teams/[id]/submissions`| Verifies caller is in `team.members` | **Secure** |
| **Solo Submissions**| `POST /api/projects/[id]/submissions` | Links submission to `userId: authUser.id` | **Secure** |
| **Collab Rooms** | `GET, POST /api/collab/[id]` | `const allowed = room.userAId === meId \|\| room.userBId === meId; if (!allowed) 404` | **Secure** |
| **Collab Room Items**| `DELETE /api/collab/[id]` | `item.authorId === me.id` | **Secure** |
| **Peer Requests** | `POST /api/peers/requests/[id]` | `if (row.receiverId !== me.id) return 404` | **Secure** |
| **Skill Exams** | `POST /api/peers/endorse/[id]/answer`| `if (endorsement.learnerId !== learner.id) return 404` | **Secure** |
| **Skill Swaps** | `POST /api/learning/swaps/[id]`| `if (swap.toId !== me.id) return 403` | **Secure** |
| **Learning Sessions**| `POST /api/learning/member/[id]`| `if (member.group.teacherId !== me.id) return 403` | **Secure** |
| **Profile Updates** | `PUT /api/profile` | Explicit field whitelist (`updatedUser = prisma.user.update({ where: { id: authUser.id } })`) | **Secure** |
| **Notifications** | `PATCH, DELETE /api/notifications` | Enforces `where: { id, userId: authUser.id }` | **Secure** |
| **Private Media** | `GET /api/community/file` | Verifies user session + restricts target host to `.blob.vercel-storage.com` | **Secure** |

**Summary**: Object-level authorization across the database layer is sound. Callers cannot mutate or delete objects owned by other students.

---

## 3. Role Separation (STUDENT vs INSTRUCTOR)

### 3.1 Strict Separation Rules
- **Hard Rule #5**: No `ADMIN` role on the university platform. System roles are `STUDENT` and `INSTRUCTOR` only.
- **Email Rule**: University email domain `fa-hists.edu.eg`. Digits in local-part indicate `STUDENT` (e.g. `20240101@fa-hists.edu.eg`); alphabetic characters indicate `INSTRUCTOR` (e.g. `ahmed.gaber@fa-hists.edu.eg`).
- **Doctor Route**: Official doctor coursework grading lives exclusively at `/instructor/grading`. No `/doctor` route.

### 3.2 Doctor Route Guarding
- **Guard Function**: `requireInstructor(req)` in `src/lib/services/instructorAuth.ts`.
  ```ts
  export async function requireInstructor(req: NextRequest) {
    const viewer = await getAuthUser(req);
    if (!viewer) return { error: NextResponse.json({ error: 'سجّل دخولك أولاً' }, { status: 401 }) };
    if (viewer.userRole !== 'INSTRUCTOR') return { error: NextResponse.json({ error: 'هذه الصفحة للدكاترة فقط' }, { status: 403 }) };
    return { viewer };
  }
  ```
- **Protected Endpoints**:
  - `GET /api/instructor/projects` (requireInstructor)
  - `POST /api/instructor/project-grades` (requireInstructor)
  - `GET /api/instructor/skill-exchanges` (requireInstructor)
  - `POST /api/instructor/skill-grades` (requireInstructor)
  - `GET /api/instructor/students` (viewer.userRole === 'INSTRUCTOR')
  - `POST /api/projects` (authUser.userRole === 'INSTRUCTOR' enforced)

### 3.3 Student Route Infiltration (SEC-03)
- **Identified Defect**:
  - While doctors are strictly required for `/api/instructor/**` routes, student routes (`POST /api/teams`, `POST /api/teams/join`, `POST /api/projects/[id]/submissions`) fail to check `authUser.userRole === 'STUDENT'`.
  - A doctor account can create student teams, join student teams as a team member, or submit solutions to their own assignments.
- **Remediation**:
  Add `if (authUser.userRole !== 'STUDENT') return NextResponse.json({ error: 'هذا الإجراء مخصص للطلاب فقط' }, { status: 403 })` to all student team and project submission endpoints.

### 3.4 Navigation & Layout Leakage (HIGH-03)
- `AppLayout.tsx` unconditionally renders `<Navbar />` and `<Footer />` across all routes, including `/instructor/*`.
- Doctors viewing `/instructor/grading` experience layout collisions (student navbar on top of doctor shell).
- When a doctor navigates to student pages (home, community), there is no return link to `/instructor/grading`.

---

## 4. ERP System Isolation

### 4.1 System Boundaries
- **Table**: `ErpStaff` (separate from `User`).
- **Staff Authentication**: `/api/erp/auth/login` verifies against `ErpStaff`, returning a JWT signed with `ERP_JWT_SECRET` carrying claims `{ staffId, role, typ: 'erp' }`.
- **Server Key**: `x-erp-key` header verified using constant-time string comparison (`crypto.timingSafeEqual`) against `process.env.ERP_API_KEY`.

### 4.2 Cross-System Token Containment
- **College User Token -> ERP API**:
  `verifyErpRequest(req)` checks `payload.typ === 'erp'` and requires `staffId`. A college student or doctor JWT will fail this check and be rejected with HTTP 401.
- **ERP Token -> College API**:
  `getAuthUser(req)` verifies tokens with `process.env.JWT_SECRET` and queries `prisma.user.findUnique({ where: { id: payload.userId } })`. Because an ERP token lacks `userId` (it contains `staffId`) and uses a distinct secret, it is rejected with HTTP 401.
- **Isolation Status**: **Complete & Robust**.

---

## 5. Injection & Cross-Site Scripting (XSS)

### 5.1 Raw SQL & ORM Security
- **Prisma ORM**: All database interactions use Prisma's parameterized query builder.
- **Audit Result**: Zero occurrences of `$queryRaw`, `$queryRawUnsafe`, `$executeRaw`, or raw SQL string concatenations. SQL injection is mitigated at the ORM layer.

### 5.2 dangerouslySetInnerHTML
- **Audit Result**: Zero occurrences of `dangerouslySetInnerHTML` in `src/`. React JSX escapes dynamic text expressions by default.

### 5.3 Stored XSS via Malicious URI Schemes (SEC-01 & SEC-06)
- **Vulnerabilities Identified**:
  1. **Coursework Submissions (`SEC-01`)**:
     `POST /api/projects/[id]/submissions` accepts `fileUrl` and stores it directly into `SoloSubmission.url`.
     In `src/app/instructor/grading/page.tsx` (L348):
     ```tsx
     <a href={row.work.url} target="_blank" rel="noreferrer" className="text-indigo-600 underline">
       عرض التسليم
     </a>
     ```
     If a student submits `javascript:fetch('/api/instructor/...').then(...)`, clicking "عرض التسليم" executes code in the doctor's authenticated browser session.
  2. **Student Profile CV (`SEC-01`)**:
     `PUT /api/profile` accepts `resumeUrl` without URL scheme validation. Rendered as `<a href={profile.resumeUrl}>` in `src/app/profile/page.tsx` (L783).
  3. **Collab Room Links (`SEC-01`)**:
     `POST /api/collab/[id]` accepts arbitrary URLs for non-file items, rendered as `<a href={item.url}>` in `src/app/collab/[id]/page.tsx` (L224).
  4. **Community Attachments Passthrough (`SEC-06`)**:
     `communityFileSrc` in `src/lib/utils/communityUpload.ts` returns raw URLs verbatim if they do not match the `.blob.vercel-storage.com` pattern. When passed to `<a href={communityFileSrc(post.fileUrl)}>`, non-blob `javascript:` links are executed.
- **Remediation**:
  1. Validate all submitted URLs with `isValidHttpUrl(url)` (`url.startsWith('https://') || url.startsWith('http://')`).
  2. Sanitize `communityFileSrc` to reject any URL not matching `https://` or internal safe assets.

---

## 6. Upload Security & File Handling

### 6.1 Private Store Architecture
- All community uploads are stored in a private Vercel Blob store.
- Direct public URLs are never published. All file requests route through `/api/community/file?url=...`.

### 6.2 Token-Based Direct Uploads
- `src/app/api/community/upload/route.ts` uses `@vercel/blob/client`'s `handleUpload`.
- **Allowed Content Types**:
  - `image`: `image/jpeg`, `image/png`, `image/webp`, `image/gif`. (SVG is strictly forbidden, preventing SVG-embedded JavaScript attacks).
  - `video`: `video/mp4`, `video/webm`, `video/quicktime`.
  - `file`: `application/pdf`, `application/vnd.openxmlformats-officedocument...`, `application/zip`.
- **Max File Size**: 40 MB client and server enforcement.
- **Identified Flaw (SEC-05)**: `onBeforeGenerateToken` does not validate that `pathname` begins with `community/`.

### 6.3 File Proxy Proxying (`/api/community/file`)
- **Authentication**: Requires active user session (`getAuthUser`).
- **Open Proxy Prevention**: Target hostname must end with `.blob.vercel-storage.com` and pathname must begin with `/community/`.
- **Streaming Response Headers**:
  - `Cache-Control: private, max-age=3600`
  - `X-Content-Type-Options: nosniff`

---

## 7. Secrets & Environment Configuration

- **Client Bundle Secrets**: Zero `NEXT_PUBLIC_` environment variables exist in the codebase.
- **Secret Fallbacks**: Zero fallback strings for `JWT_SECRET`, `ERP_JWT_SECRET`, or `DATABASE_URL`.
- **Console Output**: No secrets or connection strings logged.
- **DX Cleanliness (SEC-07)**: Eager `new GoogleGenAI(...)` calls in `aiModeration.ts` and `aiService.ts` log warnings during build when `GEMINI_API_KEY` is omitted. Refactor to lazy initialization.

---

## 8. HTTP Headers & CORS

### 8.1 Security Headers in `next.config.mjs`
- `X-Content-Type-Options: nosniff`: Prevents MIME-type sniffing.
- `X-Frame-Options: DENY`: Prevents UI redressing / clickjacking.
- `Referrer-Policy: strict-origin-when-cross-origin`: Restricts referrer data.
- `Strict-Transport-Security: max-age=31536000; includeSubDomains`: Enforces HTTPS.
- `Content-Security-Policy`:
  - `frame-ancestors 'none'`: Mitigates embedding.
  - `object-src 'none'`: Disables Flash and Java plugins.
  - `frame-src 'self' https://meet.jit.si`: Whitelists Jitsi video calls.
- `Permissions-Policy: camera=(self), microphone=(self), geolocation=()`: Restricts hardware device access.

### 8.2 CORS Configuration
- No open wildcard `Access-Control-Allow-Origin: *` headers are configured. Modern browsers enforce strict same-origin semantics for all college API routes.

### 8.3 Response Caching (SEC-08)
- Authenticated endpoints (`/api/profile`, `/api/messages`, `/api/conversations`, `/api/notifications`, `/api/points`) must explicitly set `Cache-Control: private, no-store` to prevent caching of sensitive student data by shared proxies.

---

## 9. Dependency Vulnerability Analysis (`npm audit`)

### 9.1 Summary Audit Output
- **Total Reported**: 25 vulnerabilities (4 low, 11 moderate, 9 high, 1 critical).
- **Hard Rule #3**: Never run `npm audit fix --force`.

### 9.2 Affected Packages Breakdown
1. **`next` (v14.2.35)**:
   - Severity: Critical / High
   - Advisories: Cache confusion, Server Actions DoS, Image Optimization memory growth.
   - Status: Upgraded to latest available Next.js 14 patch (`14.2.35`). Resolving remaining warnings requires Next.js 15+, which introduces breaking changes to App Router dynamic APIs (`params`, `searchParams`, `cookies()`). Must be scheduled as a planned platform migration.
2. **`zod` (<4.6.6)**:
   - Severity: High
   - Transitive dependency pulled via `@vercel/blob` -> `@vercel/oidc` -> `@vercel/cli-config`.
   - Cannot be updated independently without breaking `@vercel/blob`.
3. **`postcss` (<=8.5.22)**:
   - Severity: High
   - Transitive dependency pulled via `next`.
4. **`nodemailer` (3.0.0 - 10.1.3)**:
   - Severity: Moderate
   - Address parser comment ending edge cases.
5. **`workbox-build` / `@rollup/plugin-terser` / `serialize-javascript` / `deepmerge`**:
   - Severity: High / Moderate
   - Transitive dependencies pulled via `@ducanh2912/next-pwa`.
   - Build-time only dependencies; not executed in runtime request handling.
