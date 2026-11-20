# Elite Synergy — Company ERP Integration Specification (v1 Hardened)

> **Scope Boundary**: Elite Synergy is a practical project, collaboration, and evaluation platform. Official college registration, academic promotion, GPA, and course prerequisite rules are strictly outside the platform's scope and remain sovereign to the university administration.

---

## 1. Authentication & Transport Security

All `/api/erp/*` endpoints **reject** static API keys (`x-erp-key` is permanently disabled across every route). Callers must authenticate using one of two hardened modes:

### Mode A: Server-to-Server Signed HMAC-SHA256 (Recommended for Automated ERP Sync)
- **NEVER embed `ERP_HMAC_SECRET` or `ERP_API_KEY` inside Flutter / mobile / desktop / browser clients.**
- A server-side Company ERP Gateway must sign requests before forwarding them to Elite Synergy.
- Required headers:
  - `x-erp-timestamp`: Unix epoch seconds (must be within ±300 seconds of server clock).
  - `x-erp-nonce`: Unique cryptographically random UUID/hex string (16–128 chars). Nonces are recorded atomically in PostgreSQL (`ErpUsedNonce`) **after** cryptographic signature verification succeeds, guaranteeing multi-instance replay protection and preventing pre-auth memory/DB flooding.
  - `x-erp-signature`: Lowercase hex `HMAC-SHA256(secret, canonicalString)`.
  - `x-erp-idempotency-key` *(optional on reads, required on v1 sync/evaluation writes)*: Included in the signed canonical string when present.
- Canonical string format (6 lines joined by `\n`):
  ```text
  <HTTP_METHOD_UPPERCASE>
  <REQUEST_PATHNAME>
  <x-erp-timestamp>
  <x-erp-nonce>
  <x-erp-idempotency-key_OR_EMPTY>
  <SHA256_HEX_OF_RAW_REQUEST_BODY>
  ```
- Key rotation: Configure `ERP_HMAC_SECRET` as primary and `ERP_HMAC_SECRET_SECONDARY` during zero-downtime key rotation windows.

### Mode B: ERP Staff JWT (`Authorization: Bearer <token>`)
- Issued by `POST /api/erp/auth/login` (rate-limited per IP and per email, with account lockout).
- Signed with `ERP_JWT_SECRET` (`typ: "erp"`).
- Role-based authorization is enforced per endpoint (`ADMIN`, `REVIEWER`, `MODERATOR`, `STAFF`).

---

## 2. Hardened v1 Endpoints

### 2.1 `POST /api/erp/v1/academic/sync`
Idempotent transactional synchronization of official faculties, courses, offerings, instructors, and student enrollments from the Company ERP.

- **Auth**: Signed HMAC-SHA256 (`ERP_HMAC_SECRET`) or `ADMIN` Staff JWT.
- **Required Header**: `x-erp-idempotency-key` (or `idempotencyKey` in JSON body).
- **Validation Rules**:
  - `faculties`, `courses`, `offerings`, `instructors`, `enrollments` must be arrays when provided.
  - All instructor and student emails must belong to `@fa-hists.edu.eg`.
  - `academicYear` must be an integer `1..5`; `term` must be `1` or `2`.
  - Enrollments are rejected if the target email belongs to a non-`STUDENT` account (e.g. `INSTRUCTOR`).
  - Course prerequisites are **not** synced or enforced (out of scope).
- **Request Body Example**:
  ```json
  {
    "syncType": "FULL",
    "faculties": [
      { "code": "BIS", "nameAr": "نظم معلومات الأعمال", "nameEn": "Business Information Systems" }
    ],
    "instructors": [
      { "email": "romany.shafik@fa-hists.edu.eg", "name": "د. روماني شفيق", "fullName": "Dr. Romany Shafik", "facultyCode": "BIS" }
    ],
    "courses": [
      { "nameAr": "أنظمة معلومات المؤسسات", "nameEn": "Enterprise Information Systems", "department": "BIS", "facultyCode": "BIS", "credits": 3 }
    ],
    "offerings": [
      { "courseNameAr": "أنظمة معلومات المؤسسات", "department": "BIS", "academicYear": 4, "term": 1, "groupName": "عام", "instructorEmail": "romany.shafik@fa-hists.edu.eg", "yearCalendar": "2026-2027" }
    ],
    "enrollments": [
      { "studentEmail": "2023001@fa-hists.edu.eg", "courseNameAr": "أنظمة معلومات المؤسسات", "department": "BIS", "academicYear": 4, "term": 1, "groupName": "عام", "status": "ENROLLED" }
    ]
  }
  ```
- **Responses**:
  - `200 OK`: `{ success: true, idempotentReplay: false, idempotencyKey, syncType, summary, syncedAt }`
  - `200 OK` (replay): `{ success: true, idempotentReplay: true, idempotencyKey, ... }`
  - `400 Bad Request`: Validation error (no raw database error strings are ever exposed).
  - `401 Unauthorized` / `403 Forbidden`.

---

### 2.2 `GET /api/erp/v1/academic/status`
Returns aggregate counts of faculties, courses, offerings, enrollments, and recent `ErpSyncAudit` records.

- **Auth**: Signed HMAC-SHA256 or Staff JWT.

---

### 2.3 `POST /api/erp/v1/evaluations`
Submits or updates a **Company Professional Evaluation** (`CompanyProjectEvaluation`), completely separate from the instructor's academic `ProjectGrade`.

- **Auth**: Signed HMAC-SHA256 (`ERP_HMAC_SECRET`) or `ADMIN` / `REVIEWER` Staff JWT.
- **Required Header**: `x-erp-idempotency-key` (or `idempotencyKey` in body).
- **Request Body**:
  ```json
  {
    "projectId": "clx...",
    "studentId": "clx...",
    "status": "APPROVED",
    "solutionQuality": "EXCELLENT",
    "implementationQuality": "GOOD",
    "professionalStandards": "EXCELLENT",
    "marketRelevance": "GOOD",
    "feedback": "Clean architecture and thorough testing.",
    "isPublished": false
  }
  ```
- **Safety & Atomicity Guarantees**:
  - `status` must be one of `PENDING | APPROVED | NEEDS_REVISION | REJECTED` (otherwise `400`).
  - `isPublished` defaults to `false` (draft-by-default; students never see unpublished drafts).
  - Overwriting an already-published evaluation returns `409 Conflict` unless explicitly reconciled.
  - Idempotency check, evaluation upsert, and `ErpSyncAudit` write execute inside a single PostgreSQL transaction; concurrent duplicate keys return an idempotent replay (`200`) rather than duplicating or corrupting state.

---

## 3. Legacy Operational ERP Routes (Hardened)

All operational endpoints also enforce `['HMAC', 'STAFF_JWT']` and explicit role checks:
- `GET /api/erp/students/:id` — Any authenticated ERP mode (`HMAC` or `STAFF_JWT`).
- `PATCH /api/erp/students/:id` — `ADMIN` role only (bumps `tokenVersion` on role change).
- `POST /api/erp/points` — `ADMIN` role only.
- `POST /api/erp/submissions/:type/:id/review` — `ADMIN` or `REVIEWER` role only.
- `POST /api/erp/community/:id` — `ADMIN` or `MODERATOR` role only.
- `GET /api/erp/peers?status=PASSED|FAILED|EXAM_PENDING` — Validates `status` (`400` on invalid enum).
- `PUT /api/profile/year` — `ADMIN` role (or in-scope Instructor for their own students).

---

## 4. Architecture Rule for Flutter Company ERP Clients

Flutter ERP applications **must authenticate staff via the Company ERP backend** (or `POST /api/erp/auth/login` for short-lived Staff JWTs) and proxy automated sync requests through a trusted Company ERP backend service that holds `ERP_HMAC_SECRET`. Client bundles must never contain shared HMAC secrets.
