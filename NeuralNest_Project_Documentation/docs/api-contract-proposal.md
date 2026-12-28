# NeuralNest — Proposed API Contract

> **Important:** This is a frontend planning proposal, not a record of implemented backend routes. Reconcile it with the actual endpoint list and request/response formats from the Node.js backend team before coding integration.

## Conventions

- Base path: `/api/v1` (proposed).
- JSON request/response unless uploading multipart files.
- Auth: backend-selected secure session or short-lived access token strategy.
- Dates: ISO 8601 UTC timestamps.
- IDs: opaque strings; frontend must not parse their internal structure.
- Pagination: use a consistent cursor or page/limit scheme.
- Errors: return a stable machine-readable `code` and safe human-readable `message`.

Suggested success envelope:

```json
{
  "success": true,
  "data": {},
  "meta": { "requestId": "req_123" }
}
```

Suggested error envelope:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please review the highlighted fields.",
    "fields": { "deadline": "Deadline must be in the future." }
  },
  "meta": { "requestId": "req_123" }
}
```

## Proposed endpoints

### Authentication

| Method | Route | Notes |
|---|---|---|
| POST | `/auth/register` | Create account |
| POST | `/auth/login` | Authenticate |
| POST | `/auth/logout` | End session |
| GET | `/auth/me` | Return current user |

### Goals and plans

| Method | Route | Notes |
|---|---|---|
| GET | `/goals` | List current user's goals |
| POST | `/goals` | Create a goal |
| GET | `/goals/:goalId` | Get goal |
| PATCH | `/goals/:goalId` | Update goal fields |
| DELETE | `/goals/:goalId` | Delete/archive according to policy |
| POST | `/goals/:goalId/plan` | Generate or regenerate plan |
| GET | `/goals/:goalId/plan` | Get current plan/version |

### Tasks and agent

| Method | Route | Notes |
|---|---|---|
| GET | `/tasks` | Filter by goal/status/date |
| GET | `/tasks/:taskId` | Task detail |
| PATCH | `/tasks/:taskId` | Update supported user controls |
| POST | `/tasks/:taskId/retry` | Retry if eligible |
| POST | `/tasks/:taskId/pause` | Pause if supported |
| POST | `/tasks/:taskId/resume` | Resume if supported |
| POST | `/tasks/:taskId/cancel` | Cancel if supported |
| GET | `/agent/status` | Overall status and worker health |
| GET | `/agent/activity` | Recent activity events |
| GET | `/agent/events` | Optional SSE stream; confirm event schema |

### Learning content

| Method | Route | Notes |
|---|---|---|
| POST | `/documents` | Multipart document upload |
| GET | `/documents` | List documents |
| GET | `/documents/:documentId` | Document metadata/status |
| DELETE | `/documents/:documentId` | Delete document |
| POST | `/assessments/generate` | Generate quiz for topic/goal |
| GET | `/assessments/:assessmentId` | Read assessment |
| POST | `/assessments/:assessmentId/attempts` | Submit answers |
| GET | `/progress` | Learning analytics |

### Approval and reports

| Method | Route | Notes |
|---|---|---|
| GET | `/approvals` | List approvals |
| POST | `/approvals/:approvalId/approve` | Approve exact requested action |
| POST | `/approvals/:approvalId/reject` | Reject requested action |
| GET | `/reports` | List reports |
| GET | `/reports/:reportId` | Report detail |

## Frontend service boundary

Suggested modules:

- `authService`: register, login, logout, current user.
- `goalService`: list/create/update goals and fetch/generate plan.
- `taskService`: list/detail/update/retry/pause/resume/cancel.
- `agentService`: current status, activity and event subscription.
- `documentService`: upload/list/detail/delete.
- `assessmentService`: generate/read/submit.
- `analyticsService`: progress summaries.
- `approvalService`: list/approve/reject.
- `reportService`: list/detail/export when supported.

## Contract questions for the backend team

Before integration, confirm:

1. Exact base URL, route names and version prefix.
2. Auth mechanism, token/session lifecycle and refresh behaviour.
3. Standard response/error envelopes and pagination.
4. Task statuses and which status transitions users may request.
5. Whether progress is percentage-based, step-based or event-only.
6. SSE/WebSocket availability and exact event payloads.
7. File types, size limits, storage and processing lifecycle.
8. Approval semantics and what actions can be approved.
9. Database IDs and timestamp conventions.
10. CORS origins for local and deployed frontend environments.
