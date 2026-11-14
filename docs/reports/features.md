# Elite Synergy — Recommended Feature Roadmap (Proposals Only)

**Branch**: `audit/security-and-quality`  
**Base Commit**: `634740a` (`origin/site-polish`)  
**Status**: Feature Proposals for Evaluation (No implementation in Phase 1)

> [!NOTE]
> In accordance with Phase 1 instructions, the following feature concepts are cataloged for review and future planning. None of these features have been implemented or altered in production code.

---

## Proposal 1: Academic Resources Hub (ملخصات وامتحانات سابقة)

### 1. The Problem It Solves
The platform currently has a placeholder route at `/resources` with an empty state component ("No resources published yet"). University students in Egyptian faculties frequently share past midterm and final exams, lecture summaries, and study guides via unorganized WhatsApp or Telegram groups where files expire, links break, and searchability is poor. A structured Academic Resources Hub allows students to publish, search, and download verified study materials filtered by College, Academic Year (فرقة), and Course Subject.

### 2. Estimated Effort
**Medium** (3-4 days)
- UI page with year and faculty filters, search input, and responsive cards.
- Upload modal using the existing private Vercel Blob upload pipeline (max 40 MB, PDFs/DOCX/PPTX only).
- Backend REST endpoints (`GET /api/resources`, `POST /api/resources`, `DELETE /api/resources/[id]`).
- Download counter and report/flagging system.

### 3. Files It Would Touch
- `src/app/resources/page.tsx` (Interactive resource browser and upload modal)
- `src/app/api/resources/route.ts` (List resources with filtering and handle new uploads)
- `src/app/api/resources/[id]/route.ts` (Author deletion and download tracking)
- `prisma/schema.prisma` (New `AcademicResource` model)
- `src/lib/i18n/ar.ts` & `src/lib/i18n/en.ts` (Bilingual category labels and tooltips)

### 4. Risks & Considerations
- **Storage Consumption**: Uploads must be capped at 40 MB and restricted to academic document MIME types.
- **Moderation**: Malicious or copyrighted uploads must be reportable to the ERP review queue.
- **Database Schema**: Requires a Prisma schema migration, which must only be deployed on feature branches after explicit owner approval (Hard Rule #3).

---

## Proposal 2: Instant Student Grade Notification (إشعارات رصد درجات المشروع والمهارات)

### 1. The Problem It Solves
When a professor or doctor enters a coursework grade (out of 20 for practical projects in `/api/instructor/project-grades` or out of 10 for skill exchanges in `/api/instructor/skill-grades`), the student receives no direct notification. Students must periodically refresh their profile page to check if grades have been posted. An automated in-app notification immediately informs the student of their awarded grade and doctor feedback.

### 2. Estimated Effort
**Small** (1-2 hours)
- Zero database schema changes required. Reuses the existing `Notification` model.
- Non-blocking notification creation inserted immediately after the grade upsert transaction.

### 3. Files It Would Touch
- `src/app/api/instructor/project-grades/route.ts`
- `src/app/api/instructor/skill-grades/route.ts`

### 4. Risks & Considerations
- **Zero Risk**: Fits naturally within existing doctor grading workflows without altering database schema or UI components.

---

## Proposal 3: Doctor Switcher in Global Navbar (زر الانتقال للوحة الدكتور)

### 1. The Problem It Solves
Doctors (`userRole === 'INSTRUCTOR'`) have a dedicated shell at `/instructor/grading`. However, when a doctor navigates to the community feed, project listings, or home page, the global navigation bar does not provide a link back to `/instructor/grading`. The doctor is effectively trapped in student-facing views and must manually type `/instructor/grading` in the browser address bar.

### 2. Estimated Effort
**Small** (2-3 hours)
- Add a conditional navigation pill and user dropdown item in `Navbar.tsx` visible only when `user?.userRole === 'INSTRUCTOR'`.

### 3. Files It Would Touch
- `src/components/layout/Navbar.tsx`
- `src/lib/i18n/ar.ts` & `src/lib/i18n/en.ts`

### 4. Risks & Considerations
- **Zero Risk**: Purely additive UI enhancement respecting Hard Rule #5 (No ADMIN role) and Hard Rule #7 (Doctor path is `/instructor/grading`, no `/doctor` route).

---

## Proposal 4: Team Deliverable File Upload via Private Vercel Blob (رفع تسليمات الفرق)

### 1. The Problem It Solves
Currently, `TeamFile` and `TeamSubmission` records rely primarily on external URL links (e.g. GitHub repositories or Google Drive shares). Many student teams need to upload project documentation, software design PDFs, or architecture presentations directly. Integrating the existing private Vercel Blob direct-upload pipeline into team workspaces provides a seamless submission experience.

### 2. Estimated Effort
**Medium** (2 days)
- Re-uses `uploadCommunityFile` helper and `@vercel/blob/client`.
- Integrates file picker into team workspace tabs in `practical/[projectId]`.

### 3. Files It Would Touch
- `src/app/api/teams/[id]/route.ts` (Handle file upload action)
- `src/app/practical/[projectId]/page.tsx` (Add file picker to team workspace)
- `src/components/community/CommunityUploadBox.tsx` (Share reusable upload components)

### 4. Risks & Considerations
- **Access Control**: Must verify that only active members of the specific team can upload files to that team's workspace (already enforced in `teams/[id]/route.ts`).
- **Quota**: File size capped at 40 MB.

---

## Proposal 5: Team Leadership Reassignment (نقل قيادة الفريق الأكاديمي)

### 1. The Problem It Solves
In multi-week practical team projects, if a team leader falls ill, transfers department, or agrees with teammates to rotate leadership, there is currently no mechanism to transfer the "Team Lead" role. The only workaround is disbanding and recreating the team, which destroys chat history and team files.

### 2. Estimated Effort
**Small** (3-4 hours)
- Backend action `transfer_lead` in `src/app/api/teams/[id]/route.ts`.
- Simple confirmation modal in team workspace settings.

### 3. Files It Would Touch
- `src/app/api/teams/[id]/route.ts`
- `src/app/practical/[projectId]/page.tsx`
- `src/lib/i18n/ar.ts` & `src/lib/i18n/en.ts`

### 4. Risks & Considerations
- **Authorization**: Only the current team leader may initiate leadership transfer. Target must be a verified, existing member of the same team.

---

## Proposal 6: Offline PWA Background Cache for Unread Badges (كاش الأوفلاين للتنبيهات)

### 1. The Problem It Solves
Students navigating campus areas with weak cellular reception lose connectivity and cannot view cached notifications or direct message unread badges. Enhancing Service Worker caching for `/api/unread` with a stale-while-revalidate strategy allows badges and recent notification counts to persist offline.

### 2. Estimated Effort
**Medium** (1-2 days)
- Configuration of runtime caching rules in `next.config.mjs` via `@ducanh2912/next-pwa`.

### 3. Files It Would Touch
- `next.config.mjs`
- `src/lib/context/AuthContext.tsx`

### 4. Risks & Considerations
- **Build Generation Warning (Hard Rule #2)**: Any build regenerates `public/sw.js`. Build outputs must be discarded via `git checkout -- public/sw.js` during standard development to ensure audited service worker assets are preserved.
