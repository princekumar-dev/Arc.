# NeuralNest — Frontend Page Specifications

## Shared layout

Authenticated pages use a shared application shell:

- Left sidebar: logo, Dashboard, Study Planner, Agent Center, AI Tutor, Documents, Assessments, Analytics, Approvals and Reports.
- Bottom/sidebar utility area: Settings, theme option and Logout.
- Topbar: current page title/context, optional search, notifications and user menu.
- Main content: responsive grid with page header, summary and primary action.

## Page requirements

### Landing page

Explain the autonomous learning-agent concept with a clear headline, concise description, CTA, feature overview and a simple three-step workflow. Avoid exaggerated claims such as guaranteed exam results.

### Login and registration

Include labels, accessible validation, password visibility, loading and API error states. Never store raw passwords in local storage.

### Dashboard

Show active goals, tasks due today, overall completion, next deadline, recent agent activity, weak topics and quick actions. Every metric should come from a documented API or be labelled demo data.

### Study Planner

Create a goal with title, details, deadline, available time, optional documents and learning preferences. Display generated tasks as a timeline/list/board. Show dependencies, duration estimates, priority, due date and status. Allow the user to review the plan before activation.

### Agent Control Center

Make autonomy visible. Include current worker state, queued/running/pending/failed counts, current task, last event, task queue and execution history. Retry, pause, resume and cancel actions must have clear eligibility rules and confirmation for destructive operations.

### AI Learning Workspace

Provide a conversation area with the current goal/topic context, generated explanations and follow-up questions. Distinguish generated content from source material and provide document references where the backend supports them.

### Document Library

Support only the file types and size limits agreed with the backend. Display upload, processing, ready and failed states. Provide retry processing only when the backend supports it.

### Assessments

Show assessment instructions, question navigation, answer selection/input, submission confirmation, score and explanations. Persist attempts so refreshes do not silently lose work if the backend supports resume.

### Analytics

Display trends, completion, assessment results and topic-level performance with time ranges and clear empty states. Do not imply a topic mastery score is statistically validated unless the scoring method is defined.

### Approval Center

Show the exact action, target, reason, impact and requested time. Approve/reject should require a clear user action. Record the outcome and update the task state from the backend response.

### Reports

Show objective, time range, completed/pending/failed tasks, assessment outcomes, recovery events and recommended next steps. Export options should only appear when the backend actually supports them.

### Settings

Profile, notification preferences, appearance, privacy/security and connected services as supported. Do not display inactive integrations as connected.

## Shared UI components

`AppShell`, `Sidebar`, `Topbar`, `PageHeader`, `StatCard`, `StatusBadge`, `TaskRow`, `TaskTimeline`, `ActivityFeed`, `ProgressChart`, `EmptyState`, `ErrorState`, `Skeleton`, `ConfirmDialog`, `ApprovalCard`, `FileDropzone`, `Toast`.

## Design tokens

The selected direction is professional blue-and-white. Keep the interface calm and legible: deep navy navigation, white surfaces, cool light backgrounds, subtle blue accents, neutral borders and restrained semantic status colours. Avoid the generic purple neon look and avoid excessive blur that reduces text contrast.

## Accessibility and responsive behaviour

- Use semantic headings and form labels.
- Provide visible keyboard focus and keyboard-operable menus/dialogs.
- Never communicate task state by colour alone; include text or an icon plus label.
- Ensure contrast for muted text and disabled controls.
- On mobile, convert the sidebar to a drawer and stack dashboard cards.
- Test tables, charts, dialogs and file upload at narrow viewport widths.
