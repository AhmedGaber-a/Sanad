# SANAD — Complete Product Audit & Business Gap Analysis
**Document Status**: Phase 1 Audit & Product Transformation Blueprint  
**Ecosystem**: Sanad Website (`Next.js / TypeScript / Prisma / PostgreSQL`) + Sanad Company ERP (`Flutter / Dart`)  
**Institution Context**: Future Higher Institute for Specialized Technological Studies (`@fa-hists.edu.eg`)

---

## 1. Executive Product Audit Inventory

> Every finding below was verified directly through codebase inspection and test execution across `Sanad _ Web` and `Sanad _ ERP`.

| Area | Current Situation (Observed) | Verified Problem | Proposed Improvement | Priority |
|---|---|---|---|---|
| **Course Linking & Identifiers** | `courses.ts` lists 45 BIS courses without course IDs (`code`). `AcademicCourse.code` exists in Prisma schema as nullable/unpopulated. `POST /api/erp/v2/projects` requires raw `academicOfferingId` (`cuid()`). | ERP staff cannot identify or select a course by its official identifier number when publishing a practical case; `projects_page.dart` literally warns staff that the server provides no offering selector. | Assign deterministic Course Identifier Codes (`BIS111`–`BIS425`) to every course; expose `GET /api/erp/v2/courses`; let `POST /api/erp/v2/projects` resolve `courseCode` directly to its `AcademicOffering`; add searchable Course Code picker in ERP and display `courseCode` across Web & ERP. | **High** |
| **Website Design & Overflow** | Commit `2bf52fe` refreshed colors and removed 3D, but `Badge.tsx` enforces `whitespace-nowrap`, several grid/flex items lack `min-w-0` and `overflow-wrap`, and tables lack mobile fallbacks. | Long Arabic headings (`Noto Kufi Arabic`), badges, and data tables overflow narrow mobile/tablet viewports (`360px`–`768px`) or clip button text. | Establish systematic typography scale, enforce `min-w-0` + responsive wrapping, wrap tables in `TableShell` with mobile-friendly layouts, fix badge/button wrapping, and verify at 360px–1920px in RTL & LTR. | **High** |
| **Website Homepage & Navbar** | Navbar has 4–6 links (`الرئيسية`, `لوحة الطالب`, `العملي`, `تبادل المهارات`, `التعاون الطلابي`, `المجتمع`) and lacks `قائمة التعلم`. Homepage lacks dedicated **Learning List** and **Community** sections. | Visitors and students cannot reach `قائمة التعلم` from the navbar, and the homepage omits two core pillars of the ecosystem. | Update Navbar to the exact 6 destinations (`الصفحة الرئيسية`, `العملي`, `التعاون الطلابي`, `تبادل المهارات`, `المجتمع الطلابي`, `قائمة التعلم`) while preserving profile/notifications/messages/language controls; add Learning List & Community homepage sections and add Learning List to Features. | **High** |
| **Community (Social Platform)** | Backend (`api/community`) already supports nested `PostComment` replies (`parentId`) and reactions, but `src/app/community/page.tsx` renders a single column without replies UI, reply editing/deletion, confirmation modals, pagination UI, contextual menus, or copy/report actions; like-state checks `user.name` instead of `userId`. | Users cannot reply to comments, expand/collapse threads, edit/delete replies, paginate feed history, or report content; two users with the same display name collide on post like detection. | Redesign Community into a calm Facebook-inspired 3-column RTL layout (hubs/shortcuts, rich feed + composer, peer suggestions) with full comment/reply CRUD, inline editing, delete confirmation modal, thread expand/collapse, `userId`-based likes with optimistic guards, pagination, copy link, and reporting. | **High** |
| **Learning List (`قائمة التعلم`)** | `/resources` is an empty static placeholder (`EmptyState` only). `prisma/schema.prisma` contains unmigrated `LearningModule`/`KnowledgeResource` models requiring `pgvector` (no migration exists). ERP has no Learning List module. | Students have no structured learning resource library or personal learning checklist; instructors cannot recommend course resources; ERP employees cannot author, review, or publish resources. | Add `LearningResourceItem` & `StudentLearningListEntry` (migration-ready without `pgvector` dependency + graceful `P2021` handling), student library & personal list (`/learning-list` & `/resources`), instructor recommendations (`/instructor/learning-list`), and ERP CRUD + mandatory Review → Publish workflow. | **High** |
| **Student Experience** | Dashboard, Practical, Peers, Skill Exchange (`/learning`), Messages, Profile, and Evaluations work cleanly with zero GPA/SIS bloat, but lack Learning List integration and course identifier badges. | Students cannot see course identifier codes consistently or access a personal learning list from their workspace; `Practical` search doesn't filter by course code. | Surface `courseCode` everywhere courses appear, add Learning List quick summary to Dashboard, keep all existing non-SIS constraints intact, and polish typography/overflow across all student screens. | **Medium** |
| **Instructor Experience** | `DoctorShell` + 9 instructor routes provide clean course isolation, student roster with `universityId`, submission table, and 0–20 / 0–10 grading. Tables on `submissions` and `courses` overflow narrow screens and there is no Learning List access. | Instructors cannot view course identifier codes clearly, cannot access/recommend Learning List resources, and experience horizontal table overflow on smaller screens. | Add `courseCode` visibility, add `/instructor/learning-list` for discovering and recommending resources to assigned courses (without mutating company-owned items), and make instructor tables cleanly responsive. | **Medium** |
| **Company ERP (`Sanad _ ERP`)** | Recent styling refresh modernized colors, but `ProjectsPage` forces manual raw `Offering ID` input; no Learning List management module exists; some forms/dialogs squeeze side-by-side option tiles on 360px–390px phones; technical jargon appears in operational labels. | Non-technical company employees cannot easily pick courses by identifier/name, cannot manage Learning List resources, and encounter cramped dialogs on small screens. | Add searchable Course Identifier (`رقم معرف المادة`) + Offering picker powered by `GET /api/erp/v2/courses`, add full Learning List Management module with Review/Publish governance, simplify operational copy across Dashboard/Companies/Submissions/Settings, and enforce responsive dialog layouts. | **High** |
| **AI Features Reliability** | `match-team` fallback (`generateFallbackTeamMatch`) fabricates scores (`98`) and hardcoded `"Industrial IoT telemetries"` / `"Cloud Architect"` roles; `project-assistant` returns 503 if unavailable; `match-project` uses keyword overlap fallback. | Fallback team matching invents unrelated technical claims and fabricated percentages when Gemini is unavailable; AI disclaimers are inconsistent. | Eliminate fabricated IoT/role boilerplate in `match-team`, ground deterministic fallback strictly in real skill/domain overlap (returning empty/honest message when no overlap exists), validate AI IDs against DB records, and display clear AI vs. verified-data disclaimers + retry states. | **High** |
| **Business Model & Governance** | Partner Companies (`erpDb`) and Practical Projects (`prisma`) live in separate databases without direct FK linking; no company self-onboarding/approval portal; no dedicated moderation report queue; no monetization tiering implemented. | Company cases (`CompanyCase`) track workflow states (`RECEIVED` → `PUBLISHED`) separately from Website `Project` records; no institutional onboarding workflow or revenue model exists yet. | Keep existing dual-DB contracts intact while documenting exact bridge & onboarding workflows in Section 3–6 below, and proposing phased sustainability models without implementing unapproved payment systems. | **Medium** |

---

## 2. Classification of Capabilities (Implemented vs. Incomplete vs. Proposed)

### A. Already Implemented & Verified in Codebase
1. **Authentication & Security Architecture**:
   - Student email verification (`@fa-hists.edu.eg`), OTP rate-limiting, `tokenVersion` revocation, mandatory instructor password change (`mustChangePassword`).
   - Dual ERP authentication: Cryptographic M2M HMAC-SHA256 (`x-erp-signature`, timestamp, nonce, idempotency key) + Staff Bearer JWT (`ErpStaff`), strict CORS origin allowlist.
2. **Academic Isolation & Dual Evaluation Integrity**:
   - Normalized `AcademicFaculty`, `AcademicCourse`, `AcademicOffering`, `AcademicEnrollment` with official (`OFFICIAL_COLLEGE_VIA_ERP`) vs. `PROVISIONAL` provenance.
   - Strict separation between Instructor Academic Evaluation (`ProjectGrade` 0–20, `SkillExchangeGrade` 0–10) and Company Professional Evaluation (`CompanyProjectEvaluation` + `ProfessionalEvaluation` 0–100%) — never merged into a single score or GPA.
   - Fail-closed Project Visibility Policy (`projectAccess.ts`): Course-linked projects require `isPublished: true` AND active `ENROLLED` membership; unlinked projects require explicit `visibility: 'PUBLIC'` AND `isPublished: true`.
3. **Core Practical & Peer Workflows**:
   - Solo & Team project execution workspaces, team chat, file uploads via Vercel Blob, collaboration rooms (`/collab/[id]`), peer skill exchange (`/learning`) with teaching availability slots and AI-generated endorsement exams.
4. **ERP v2 Operational Modules (Flutter)**:
   - Dashboard, Submissions Review, Students Directory & Detail, Projects/Cases Creation, Partner Companies & Case State Machine (`RECEIVED` → `FILES_REVIEWED` → `DEMO_CHECKED` → `SENT_TO_COMPANY` → `COMPANY_REVIEWED` → `PUBLISHED`), Community Moderation & AI Accuracy Audit, Peer Endorsements, Support Tickets, Security Reviews, Staff Permissions, Audit Logs.

### B. Incomplete Workflows Addressed in This Transformation
1. **Course Identifier (`courseCode`) & ERP Direct Course Linking**: Upgraded from nullable/unpopulated field + raw `academicOfferingId` text input to full deterministic course codes (`BIS111`–`BIS425`), `GET /api/erp/v2/courses`, automatic `courseCode` resolution in `POST /api/erp/v2/projects`, and searchable ERP picker.
2. **Community Social Interaction Lifecycle**: Upgraded from basic single-column post feed to full social platform (3-column layout, inline comment & reply editing, nested reply threads with expand/collapse, `userId`-based likes, pagination, contextual post menu, link copying, post reporting).
3. **Learning List (`قائمة التعلم`)**: Replaced static `/resources` placeholder with full Learning List experience for Students, Instructors, and ERP Staff (including Review → Publish gate).
4. **AI Grounding**: Replaced fabricated team-matching fallback boilerplate with real grounded skill/domain matching and explicit AI suggestion disclaimers.
5. **Typography & Responsive Overflow**: Fixed `Badge` wrapping, container `min-w-0`, responsive tables, and narrow-screen ERP dialogs.

### C. Proposed Business & Backend Enhancements Requiring Explicit Approval / Migrations
1. **Database Migrations Pending Approval**:
   - `LearningResourceItem` & `StudentLearningListEntry` (SQL migration prepared in `prisma/migrations/20261212000000_learning_list_and_community_reports/migration.sql` — safe, additive, zero `pgvector` dependency).
   - `PostReport` table for structured student content reporting & moderation escalation queue (included in the additive migration; API falls back to `ErpAuditLog` + `Notification` safely until migrated).
   - `PostComment.updatedAt` column so "(تم التعديل)" persists across page reloads on comments/replies.
   - `ErpUsedNonce` table migration (currently in `prisma/schema.prisma` without a migration file, causing test logs to note missing table and fall back to memory).
2. **Unified Case-to-Project Bridge (`erpDb.CompanyCase` ↔ `prisma.Project`)**:
   - Currently `CompanyCase` (in `ERP_DATABASE_URL`) and `Project` (in `DATABASE_URL`) are independent models. Adding `linkedProjectId`, `courseCode`, and `academicOfferingId` to `CompanyCase` would allow a `CompanyCase` reaching `PUBLISHED` state to automatically publish a linked `Project` on the Website.
3. **Company Onboarding & Verification Workflow**:
   - Currently Partner Companies are created manually by ERP staff (`POST /api/erp/v2/companies`). Adding a public/invited Company Registration Request + Verification Status (`PENDING_VERIFICATION` → `ACTIVE` → `SUSPENDED`) + scoped Company Representative accounts (isolated so Company A only sees cases/submissions for Company A).
4. **Course Enrollment & Cohort Sync Governance**:
   - Official sync (`POST /api/erp/v1/academic/sync`) supports college data push, while non-college provisional enrollments need an administrative approval console for adding/transferring students between sections (`AcademicOffering`) when official SIS sync is offline.

---

## 3. Business Model Analysis & Stakeholder Value

### Current Business Model
Sanad operates as a **B2B2C University-Industry Experiential Learning Platform** bridging:
- **Academic Institutions / Faculty**: Course curricula, student cohorts, academic oversight, and 0–20 academic grading.
- **Students**: Applied learning linked to their enrolled courses, cross-department peer teamwork, peer-to-peer skill exchange, and curated learning resources.
- **Partner Companies & Company ERP Operations**: Supplying real-world practical cases, reviewing deliverables, and issuing independent 0–100% professional evaluations.

### Stakeholder Value Proposition (Strictly Grounded in Real Capabilities)
| Stakeholder | Real Platform Value Delivered | Missing Loop / Risk Identified |
|---|---|---|
| **Students** | Turn course theory into portfolio-ready projects; collaborate across BIS/CS/Accounting; exchange peer skills; track personal learning resources; receive independent academic + professional feedback. | Without course identifier linking, students missed course-specific cases if offerings weren't manually linked by raw ID; without Learning List persistence, students lacked curated study prep tied to projects. |
| **Instructors** | Dedicated portal scoped strictly to assigned offerings; organized student roster with `universityId`; structured 0–20 project grading & 0–10 skill exchange grading; zero SIS clutter. | Limited visibility into company-published cases until linked to their offering; need curated Learning List recommendations tied to courses. |
| **Partner Companies** | Structured operational workflow in Flutter ERP; clear case pipeline (`RECEIVED` → `PUBLISHED`); security review & independent professional evaluation; quality control before publishing Learning Resources. | Manual raw `Offering ID` input caused friction; partner company self-service portal (scoped per company) does not yet exist — currently operated by central ERP staff. |
| **Academic Institution** | Preserves sovereign grading authority; never blends company scores with university GPA; enforces enrolled-only access for course-linked challenges. | Needs scheduled or one-click college SIS sync monitoring and bulk cohort enrollment tools for non-Year-4-Term-1 cohorts. |

---

## 4. Proposed Monetization & Sustainability Models (Proposal Only — Not Implemented)

> **Governance Note**: Per business scope rules, no payment gateway, billing engine, or subscription enforcement has been implemented. The models below are structured proposals for stakeholder review.

1. **Institutional / University Campus License (Annual SaaS)**
   - **Who Pays**: University / Higher Institute (per academic year or per active student/department tier).
   - **Value Received**: Branded academic portal, course-linked practical project engine, instructor evaluation workspace, official SIS sync pipeline, and institutional analytics.
   - **Operational Requirements**: SLA uptime, dedicated academic onboarding, annual roster import/sync support, faculty training.
   - **Risks**: Long academic procurement cycles; reliance on SIS integration readiness.

2. **Company Partner Participation Packages (Annual / Per-Cohort)**
   - **Who Pays**: Partner Companies sponsoring practical cases and evaluating student solutions.
   - **Value Received**: Branded practical case challenges distributed to targeted university disciplines, access to Sanad Company ERP, structured submission review, and independent professional evaluation tools.
   - **Operational Requirements**: Company verification/KYC, case quality editorial review, clear IP & student data privacy agreements (no unauthorized PII exposure).
   - **Risks**: Low company case quality if editorial review is skipped; mismatch between company case complexity and student academic level.

3. **Sponsored Practical Case Challenges (Pay-Per-Case)**
   - **Who Pays**: Companies or industry associations sponsoring a targeted interdisciplinary hackathon/capstone case.
   - **Value Received**: Curated multi-department team execution (`TEAM` projects), milestone tracking, and final company evaluation panel.
   - **Operational Requirements**: Dedicated case scoping template, academic calendar alignment with course instructors, moderation & security review.
   - **Risks**: Timing mismatches with semester exam schedules.

4. **Premium Company Operational & Analytics Tier**
   - **Who Pays**: High-volume partner companies using the ERP across multiple departments/universities.
   - **Value Received**: Multi-reviewer workflows, CSV/PDF operational reporting exports, Learning List co-branded technical guides (subject to editorial review), and dedicated account support.
   - **Operational Requirements**: Per-company multi-tenant data isolation in `erpDb`, role-based approval matrices, export audit logging.
   - **Risks**: Premature enterprise complexity before core adoption stabilizes.

---

## 5. Summary of Required Approvals Before Production Database Rollout

1. **Approve & Run Additive Prisma Migration**:
   - File: `Sanad _ Web/prisma/migrations/20261212000000_learning_list_and_community_reports/migration.sql`
   - Adds `LearningResourceItem`, `StudentLearningListEntry`, and `PostReport` without altering or dropping any existing data (while `PostComment.updatedAt` remains a separate proposed enhancement unless explicitly approved).
2. **Approve & Backfill Course Codes (`BIS111`–`BIS425`)**:
   - Non-destructive backfill of `AcademicCourse.code` where `code IS NULL` via `prisma/seed.ts` (never overwrites official college codes).
3. **Optional Future Approval (`erpDb`)**:
   - Decide whether `CompanyCase` should store `courseCode` / `academicOfferingId` / `linkedProjectId` to unify Company Case workflow directly with Website `Project` creation.
