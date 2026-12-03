# Website Changes Needed (Deferred Items)

## Deferred in `feat/erp-v2`

1. **`/api/erp/v1/projects` (Section 8 — Main Database Project Publishing)**
   - **Status**: Deferred by explicit user decision; not implemented on `feat/erp-v2`.
   - **Purpose**: Create or update `Project` rows (including `academicOfferingId`, `visibility` (`COURSE_ENROLLED` | `PUBLIC`), and `isPublished`) in the main website database (`DATABASE_URL`).
   - **Before implementing**: Confirm required auth mode (`STAFF_JWT`, `HMAC`, or both), role requirement, HTTP methods (`GET` / `POST` / `PATCH`), and required/optional `Project` fields.

2. **`ErpStaff` Account Provisioning (Section 9 — Main Database)**
   - **Status**: Deferred by explicit user decision; no row was created in the main database.
   - **Purpose**: Provision a staff login account (`ErpStaff` with bcrypt cost-12 password hash) for Flutter staff authentication via `POST /api/erp/auth/login`.
