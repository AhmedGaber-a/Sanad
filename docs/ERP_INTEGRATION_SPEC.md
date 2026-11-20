# Elite Synergy — Company ERP Academic Integration Specification
**Version:** 1.0.0  
**Status:** Authorized Specification & Production-Ready Integration  
**Protocol:** REST / JSON over TLS (HTTPS)  
**Base URL:** `/api/erp/v1/academic`

---

## 1. Architectural Overview & Boundary Rules

Elite Synergy (Next.js web platform) and the Company ERP (Flutter application) are two independently deployable and decoupled systems.

### Core Architecture Principles:
1. **Zero Direct Database Coupling:** The Flutter ERP and its backend must **never** connect directly to the Elite Synergy PostgreSQL/Neon database.
2. **Versioned REST Integration:** All communication flows strictly through authenticated, audited, and versioned HTTPS endpoints under `/api/erp/v1/academic/`.
3. **Academic Data Authority:** The Official College (`@fa-hists.edu.eg` / institutional administration) is the sole sovereign authority and source of truth for academic structures, faculty rosters, course definitions, student enrollments, and official transcripts. The Company ERP acts as the **authorized technical delivery, validation, and synchronization pipeline** connecting official institutional records to Elite Synergy. The Company ERP is NOT independently authorized to invent, alter, or redefine academic records.
4. **Non-Destructive Synchronization:** Elite Synergy preserves student practical submissions, evaluations, team formations, and peer learning exchanges. Inbound synchronization will **never** purge student records, wipe completed evaluations, or overwrite existing passwords.
5. **Provenance Tracking:** Every academic record is tagged with an audit trail distinguishing `PROVISIONAL` records (early development/testing data) from `OFFICIAL_COLLEGE_VIA_ERP` records (authoritative college data delivered via the ERP pipeline).

---

## 2. Authentication & Request Headers

All ERP requests to Elite Synergy must include the pre-shared secret key, request timestamp (for replay defense), and idempotency identifier in HTTP headers.

| Header Name | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `x-erp-key` | String | **Yes** | Authorized API secret key configured in `ERP_API_KEY` environment variable. (Supports secondary key rotation). |
| `x-idempotency-key` | UUID / String | **Yes** | Unique request identifier (e.g., UUID v4). Prevents duplicate batch processing on network retries. |
| `x-erp-timestamp` | String / Int | **Recommended** | Current Unix epoch timestamp in milliseconds (e.g. `Date.now()`). Rejects requests outside a 5-minute replay window. |
| `x-erp-signature` | String (Hex) | **Optional** | HMAC-SHA256 signature of `${timestamp}.${idempotencyKey}` using the shared secret. |
| `Content-Type` | String | **Yes** | Must be `application/json; charset=utf-8`. |

> **Note:** If `x-erp-key` does not match the configured `ERP_API_KEY` (or `ERP_API_KEY_SECONDARY`), the endpoint responds immediately with `HTTP 401 Unauthorized` or `HTTP 503 Service Unavailable`.

---

## 3. Endpoints

### 3.1. Synchronization Endpoint: `POST /api/erp/v1/academic/sync`

Ingests official academic data in atomic batches. Supports faculties, courses, instructors, course offerings, student enrollments, and prerequisites.

#### Batch Size Enforcement:
To prevent memory exhaustion and database transaction timeouts, requests are strictly limited to:
- Maximum **500 enrollments** per request
- Maximum **100 offerings** per request
- Maximum **100 courses** per request
- Maximum **20 faculties** per request

Requests exceeding these limits are rejected with `HTTP 413 Payload Too Large`. Large historical rosters must be chunked and streamed sequentially.

#### Request Schema:

```json
{
  "batchId": "string (optional, defaults to idempotency key)",
  "sourceSystem": "string (optional, e.g., 'COMPANY_ERP_V1')",
  "faculties": [
    {
      "code": "string (required, unique, e.g., 'BIS')",
      "nameAr": "string (required, e.g., 'نظم معلومات الأعمال')",
      "nameEn": "string (optional, e.g., 'Business Information Systems')",
      "description": "string (optional)"
    }
  ],
  "courses": [
    {
      "code": "string (required, unique, e.g., 'BIS401')",
      "nameAr": "string (required, e.g., 'أنظمة معلومات المؤسسات')",
      "nameEn": "string (optional, e.g., 'Enterprise Information Systems')",
      "facultyCode": "string (required, references faculties[].code)",
      "targetYear": "integer (required, 1-5)",
      "semester": "integer (optional, 1-2)",
      "creditHours": "integer (optional, default 3)"
    }
  ],
  "instructors": [
    {
      "email": "string (required, must end in @fa-hists.edu.eg, e.g., 'romany.shafik@fa-hists.edu.eg')",
      "name": "string (required, e.g., 'Dr. Romany Shafik')",
      "facultyCode": "string (optional, e.g., 'BIS')",
      "title": "string (optional, e.g., 'Associate Professor')"
    }
  ],
  "offerings": [
    {
      "courseCode": "string (required, references courses[].code)",
      "academicYear": "string (required, e.g., '2024/2025')",
      "semester": "integer (required, 1 or 2)",
      "instructorEmail": "string (optional, e.g., 'romany.shafik@fa-hists.edu.eg')"
    }
  ],
  "enrollments": [
    {
      "studentEmail": "string (required, must end in @fa-hists.edu.eg, e.g., '20210042@fa-hists.edu.eg')",
      "courseCode": "string (required, references courses[].code)",
      "academicYear": "string (required, e.g., '2024/2025')",
      "semester": "integer (required, 1 or 2)",
      "status": "string (optional: 'ENROLLED' | 'COMPLETED' | 'DROPPED', default 'ENROLLED')"
    }
  ],
  "prerequisites": [
    {
      "courseCode": "string (required, references courses[].code)",
      "prerequisiteCourseCode": "string (required, references courses[].code)",
      "minGrade": "string (optional, e.g., 'D' or 'PASS')"
    }
  ]
}
```

#### Field Validation Rules:
1. **Email Domain Enforcement:** All instructor and student emails **must** end with `@fa-hists.edu.eg`. Any entry failing this constraint is rejected with `HTTP 400 Bad Request`.
2. **Role Safety:** Instructor entries reconcile existing accounts or provision new instructor accounts with `role: "INSTRUCTOR"`, `mustChangePassword: true`, and an initial secure hash. Existing student accounts will **never** be elevated to instructors by batch sync.
3. **Reconciliation Rules:**
   - When an instructor email matches an existing provisional record (e.g. `romany.shafik@fa-hists.edu.eg`), the account is marked `source: "OFFICIAL_ERP"` while preserving their existing password hash, active sessions, and grading history.
   - When a course code matches an existing course record, names and metadata are updated to official titles while existing project links are preserved.
4. **Idempotency Guarantee:** If the same `x-idempotency-key` is submitted more than once, Elite Synergy detects the prior successful sync from `ErpSyncAudit` and immediately returns the cached result without duplicate processing.

#### Success Response (`HTTP 200 OK`):

```json
{
  "success": true,
  "message": "Academic synchronization completed successfully",
  "data": {
    "auditId": "cly1a...",
    "batchId": "batch-2024-fall-01",
    "status": "SUCCESS",
    "entitiesProcessed": {
      "faculties": 1,
      "courses": 2,
      "instructors": 1,
      "offerings": 2,
      "enrollments": 140,
      "prerequisites": 1
    },
    "errors": [],
    "syncedAt": "2026-11-19T06:05:00.000Z"
  }
}
```

#### Duplicate / Idempotent Response (`HTTP 200 OK`):

```json
{
  "success": true,
  "message": "Idempotent batch already processed",
  "data": {
    "auditId": "cly1a...",
    "status": "SUCCESS",
    "syncedAt": "2026-11-19T06:05:00.000Z",
    "duplicateIgnored": true
  }
}
```

#### Error Response (`HTTP 400 Bad Request`):

```json
{
  "error": "Sync payload validation failed",
  "details": [
    "Course at index 0 missing required field 'code'",
    "Instructor at index 1 has invalid email domain: 'user@gmail.com'"
  ]
}
```

---

### 3.2. Integration Status Endpoint: `GET /api/erp/v1/academic/status`

Retrieves the current synchronization health, audit log summary, and data breakdown (provisional vs. official ERP).

#### Request Headers:
- `x-erp-key`: Authorized API secret key.

#### Success Response (`HTTP 200 OK`):

```json
{
  "success": true,
  "status": "HEALTHY",
  "summary": {
    "facultiesCount": 5,
    "coursesCount": 2,
    "offeringsCount": 2,
    "enrollmentsCount": 0,
    "instructorsCount": 1
  },
  "provenance": {
    "provisionalCourses": 0,
    "officialErpCourses": 2
  },
  "recentSyncAudits": [
    {
      "id": "cly1a...",
      "batchId": "batch-2024-fall-01",
      "status": "SUCCESS",
      "recordsCount": 146,
      "sourceSystem": "COMPANY_ERP_V1",
      "startedAt": "2026-11-19T06:05:00.000Z",
      "completedAt": "2026-11-19T06:05:02.000Z"
    }
  ],
  "timestamp": "2026-11-19T06:15:00.000Z"
}
```

---

### 3.3. Company Professional Evaluation Endpoint: `POST /api/erp/v1/evaluations`

Allows Elite Synergy Company reviewers to submit professional assessments for student projects. Completely independent from instructors' academic grading.

#### Request Headers:
- `x-erp-key`: Authorized API secret key
- `x-erp-timestamp`: Millisecond Unix timestamp
- `Content-Type`: `application/json`

#### Request Schema:
```json
{
  "projectId": "string (required, CUID of the project)",
  "studentEmail": "string (required, e.g. '20210042@fa-hists.edu.eg')",
  "status": "APPROVED | REVISED | REJECTED",
  "solutionQuality": "string (optional, e.g. 'EXCELLENT', 'SATISFACTORY')",
  "implementationQuality": "string (optional, e.g. 'HIGH', 'MODERATE')",
  "professionalStandards": "string (optional, e.g. 'PRODUCTION_READY', 'NEEDS_WORK')",
  "marketRelevance": "string (optional, e.g. 'HIGH_MARKET_VALUE')",
  "feedback": "string (optional, qualitative review notes, up to 2000 chars)",
  "isPublished": true
}
```

#### Success Response (`HTTP 200 OK`):
```json
{
  "success": true,
  "message": "Company professional evaluation recorded successfully",
  "evaluation": {
    "id": "cly2b...",
    "projectId": "proj_123",
    "studentId": "user_456",
    "status": "APPROVED",
    "solutionQuality": "EXCELLENT",
    "isPublished": true,
    "evaluatedAt": "2026-11-19T10:00:00.000Z",
    "evaluator": "company-reviewer@elitesynergy.com"
  }
}
```

---

## 4. Flutter ERP Implementation Guidance

For the external Flutter engineering team integrating with Elite Synergy:

### 4.1. Network Client (Dart / Flutter)

```dart
import 'dart:convert';
import 'package:http/http.dart' as http;

class EliteSynergySyncService {
  final String baseUrl;
  final String erpApiKey;

  EliteSynergySyncService({
    required this.baseUrl,
    required this.erpApiKey,
  });

  Future<Map<String, dynamic>> pushAcademicBatch({
    required String idempotencyKey,
    required Map<String, dynamic> payload,
  }) async {
    final timestamp = DateTime.now().millisecondsSinceEpoch.toString();
    final uri = Uri.parse('$baseUrl/api/erp/v1/academic/sync');
    final response = await http.post(
      uri,
      headers: {
        'Content-Type': 'application/json',
        'x-erp-key': erpApiKey,
        'x-idempotency-key': idempotencyKey,
        'x-erp-timestamp': timestamp,
      },
      body: jsonEncode(payload),
    );

    if (response.statusCode == 200) {
      return jsonDecode(response.body) as Map<String, dynamic>;
    } else {
      throw Exception(
        'Academic sync failed with status ${response.statusCode}: ${response.body}',
      );
    }
  }

  Future<Map<String, dynamic>> checkSyncHealth() async {
    final uri = Uri.parse('$baseUrl/api/erp/v1/academic/status');
    final response = await http.get(
      uri,
      headers: {
        'x-erp-key': erpApiKey,
      },
    );

    if (response.statusCode == 200) {
      return jsonDecode(response.body) as Map<String, dynamic>;
    } else {
      throw Exception('Status check failed: ${response.statusCode}');
    }
  }
}
```

### 4.2. Retry & Backoff Strategy
- Use exponential backoff with jitter on network timeouts or HTTP 5xx responses.
- **Never change the `x-idempotency-key` when retrying the same payload batch.** Elite Synergy uses this key to prevent double-insertions.
- For HTTP 400 Bad Request, do not retry automatically; inspect the `details` field for data format or domain constraint violations.

---

## 5. Security & Isolation Summary

| Concern | Resolution |
| :--- | :--- |
| **Direct DB Connection** | Blocked. No PostgreSQL credentials shared with Flutter ERP. |
| **Privilege Escalation** | `role: "INSTRUCTOR"` provisioning only accepts `@fa-hists.edu.eg` emails. |
| **Credential Safety** | Inbound instructor sync generates a cryptographic random temporary hash; never returns plaintext passwords in API responses. |
| **Grade Tampering** | ERP sync has no access to student project grades or skill exchange assessments. |
| **Auditability** | Every batch writes an immutable row in `ErpSyncAudit` recording batchId, status, payload summary, error traces, and execution timestamps. |
