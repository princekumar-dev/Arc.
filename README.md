<div align="center">

<img src="public/favicon.svg" width="68" height="68" alt="Arc. logo" />

# Arc.

### Autonomous Background Task Execution Agent — *Delegate to an agent built for autonomy.*

Convert high-level objectives into validated dependency graphs, schedule delayed background workflows, recover from interruptions with persistent checkpoints, and pause for human approval only when necessary.

[![PS09](https://img.shields.io/badge/PS09-Autonomous_Background_Agent-0D7377?style=flat-square)](https://github.com/princekumar-dev/Arc.)
[![DAG](https://img.shields.io/badge/Scheduling-Task_DAG-24598A?style=flat-square)](https://github.com/princekumar-dev/Arc.)
[![Recovery](https://img.shields.io/badge/Resilience-Checkpoint_Recovery-2D6A4F?style=flat-square)](https://github.com/princekumar-dev/Arc.)
[![Approvals](https://img.shields.io/badge/Oversight-Human--in--the--Loop-7A4F6B?style=flat-square)](https://github.com/princekumar-dev/Arc.)

[![React](https://img.shields.io/badge/React-19-0D7377?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-24598A?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-7-0F1E22?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-2D6A4F?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-Express-1F6F52?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Version](https://img.shields.io/badge/release-v1.1.0-4C518E?style=flat-square)](https://github.com/princekumar-dev/Arc./releases)

</div>

---

## Overview

Most AI assistants require continuous prompting and manual monitoring. **Arc.** is built for **PS09: Autonomous Background Task Execution Agent**:

```text
Objective  →  Validated Task DAG  →  Scheduled Execution  →  Checkpoint Recovery  →  Approval Gate  →  Completion Report
```

- **Convert high-level objectives** into executable, dependency-aware task DAGs (Kahn's topological sort + cycle detection).
- **Prioritize tasks** dynamically based on deadlines, dependencies, and changing priorities.
- **Execute independent background workflows** with persistent state stored in MongoDB Atlas (`arc` database).
- **Detect and recover from failures** using checkpointed retries (`Simulate Failure & Recovery` built in).
- **Request human approval** for sensitive or irreversible actions with SHA-256 action verification.
- **Generate completion reports** and track evaluation metrics (completion rate, recovery rate, scheduling accuracy, deadline adherence, human interventions).

---

## Signature Design & Interactions

- **Editorial Typography** — Optical-sized **Newsreader** serif display paired with **Inter Variable** body and **JetBrains Mono** tabular telemetry.
- **6 Soothing Gradient Appearance Themes** — Every light and dark theme harmonizes grounds, cards, inputs, borders, sidebars, badges, buttons, and hover glows (zero harsh pure white):
  - **Verdigris Teal** (`#0D7377` / `#2CC3B9`)
  - **Nordic Cobalt** (`#24598A` / `#6AAEE2`)
  - **Botanical Sage** (`#2D6A4F` / `#5DC192`)
  - **Slate Indigo** (`#4C518E` / `#9BA0E0`)
  - **Dusk Mist** (`#7A4F6B` / `#CFA3C0`)
  - **Warm Dune** (`#8C633A` / `#D9B282`)
- **Reversible Organic Fluid Theme Toggle** — Powered by the View Transitions API with a 128-point randomized harmonic wave pouring outward (`light → dark`) and pulling back into the icon (`dark → light`).
- **Animated Interactive Hero & Auth Diagrams** — Live 6-stage DAG hero (*Planning → Running → Alarm/Retry → Checkpoint → Approval → Complete/Rejected*) and soothing orbital **Arc.** auth emblem.
- **Collapsible Sidebar & Floating Logo Dock** — Responsive, top-anchored sidebar that slides smoothly into a bottom-left floating **Arc.** logo orb with a frosted quick-navigation menu.
- **Toast & Inline Alert System** — Accessible frosted notifications with friendly API error handling across auth and workspace flows.

---

## Screens & Routes

| Route | Screen | Highlights |
| --- | --- | --- |
| `/` | **Landing** | Frosted pill navbar, live animated DAG hero, 3-pillar architecture, interactive 2×3 bento capabilities, workflow timeline |
| `/login` `/register` | **Auth** | JWT authentication backed by MongoDB Atlas, animated Arc emblem, responsive split-screen layout, toast/alert feedback |
| `/app` | **Dashboard** | Natural-language objective creator (`POST /api/planner/goals`), live agent status bar, execution KPIs, progress chart, next deadline |
| `/app/planner` | **Task Scheduler** | Manage deadlines, dependencies, delayed actions, and scheduled runs |
| `/app/agent` | **Agent Center** | Per-agent pause/resume, live recovery simulation (`POST /api/agents/simulate-recovery`), decision log |
| `/app/tutor` | **Agent Console** | Multi-thread command console with context sources, copyable code blocks, and saved outputs |
| `/app/documents` | **Sources & Context** | Upload and index papers, files, inputs, and artifacts |
| `/app/assessments` | **Checks & Validation** | Output verification, relevance evaluation, and run quality checks |
| `/app/analytics` | **Evaluation Metrics** | Completion rate, failure recovery, scheduling correctness, deadline adherence, human interventions |
| `/app/approvals` | **Approval Gates** | Approve, adjust, or dismiss sensitive actions with SHA-256 verification and audit trail |
| `/app/reports` | **Completion Reports** | Automated execution summaries and downloadable `.md` completion reports |
| `/app/settings` | **Settings** | Account, workflows, autonomy, notifications, **6 live gradient themes**, density, and fluid motion |

---

## Tech Stack

- **Frontend:** React 19, TypeScript 5.9, Vite 7, Tailwind CSS v4, React Router DOM v7, Lucide React
- **Backend:** Node.js, Express 4, Mongoose 8, JWT (`jsonwebtoken`), `bcryptjs`, `multer`, CORS
- **Database:** MongoDB Atlas (`arc` database — 11 collections)
- **Dev Proxy:** Vite forwards `/api` → `http://127.0.0.1:5000` so both localhost and forwarded dev tunnels (`*.devtunnels.ms`) work from a single port.

---

## Getting Started

```bash
# 1. Install frontend & backend dependencies
npm install
npm --prefix backend install

# 2. Configure backend environment
cp backend/.env.example backend/.env
# Add your MONGODB_URI and JWT_SECRET inside backend/.env

# 3. Run frontend + backend together
npm run dev:full

# Or run separately
npm run dev          # Frontend (Vite)
npm run dev:backend  # Backend (Express + MongoDB)

# 4. Type-check & build frontend for production
npm run build
```

---

<div align="center">

Built by **Prince** · © 2026 **Arc.** — *Autonomous Background Task Execution Agent.*

</div>
