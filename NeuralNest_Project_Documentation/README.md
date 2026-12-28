# NeuralNest — Autonomous AI Learning Agent

> **Learn smarter. Achieve more.**  
> An AI-powered learning platform that turns a student's learning goal into a planned, scheduled, monitored, and recoverable learning workflow.

NeuralNest is designed around the **PS09: Autonomous Background Task Execution Agent** challenge. Instead of acting only as a chatbot that waits for each prompt, NeuralNest accepts a high-level learning objective, breaks it into executable tasks, schedules dependent work, runs tasks in the background, preserves progress, recovers from interruptions, and asks the student for approval when an action requires human authorization.

This repository bundle currently contains the project specification, architecture and UI references. It is a **planning/documentation package**, not a claim that the application backend or frontend has already been implemented. Confirmed backend routes, database choice, model provider, and deployment details should be added by the team as implementation decisions are made.

---

## Contents

- [1. Problem statement](#1-problem-statement)
- [2. Proposed solution](#2-proposed-solution)
- [3. Target users and use cases](#3-target-users-and-use-cases)
- [4. Core features](#4-core-features)
- [5. End-to-end workflow](#5-end-to-end-workflow)
- [6. System architecture](#6-system-architecture)
- [7. Recommended technology stack](#7-recommended-technology-stack)
- [8. Application pages](#8-application-pages)
- [9. Task lifecycle and recovery](#9-task-lifecycle-and-recovery)
- [10. Data model](#10-data-model)
- [11. API design](#11-api-design)
- [12. Frontend structure](#12-frontend-structure)
- [13. UI and design system](#13-ui-and-design-system)
- [14. Local development setup](#14-local-development-setup)
- [15. Environment variables](#15-environment-variables)
- [16. Git workflow and team collaboration](#16-git-workflow-and-team-collaboration)
- [17. Testing strategy](#17-testing-strategy)
- [18. Hackathon demo scenario](#18-hackathon-demo-scenario)
- [19. Evaluation metrics](#19-evaluation-metrics)
- [20. Security, privacy and responsible AI](#20-security-privacy-and-responsible-ai)
- [21. Roadmap](#21-roadmap)
- [22. Team responsibilities](#22-team-responsibilities)
- [23. Documentation map](#23-documentation-map)

## 1. Problem statement

Most AI learning assistants are reactive: students must repeatedly ask questions, create their own study schedules, remember deadlines, monitor progress, and restart work after interruptions. These interactions place the coordination burden on the student and make it difficult to complete a longer learning objective reliably.

NeuralNest addresses this problem with an autonomous learning agent that can:

- Convert a high-level learning objective into smaller, executable tasks.
- Prioritize tasks using deadlines, importance, topic difficulty and dependencies.
- Schedule and execute independent tasks in the background.
- Persist task state and checkpoints so work can resume after a restart.
- Detect failures, retry safe operations and recover interrupted workflows.
- Adapt the plan when a student misses a session, changes a deadline or performs poorly.
- Send useful progress updates without requiring constant monitoring.
- Request approval before sensitive or irreversible actions.
- Produce a completion report with outcomes and remaining work.

## 2. Proposed solution

A student provides an objective such as:

> Prepare me for my Data Structures exam in seven days. Use my uploaded notes. I need extra help with linked lists and trees.

NeuralNest analyses the objective and learning materials, creates a dependency-aware plan, schedules work, and executes eligible tasks. It can generate topic explanations, revision notes and practice assessments; evaluate the student's answers; and use assessment results to adjust future priorities.

The product combines two connected experiences:

1. **Learning platform:** document learning, AI tutoring, topic modules, assessments and progress analytics.
2. **Autonomous execution platform:** goal decomposition, scheduling, background workers, persistent state, monitoring, recovery, approvals and reporting.

The second experience is the core of the PS09 challenge and must be demonstrated with real task state—not merely a simulated progress animation.

## 3. Target users and use cases

### Primary user

College and university students who need help planning and completing multi-day learning objectives.

### Example use cases

- Prepare for an exam using uploaded lecture notes.
- Learn a programming topic through explanations, practice and revision.
- Create a weekly research summary from a set of supplied papers or trusted sources.
- Identify weak topics from quiz performance and schedule additional practice.
- Recover a study plan after missed sessions or a change in the exam date.

## 4. Core features

| Feature | Description | PS09 capability demonstrated |
|---|---|---|
| Objective intake | Student enters a goal, deadline, available study time and learning preferences. | High-level objective understanding |
| AI task planner | Converts a goal into tasks with duration, priority and dependencies. | Task decomposition and prioritization |
| Dependency-aware scheduler | Schedules eligible tasks and prevents dependent tasks from running too early. | Scheduling correctness |
| Background execution | Workers generate study material, questions, summaries and reports asynchronously. | Independent workflows |
| Persistent execution state | Stores task status, attempts, outputs, timestamps and checkpoints. | Persistent state |
| Resume after interruption | Restarts unfinished work from a saved checkpoint where possible. | Interruption recovery |
| Failure detection and retry | Captures errors, applies bounded retry policies and records terminal failures. | Failure recovery |
| Adaptive plan updates | Recalculates upcoming work after missed sessions, changed deadlines or weak assessment results. | Changing priorities |
| Progress updates | Shows task activity and sends meaningful status updates. | Progress reporting |
| Human approval center | Holds sensitive actions until a student explicitly approves them. | Human intervention when necessary |
| Learning workspace | Provides explanations and contextual follow-up questions based on learning materials. | Educational value |
| Assessments and analytics | Generates assessments and tracks accuracy, topic mastery and trends. | Learning measurement |
| Completion reports | Summarizes completed work, scores, remaining gaps and next steps. | Completion reporting |

### MVP priorities

For a reliable first release, implement in this order:

1. Goal creation and task decomposition.
2. Task dependencies and priority scheduling.
3. Background execution with persistent status.
4. Failure handling, retry and resume.
5. Agent activity/progress dashboard.
6. Approval workflow and completion report.
7. Document learning, assessments and advanced analytics.

An interactive whiteboard and a large catalogue of course modules are useful extensions, but they should not delay the autonomous execution loop.

## 5. End-to-end workflow

```mermaid
flowchart TD
    A[Student enters learning objective] --> B[Validate goal and deadline]
    B --> C[Read selected study materials]
    C --> D[AI planner creates task graph]
    D --> E[Validate dependencies and priorities]
    E --> F[Persist plan and enqueue eligible tasks]
    F --> G[Background worker claims task]
    G --> H[Execute task using AI/model service]
    H --> I{Execution successful?}
    I -- Yes --> J[Save output and checkpoint]
    I -- No --> K[Classify error and apply retry policy]
    K --> L{Retry allowed?}
    L -- Yes --> F
    L -- No --> M[Mark failed and notify student]
    J --> N[Update dependent tasks and progress]
    M --> N
    N --> O{Approval required?}
    O -- Yes --> P[Wait for student approval]
    O -- No --> Q[Continue eligible tasks]
    P --> Q
    Q --> R{Goal complete?}
    R -- No --> F
    R -- Yes --> S[Generate completion report]
```

### Example generated plan

For a seven-day Data Structures goal, a plan might contain:

| Order | Task | Depends on | Example output |
|---:|---|---|---|
| 1 | Extract syllabus topics from notes | — | Topic list |
| 2 | Assess current knowledge | 1 | Baseline quiz |
| 3 | Explain linked lists | 1 | Notes and examples |
| 4 | Practice linked-list problems | 3 | Questions and feedback |
| 5 | Explain trees | 1 | Notes and diagrams |
| 6 | Practice tree problems | 5 | Questions and feedback |
| 7 | Generate revision assessment | 2, 4, 6 | Final quiz |
| 8 | Prepare completion report | 7 | Progress report |

The planner should produce a directed acyclic graph (DAG) or another validated dependency representation. The scheduler must not run a task until all of its required dependencies have reached an accepted completion state.

## 6. System architecture

The recommended split keeps the application backend in Node.js and uses Python for model-specific workloads if the team needs Python libraries or an existing Python model. **The main backend does not have to be Python.**

```mermaid
flowchart TB
    U[Student / Browser]
    FE[React + TypeScript Frontend]
    API[Node.js + Express API]
    DB[(Database)]
    Q[(Redis Queue)]
    W[Node Background Workers]
    AI[Python FastAPI Model Service]
    FILES[File/Object Storage]
    EVENTS[WebSocket or Server-Sent Events]

    U --> FE
    FE <--> API
    API <--> DB
    API --> Q
    Q --> W
    W <--> AI
    API <--> FILES
    W --> DB
    API --> EVENTS
    EVENTS --> FE
```

### Component responsibilities

- **React frontend:** pages, navigation, forms, charts, task controls, file upload, approval UI and live status display.
- **Node.js API:** authentication, authorization, validation, business logic, goals, task records, approvals and report access.
- **Scheduler/queue:** delayed jobs, retry scheduling, concurrency limits and task distribution. A queue such as BullMQ with Redis is one option.
- **Background workers:** claim tasks, execute workflow steps, persist checkpoints and report results.
- **Python AI service:** optional service for document processing, model inference, embeddings or specialised ML pipelines. It should expose authenticated internal APIs to Node workers.
- **Database:** source of truth for users, goals, task states, dependencies, approvals, logs and results.
- **File storage:** uploaded documents and generated artefacts. For local development this may be a local storage adapter; production should use controlled object storage.
- **Realtime channel:** WebSocket or Server-Sent Events (SSE) for task updates. Polling is acceptable for an initial MVP if implemented consistently.

### Important architecture rule

The AI model should not be the source of truth for execution state. Persist task status, dependencies, attempts, outputs and checkpoints in the database. A worker restart must not erase what the system knows about a task.

## 7. Recommended technology stack

These are recommendations, not confirmed team decisions. Update this table after agreeing on the actual stack.

| Layer | Recommended option | Notes |
|---|---|---|
| Frontend | React + TypeScript + Vite | Component-based UI and fast local development |
| Styling | Tailwind CSS | Consistent responsive design tokens |
| Routing | React Router | Page navigation and protected routes |
| API client | Axios or Fetch wrapper | Centralized auth, errors and request handling |
| Server state | TanStack Query | Cache, loading, retry and invalidation |
| Local UI state | Zustand or React Context | Theme, navigation and transient UI state |
| Main backend | Node.js + Express | REST API and application orchestration |
| Queue | Redis + BullMQ | Delayed tasks, retries and worker processing |
| AI/model service | Python + FastAPI | Optional model and document-processing service |
| Database | MongoDB or PostgreSQL | Choose one and keep schemas/migrations documented |
| Charts | Recharts or Chart.js | Learning and execution analytics |
| Icons | Lucide React | Consistent icon system |
| Testing | Vitest + React Testing Library; API integration tests | Frontend and backend quality gates |
| Deployment | Any compatible frontend/API hosting | Keep secrets on the server, never in browser code |

Do not introduce both MongoDB and PostgreSQL without a specific requirement. The team should select one primary database and define how uploaded files are stored.

## 8. Application pages

| Page | Main purpose | Key UI elements |
|---|---|---|
| Landing / Home | Explain the product and convert visitors to users. | Hero, product benefits, workflow preview, CTA, feature cards |
| Login | Authenticate returning users. | Email/password, validation, password visibility, error states |
| Register | Create an account. | Name, email, password, terms and validation |
| Dashboard | Give a quick view of learning and agent activity. | Active goals, tasks today, completion, deadlines, quick actions |
| Study Planner | Create and manage learning goals. | Goal form, generated task timeline, dependencies, schedule |
| Agent Control Center | Monitor autonomous execution. | Running/pending/failed tasks, activity log, retry, pause/resume |
| AI Learning Workspace | Learn through contextual AI interactions. | Chat, topic context, generated explanations, saved responses |
| Document Library | Manage study material. | Upload, file list, processing state, extracted topics, preview |
| Assessments | Test understanding. | Quiz flow, timer, answer review, explanations, scores |
| Progress Analytics | Show learning trends. | Topic mastery, score history, completion and weak areas |
| Approval Center | Review actions requiring authorization. | Pending request, context, approve/reject, audit trail |
| Reports | Review completed learning objectives. | Summary, finished tasks, quiz results, unfinished work, export |
| Settings | Manage personal preferences. | Profile, notifications, theme, privacy and security |

### Shared application layout

Authenticated pages should use a shared layout with:

- Persistent left navigation/sidebar.
- Top bar with page context, search where useful, notification centre and profile menu.
- Main responsive content area.
- Consistent page title, short description and primary action placement.
- Shared loading, empty, error and success states.

## 9. Task lifecycle and recovery

A suggested task state machine is:

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> queued
    queued --> running
    running --> completed
    running --> retry_wait: transient failure
    retry_wait --> queued: retry due
    running --> waiting_approval: approval required
    waiting_approval --> queued: approved
    waiting_approval --> cancelled: rejected
    running --> failed: retries exhausted
    pending --> blocked: dependency failed
    blocked --> queued: dependency resolved
    pending --> cancelled
    queued --> cancelled
    running --> paused: pause requested
    paused --> queued: resume
    completed --> [*]
    failed --> [*]
    cancelled --> [*]
```

Suggested statuses: `pending`, `queued`, `running`, `retry_wait`, `waiting_approval`, `paused`, `blocked`, `completed`, `failed`, `cancelled`.

### Recovery requirements

1. Persist every meaningful state transition.
2. Store attempt count, last error, next retry time and checkpoint reference.
3. Retry only errors classified as transient; do not endlessly retry invalid input or permission failures.
4. Use bounded retries with exponential backoff and jitter.
5. Make worker operations idempotent where possible to avoid duplicate outputs after a crash.
6. Use a unique task execution/attempt ID for tracing.
7. Move exhausted tasks to a terminal failed state and show an actionable reason.
8. On restart, reconcile tasks left in `running` and decide whether they can safely resume or must be marked for review.
9. Record manual intervention and approval decisions in an audit log.

## 10. Data model

The following entities are a proposed starting point. Exact fields and relationships depend on the database selected by the team.

| Entity | Important fields |
|---|---|
| User | `id`, `name`, `email`, `passwordHash`, `preferences`, `createdAt` |
| LearningGoal | `id`, `userId`, `title`, `description`, `deadline`, `status`, `createdAt` |
| StudyPlan | `id`, `goalId`, `version`, `schedule`, `createdAt` |
| Task | `id`, `goalId`, `title`, `type`, `status`, `priority`, `dueAt`, `dependencies`, `attemptCount` |
| TaskExecution | `id`, `taskId`, `workerId`, `startedAt`, `endedAt`, `result`, `error`, `checkpoint` |
| Document | `id`, `userId`, `fileName`, `mimeType`, `storageKey`, `processingStatus`, `extractedTopics` |
| Assessment | `id`, `goalId`, `topic`, `questions`, `createdAt` |
| AssessmentAttempt | `id`, `assessmentId`, `userId`, `answers`, `score`, `feedback`, `completedAt` |
| Approval | `id`, `taskId`, `requestedAction`, `context`, `status`, `reviewedBy`, `reviewedAt` |
| ActivityLog | `id`, `userId`, `goalId`, `taskId`, `eventType`, `message`, `createdAt` |
| Report | `id`, `goalId`, `summary`, `metrics`, `generatedAt`, `fileKey` |

## 11. API design

The routes below are a **proposed API contract for frontend planning only**. They are not confirmed as implemented. Replace or reconcile them with the endpoint list provided by the backend team before wiring the UI.

Suggested base path: `/api/v1`.

| Method | Proposed endpoint | Purpose |
|---|---|---|
| POST | `/auth/register` | Register user |
| POST | `/auth/login` | Login |
| POST | `/auth/logout` | Logout |
| GET | `/auth/me` | Current user |
| GET / POST | `/goals` | List or create learning goals |
| GET / PATCH / DELETE | `/goals/:goalId` | Read, update or delete a goal |
| POST | `/goals/:goalId/plan` | Generate or regenerate a study plan |
| GET | `/goals/:goalId/plan` | Retrieve current plan |
| GET | `/tasks` | List tasks with filters |
| GET | `/tasks/:taskId` | Task detail and execution history |
| PATCH | `/tasks/:taskId` | Update allowed task controls |
| POST | `/tasks/:taskId/retry` | Retry an eligible failed task |
| POST | `/tasks/:taskId/pause` | Pause a task |
| POST | `/tasks/:taskId/resume` | Resume a paused task |
| GET | `/agent/status` | Overall agent/worker status |
| GET | `/agent/activity` | Recent execution activity |
| GET | `/agent/events` | Optional SSE event stream |
| POST | `/documents` | Upload a document |
| GET | `/documents` | List documents |
| GET / DELETE | `/documents/:documentId` | Read metadata or delete document |
| POST | `/assessments/generate` | Generate an assessment |
| POST | `/assessments/:assessmentId/attempts` | Submit an attempt |
| GET | `/progress` | Learning analytics |
| GET | `/approvals` | List pending approvals |
| POST | `/approvals/:approvalId/approve` | Approve an action |
| POST | `/approvals/:approvalId/reject` | Reject an action |
| GET | `/reports` | List reports |
| GET | `/reports/:reportId` | Read a report |

### Example: create a goal

`POST /api/v1/goals`

```json
{
  "title": "Prepare for Data Structures exam",
  "description": "Focus on linked lists and trees using my uploaded notes.",
  "deadline": "2027-01-04T18:00:00.000Z",
  "availableMinutesPerDay": 90,
  "documentIds": ["doc_123"],
  "preferences": {
    "difficulty": "beginner",
    "includePracticeQuestions": true
  }
}
```

Example response shape (illustrative):

```json
{
  "success": true,
  "data": {
    "id": "goal_123",
    "title": "Prepare for Data Structures exam",
    "status": "planning",
    "createdAt": "2026-12-28T08:00:00.000Z"
  }
}
```

### Example: task list response

```json
{
  "success": true,
  "data": [
    {
      "id": "task_123",
      "goalId": "goal_123",
      "title": "Generate linked-list explanation",
      "status": "running",
      "priority": "high",
      "progressPercent": 65,
      "attemptCount": 1,
      "dependencies": []
    }
  ]
}
```

### Frontend integration rules

- Keep all HTTP calls in `src/services/`; do not scatter raw `fetch` calls across page components.
- Use a single configured API client and a typed response/error format.
- Read API base URLs from environment variables.
- Never put model-provider API keys or server secrets in Vite `VITE_*` variables.
- Handle loading, empty, error, unauthenticated and permission-denied states on every data-driven page.
- Treat task status and progress returned by the backend as authoritative.
- Use SSE/WebSocket only after the backend team confirms the event contract. Polling can be the MVP fallback.
- Validate request payloads and do not assume a successful HTTP response means the background task itself is complete.

## 12. Frontend structure

Suggested React application structure:

```text
neuralnest-frontend/
├── public/
├── src/
│   ├── app/
│   │   ├── App.tsx
│   │   ├── routes.tsx
│   │   └── providers.tsx
│   ├── assets/
│   ├── components/
│   │   ├── common/
│   │   ├── layout/
│   │   ├── dashboard/
│   │   ├── planner/
│   │   └── agent/
│   ├── features/
│   │   ├── auth/
│   │   ├── goals/
│   │   ├── tasks/
│   │   ├── documents/
│   │   ├── tutor/
│   │   ├── assessments/
│   │   ├── analytics/
│   │   ├── approvals/
│   │   └── reports/
│   ├── pages/
│   ├── services/
│   ├── hooks/
│   ├── context/
│   ├── types/
│   ├── utils/
│   ├── styles/
│   └── main.tsx
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

### Component guidelines

- Build reusable components for buttons, inputs, badges, cards, dialogs, tables, status indicators, charts and skeleton loaders.
- Keep page components focused on page composition; move data access into service modules and reusable hooks.
- Define TypeScript interfaces for API responses and domain entities.
- Use route guards for authenticated pages and role/permission checks where required.
- Keep the sidebar and topbar in one authenticated layout rather than duplicating them.
- Keep components responsive and keyboard accessible.

## 13. UI and design system

The current chosen direction is **professional blue-and-white SaaS**, not the generic purple AI aesthetic.

### Visual identity

- Brand: NeuralNest
- Primary colour: deep navy / professional royal blue
- Main surface: white and cool off-white
- Supporting colour: ice blue / restrained cyan
- Status colours: green for success, amber for waiting and red for failure
- Cards: subtle borders, soft shadows and restrained glass surfaces
- Typography: Inter or a comparable highly legible sans-serif
- Shape: consistent medium-radius cards, buttons and fields
- Iconography: consistent outline icons

### Suggested design tokens

| Token | Suggested value | Usage |
|---|---|---|
| `--color-primary` | `#174EA6` | Primary buttons and active navigation |
| `--color-primary-strong` | `#102F68` | Deep navy emphasis |
| `--color-accent` | `#35A8E8` | Links, chart highlights and secondary accents |
| `--color-background` | `#F5F8FC` | App background |
| `--color-surface` | `#FFFFFF` | Cards and panels |
| `--color-text` | `#14233B` | Main text |
| `--color-muted` | `#65748B` | Secondary text |
| `--color-border` | `#DFE7F1` | Borders and dividers |
| `--color-success` | `#15966A` | Completed/success state |
| `--color-warning` | `#D58A19` | Waiting/retry state |
| `--color-danger` | `#D94B55` | Failed/error state |

These are starting tokens; check contrast and refine them in the implemented UI. A theme switch may be offered later, but the default theme should remain professional light mode.

### UI reference images

The ZIP includes the current professional blue-and-white concept and an earlier light glassmorphism alternative in `docs/assets/`. Use these as visual references, not as full-page website backgrounds. Recreate every screen as real responsive React components connected to live data.

## 14. Local development setup

This documentation package does not yet contain the application's source code or `package.json`. The commands below describe the recommended frontend bootstrap once the team creates the frontend app.

### Prerequisites

- Node.js LTS and npm.
- Git.
- Access to the Node.js backend API.
- Optional Python runtime if the model service is developed locally.
- Optional Redis/database services if running the full background execution stack locally.

### Create the frontend app

```bash
npm create vite@latest neuralnest-frontend -- --template react-ts
cd neuralnest-frontend
npm install
npm install react-router-dom axios @tanstack/react-query lucide-react recharts
npm install -D tailwindcss @tailwindcss/vite
```

Configure Tailwind according to the version installed and its official setup instructions. Then add the shared design tokens and application structure described above.

### Start the frontend

```bash
npm run dev
```

The Vite development server will print the local URL in the terminal.

### Connect to the backend

1. Start the Node.js backend using the backend team's instructions.
2. Copy `.env.example` to `.env` in the frontend project.
3. Set `VITE_API_BASE_URL` to the backend API base URL.
4. Confirm CORS allows the local frontend origin.
5. Test login and one read endpoint before connecting the remaining pages.

Do not invent endpoint response fields. Confirm the API contract with the backend developers and update TypeScript types to match it.

## 15. Environment variables

Frontend `.env.example`:

```env
# Browser-accessible base URL for the Node.js API.
VITE_API_BASE_URL=http://localhost:5000/api/v1

# Keep false for normal development. If enabled, use only clearly labelled mock data.
VITE_ENABLE_DEMO_DATA=false
```

Only values that are safe to expose to the browser should use the `VITE_` prefix. Do not put database URLs, JWT signing secrets, Redis credentials, private model keys or storage secrets in the frontend environment.

## 16. Git workflow and team collaboration

### Suggested branches

- `main` — stable, demonstrable version.
- `develop` — shared integration branch if the team chooses to use one.
- `feature/<short-name>` — individual feature work.
- `fix/<short-name>` — bug fixes.

### Example workflow

```bash
git clone <repository-url>
cd <repository-folder>
git checkout -b feature/dashboard-ui

# Make and test your changes
git add .
git commit -m "feat: build learning dashboard"
git push -u origin feature/dashboard-ui
```

Open a pull request and request review before merging. Do not commit `.env`, credentials, uploaded student documents or generated private data.

### Commit message examples

- `feat: add goal creation form`
- `feat: connect agent task status API`
- `fix: handle expired login session`
- `ui: refine dashboard responsive layout`
- `test: add study planner component tests`
- `docs: update API integration guide`

### Working across frontend and backend

Agree on endpoint paths, HTTP methods, request bodies, response fields, error format and authentication before parallel integration. The backend team should publish an API collection or OpenAPI specification and keep it updated. Frontend developers can use clearly labelled mock data until the real endpoint is available, then replace the mock service without rewriting page components.

## 17. Testing strategy

### Frontend checks

- Login/register validation and error states.
- Navigation and protected routes.
- Goal creation and generated-plan display.
- Task status and progress rendering.
- Retry, pause, resume and cancel controls, including disabled states.
- Document upload validation and processing states.
- Assessment flow, answer review and score display.
- Approval and rejection confirmations.
- Responsive behaviour on mobile, tablet and desktop.
- Accessibility: keyboard navigation, labels, focus states and colour contrast.

### Backend/agent checks

- Goal decomposition returns a valid task graph.
- Scheduler respects dependencies and deadlines.
- Independent tasks can execute without blocking one another.
- Task state survives API/worker restarts.
- A simulated transient failure is retried within the configured limit.
- A worker restart resumes or safely reconciles in-progress work.
- Duplicate delivery does not create duplicate side effects.
- Rejected approvals prevent the protected action from running.
- Completion reports match persisted task results.

### Essential reliability demo test

1. Start a study goal and allow one task to begin.
2. Stop or restart the worker while a task is in progress.
3. Restart the worker service.
4. Verify the task is reconciled and resumed or safely retried from its saved checkpoint.
5. Verify the execution history explains what happened.

## 18. Hackathon demo scenario

Use one focused scenario to show the autonomous behaviour end to end.

**Objective:** Prepare a student for a Data Structures exam in seven days, focusing on linked lists and trees, using uploaded class notes.

1. Create the objective and attach notes.
2. Show the generated tasks, dependencies and due dates.
3. Start execution and show multiple independent jobs in the Agent Control Center.
4. Show a generated explanation or quiz arriving without another prompt.
5. Simulate a recoverable worker/task failure and show retry/resume.
6. Mark a study session as missed or change the exam deadline; show the plan being recalculated.
7. Trigger a protected action and show the approval request.
8. Finish the tasks and show the completion report.

Keep the demo honest: distinguish live functionality from mocked content and show persisted state in the backend/database or execution logs where possible.

## 19. Evaluation metrics

| Metric | Suggested definition | Evidence to capture |
|---|---|---|
| Autonomous task completion rate | Completed eligible tasks divided by all eligible tasks | Task records and run summary |
| Recovery rate | Recoverable failures successfully resumed/retried divided by recoverable failures injected | Failure/retry logs |
| Scheduling correctness | Percentage of dependency constraints and schedule rules respected | Task graph and timestamps |
| Deadline adherence | Completed tasks finished by their deadlines divided by tasks with deadlines | Planned and actual timestamps |
| Human intervention count | Number of approval or manual recovery requests per workflow | Approval and intervention log |
| Resume correctness | Interrupted tasks restored without losing completed checkpoints | Before/after checkpoint and execution records |

Report the test conditions, number of tasks and failures used. Avoid presenting a percentage without explaining how it was measured.

## 20. Security, privacy and responsible AI

- Hash passwords using an established password-hashing algorithm on the backend.
- Enforce per-user access control for goals, documents, assessments and reports.
- Validate file type, size and content; do not trust file extensions alone.
- Store uploads privately and use access-controlled download URLs.
- Keep provider API keys and server secrets on the backend.
- Apply rate limits and request validation to public endpoints.
- Treat uploaded documents and retrieved text as untrusted input; they must not override system permissions or agent policies.
- Request explicit approval before sending, publishing, submitting, deleting or otherwise performing sensitive/irreversible actions.
- Record approvals, rejections and important task transitions in an audit trail.
- Make it clear when an explanation, score or generated summary is AI-generated and may require verification.
- Provide a way for users to delete their data according to the application's retention policy.

## 21. Roadmap

### Phase 1 — Autonomous agent MVP

Goal intake, planner, task graph, queue, persistent status, recovery, progress and report.

### Phase 2 — Learning experience

Document upload, topic extraction, contextual tutor, question generation and assessment feedback.

### Phase 3 — Adaptive learning

Performance-based prioritization, missed-session rescheduling, topic mastery and recommendations.

### Phase 4 — Product hardening

Authentication improvements, observability, rate limits, accessibility, responsive polish, deployment and user data controls.

## 22. Team responsibilities

Based on the team's discussion, Prince and Ritthiga are assigned to frontend work. The exact ownership of Node.js APIs, Python model work, database and deployment should be confirmed by the team.

| Workstream | Suggested responsibility |
|---|---|
| Frontend | Prince and Ritthiga: React pages, shared UI, responsive design and API integration |
| Node.js backend | Team-assigned backend owner: REST APIs, authentication, database access and orchestration |
| AI/model service | Team-assigned model owner: Python/FastAPI model workflows and document/learning generation |
| Agent reliability | Agree an owner for scheduler, queue, persistent execution, retries and recovery |
| Integration/testing | All members: API contract review, end-to-end tests and demo rehearsal |

## 23. Documentation map

- `README.md` — project overview and complete project guide.
- `docs/architecture.md` — component boundaries, execution flow and reliability design.
- `docs/frontend-pages.md` — page specifications, shared components and frontend structure.
- `docs/api-contract-proposal.md` — proposed endpoints and integration conventions; replace with confirmed APIs.
- `docs/development-workflow.md` — Git collaboration and local development conventions.
- `docs/demo-and-testing.md` — acceptance checks, failure-recovery demo and evaluation metrics.
- `docs/assets/` — generated visual references for the professional blue-and-white UI direction.

---

## Project status

**Current status: design and technical specification.** The frontend, backend, database, queue and model service are not included in this documentation ZIP. Update this section as implementation progresses, and replace all proposed stack/API details with the team's confirmed choices.

## License

Choose and add a license before public distribution. Do not assume this project is licensed for reuse until the team selects a license.
