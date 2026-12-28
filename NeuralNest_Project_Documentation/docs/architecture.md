# NeuralNest — Architecture and Agent Reliability

This document expands the architecture in the root README. The Node.js service is the application backend; Python is an optional internal AI/model service.

## Service boundaries

| Service | Owns | Must not own |
|---|---|---|
| React frontend | Presentation, forms, interactions and API state | Secrets, task truth or privileged execution |
| Node API | Auth, authorization, business rules, goals, task records and approvals | Long-running model jobs inside request handlers |
| Scheduler/queue | Delayed delivery, retries, concurrency and dispatch | Permanent source-of-truth state without database records |
| Worker | Executes one bounded task, checkpoints, records outcome | Direct unapproved external side effects |
| Python model API | Inference and specialised processing | User authentication/session authority or final task state |
| Database | Durable application and execution records | Temporary UI state |

## Execution protocol

1. API validates the goal and persists it.
2. Planner produces a structured task graph.
3. Server validates graph references, cycles, task limits and deadline feasibility.
4. Server persists plan version and task records in a transaction where supported.
5. Scheduler enqueues only tasks whose dependencies are satisfied.
6. Worker claims a task using a lease/lock and records the attempt.
7. Worker performs bounded work and saves outputs/checkpoints.
8. Worker reports success, retryable failure, terminal failure or approval requirement.
9. Server updates dependents and emits an activity event.
10. When all required work is complete, report generation is scheduled.

## Scheduling rules

- A task is eligible only when it is not cancelled/blocked and all required dependencies are complete.
- Use deadlines and priority as scheduling signals; do not violate dependency constraints to satisfy a deadline.
- Define maximum concurrent jobs per user and globally.
- Prevent duplicate task claims with an atomic claim/lease mechanism.
- Recompute only the affected section of a plan when possible; retain plan versions for auditability.
- If a deadline becomes infeasible, tell the student and propose a revised plan rather than silently promising completion.

## Retry policy

A starting policy might permit a small, configurable number of retries for transient network/model-service failures. Use exponential backoff with jitter. Validation errors, missing permissions, rejected approvals and invalid source documents should not be retried as if they were transient.

Each attempt should store:

- Task ID and attempt ID.
- Worker ID/version.
- Start/end time.
- Input/reference version.
- Checkpoint reference.
- Result or structured error category.
- Retry decision and next retry time.

## Idempotency and side effects

Workers may receive a job more than once. Use idempotency keys for operations that create generated artefacts or trigger external actions. Sensitive actions must be separated from content generation and held behind an approval record. Approval should be bound to the exact action, target and payload that the user reviewed.

## Observability

Every goal, task and attempt should have correlation IDs. Logs should include state transitions, duration, retry count, queue wait time and failure category. Never log passwords, private tokens or full private document contents unnecessarily.

## Event contract suggestion

An SSE/WebSocket event can use a common envelope:

```json
{
  "eventId": "evt_001",
  "type": "task.status_changed",
  "occurredAt": "2026-12-28T08:30:00.000Z",
  "goalId": "goal_123",
  "taskId": "task_456",
  "data": {
    "previousStatus": "queued",
    "status": "running",
    "progressPercent": 10
  }
}
```

The event stream is a notification channel, not the source of truth. On reconnect, the frontend should refresh current task data from the API.
