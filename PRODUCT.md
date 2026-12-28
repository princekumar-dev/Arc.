# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + Vite + TypeScript + Tailwind CSS, frontend-only with realistic in-browser demo data (user-confirmed 2026-12-28). React Router for routing, Recharts for charts, Lucide React for icons. No backend, database, or queue in this build; API integration points are stubbed behind service modules so a future Node.js backend can replace them.

## Users

Primary: college and university students who need to plan and complete multi-day learning objectives (exam prep, learning a programming topic, weekly research summaries). They are time-poor, easily distracted, and lose momentum after missed sessions.

Secondary: the build team (Prince and Ritthiga own frontend) presenting the PS09 hackathon challenge.

## Product Purpose

NeuralNest is an autonomous AI learning agent. A student gives a high-level goal ("Prepare me for my Data Structures exam in seven days, focus on linked lists and trees, use my uploaded notes"); the product decomposes it into a dependency-aware task graph, schedules and runs tasks in the background, persists checkpoints, recovers from interruptions, adapts after missed sessions or poor scores, requests approval before sensitive actions, and produces a completion report.

Success means a multi-day goal is carried to completion with visible progress, recoverable failures, and measured learning outcomes — without the student having to coordinate the work themselves.

## Positioning

Reactive AI tutors wait for every prompt and put the coordination burden on the student. NeuralNest is an execution agent: goal → validated task DAG → persistent background execution → checkpoint recovery → human approval gates → completion report. The mechanism a neighboring product could not truthfully copy is the persisted, dependency-aware, resumable execution loop with an approval center — demonstrated with real task state, not a progress animation.

## Operating Context

- Hackathon challenge PS09 (autonomous background task execution); the demo scenario is a 7-day Data Structures exam prep using uploaded class notes.
- Students work across sessions and devices; work must survive restarts and missed days.
- Study materials arrive as uploaded documents (PDF, DOCX, TXT) that the agent reads and extracts topics from.
- Sensitive or irreversible agent actions pause for explicit student approval with an audit trail.
- Weekly and per-goal reports are exported as PDF.

## Capabilities and Constraints

Confirmed scope for this build — all 13 screens, frontend-only:

Landing/Home, Login, Register, Dashboard, Study Planner, Agent Control Center, AI Learning Workspace (AI Tutor), Document Library, Assessments, Progress Analytics, Approval Center, Reports, Settings.

- Shared authenticated layout: persistent left sidebar, top bar with search/notifications/profile, responsive main area.
- Task lifecycle vocabulary: pending, queued, running, retry_wait, waiting_approval, paused, blocked, completed, failed, cancelled.
- Terminology to keep consistent: goal, plan, task, agent, checkpoint, approval, assessment, mastery, report.
- Demo data is synthetic and must be labeled as such wherever a visitor could mistake it for real usage.
- Explicitly undecided (not invented here): backend contract, database, queue, auth/session strategy, realtime transport (SSE vs polling), hosting.

## Brand Commitments

- Name: NeuralNest.
- Tagline: "Learn Smarter. Achieve More."
- Product descriptor: "Your Autonomous AI Learning Agent that plans, learns and helps — all for you."
- Binding visual direction (user-pinned): professional blue-and-white SaaS — deep royal blue primary, ice-blue/cyan support, white and cool off-white surfaces, Inter or comparable legible sans, medium-radius cards, consistent outline icons, restrained glass surfaces. Explicitly NOT the generic purple AI aesthetic.
- Reference artifact: `NeuralNest AI Learning Dashboard.png` in the project root shows the intended look and the full screen inventory.
- Demo greeting names the user "Prince" (dashboard copy in the reference).

## Evidence on Hand

- `NeuralNest AI Learning Dashboard.png` — full visual reference for all 13 screens.
- `NeuralNest_Project_Documentation/` — README.md (product spec, architecture, API proposal, design tokens), PROJECT_STATUS.md, docs/, .env.example.
- Premium design-system references in `C:\Users\princ\Downloads\builder\awesome-design-md-main\design-md\` (used as a craft benchmark, not as product truth).

Absences future work must not fabricate: no real customers, testimonials, benchmarks, pricing, performance claims, or press. Any illustrative student data, scores, or activity is synthetic and labeled.

## Product Principles

1. Autonomous but supervised — the agent acts on its own, but sensitive or irreversible actions wait for explicit human approval.
2. State lives in the system, not the chat — task status, dependencies, attempts, and checkpoints persist across restarts.
3. Recovery over restart — interruptions resume from checkpoints; failures retry within bounded policies and then surface an actionable reason.
4. Measurement drives adaptation — assessment results and missed sessions re-rank the plan rather than just decorating a chart.
5. Honest demonstration — live behavior is distinguished from mocked content; synthetic data is labeled.

## Accessibility & Inclusion

Keyboard navigation, visible focus states, and colour contrast are required checks on every screen (per the project testing strategy). Status must never be conveyed by colour alone.
