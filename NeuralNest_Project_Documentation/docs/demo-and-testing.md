# NeuralNest — Demo Plan, Acceptance Checks and Evaluation

## Demo objective

Demonstrate that NeuralNest can autonomously manage a multi-step learning objective, not merely respond to individual chat prompts.

## Suggested demo: seven-day Data Structures preparation

**Input:** The student wants to prepare for a Data Structures exam in seven days, has uploaded notes and identifies linked lists and trees as weak topics.

| Demo step | Expected behaviour | Evidence |
|---|---|---|
| Create objective | Goal is saved and acknowledged | Goal record and UI |
| Generate plan | Agent produces tasks and dependencies | Plan graph/task list |
| Start plan | Eligible tasks enter queue and run | Queue/task state |
| Generate learning content | Notes, explanation or quiz is saved | Result artefact |
| Inject transient failure | Worker/task fails in a controlled way | Error and attempt record |
| Recover | Retry or resume occurs from persisted state | Attempt history/checkpoint |
| Change schedule | Missed session/deadline causes plan update | New plan version and activity |
| Request protected action | Task waits for explicit approval | Approval record and UI |
| Finish | Completion report is generated | Report and final task states |

## Acceptance checks

### Planning and scheduling

- A goal with a valid deadline can be saved.
- Planner output includes task IDs, priorities, deadlines and dependencies.
- Cyclic dependencies are rejected.
- A dependent task cannot start before its prerequisite completes.
- Independent tasks may run concurrently within configured limits.

### Persistence and recovery

- Task state is stored outside worker memory.
- A worker restart does not lose the goal/task record.
- A transient error triggers only the configured retry policy.
- Exhausted tasks become visibly failed with a safe explanation.
- Duplicate queue delivery does not produce duplicate side effects.

### Human approval

- Protected actions enter `waiting_approval` (or the confirmed equivalent).
- No protected side effect occurs before approval.
- Approval/rejection is recorded with timestamp and actor.
- Rejection prevents execution of the protected action.

### Frontend

- Status and progress refresh from the backend.
- Errors are explained without exposing stack traces or secrets.
- Controls are disabled when a transition is not allowed.
- Layout remains usable on desktop and mobile.

## Evaluation metric definitions

| Metric | Formula or measurement |
|---|---|
| Autonomous task completion rate | `completed eligible tasks / total eligible tasks` |
| Recovery rate | `recoverable injected failures successfully recovered / recoverable injected failures` |
| Scheduling correctness | `dependency/scheduling constraints respected / constraints evaluated` |
| Deadline adherence | `deadline-bound tasks completed on time / deadline-bound tasks completed or due` (state denominator clearly) |
| Human intervention count | Count of manual approvals or recovery requests per completed workflow |
| Resume correctness | Whether checkpointed work resumes without losing completed steps or duplicating side effects |

Report raw counts alongside percentages. For example, saying “9 of 10 recoverable failures recovered” is more interpretable than showing only “90%”.

## Suggested test matrix

| Scenario | Expected result |
|---|---|
| Model service times out | Bounded retry; clear task history |
| Worker restarts during execution | Reconcile and resume safely |
| Dependency fails | Dependent task remains blocked or is replanned |
| Deadline changes | Schedule recalculates and user is informed |
| Student rejects approval | Protected action is not executed |
| Document is unsupported | Validation error; no endless retry |
| User accesses another user's goal | Request is denied |
| Realtime connection drops | UI reconnects and refreshes from API source of truth |
