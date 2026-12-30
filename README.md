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
[![Version](https://img.shields.io/badge/release-v1.2.0-4C518E?style=flat-square)](https://github.com/princekumar-dev/Arc./releases)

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

## What's New in v1.2.0

- **HealGen Self-Healing Verification** — Draft-first claim extraction, evidence-sufficiency scoring, claim-evidence graph matching, and localized repair pass inside **Arc Command** (`/app/command`) with live confidence & claim verification badges persisted in MongoDB.
- **Permission-Gated Local Folder Access & Privacy** — Explicit blurred privacy consent modal and **Settings → Privacy & Files** controls for `Downloads`, `Documents`, `Desktop`, `Pictures`, `Videos`, and `Music` (with Windows `OneDrive` fallback). Permanently blocks `.env`, SSH keys, `.pem`, `node_modules`, and `.git`; deletions always pause at SHA-256 **Approval Gates**.
- **Rich Multi-Format File Reader & Typo-Tolerant Search** — Extracts live text from **PDF** (`pymupdf`/`pypdf`), **ZIP** archives, **DOCX/XLSX/PPTX** Office documents, and all text/code formats with exact real folder/file counts and automatic top-match slide/document grounding.
- **Clean Separation: Sources vs Files & Reports** — **`/app/sources`** hosts all uploaded + connected local files with a live multi-format preview modal; **`/app/files`** focuses exclusively on Arc-generated completion reports and task artifacts (`backend/workspace/`).
- **Arc Command Enhancements** — Upgraded **`Chat` · `Research` · `Plan` · `Report`** modes, seamless **in-place `Continue`** for cut-off replies, styled Markdown tables, real-time **Python Whiteboard Tracer** (`sys.settrace` stack + heap visualizer), concept storyboard modal, vector A4 **PDF export**, and live **OpenRouter** model selector (`Auto Free`, `GPT-4o Mini`, `Nemotron`, `Gemma 4`).
- **Real-Time Metrics & Workspace Data Management** — Live 7-day completion rate & workflow charts with 10s polling on **`/app/metrics`**, instant auto-dismissing **Approvals** (`/app/approvals`), and **Settings → Data** with live MongoDB counts + targeted/full workspace reset controls.
- **Clean Arc Agent URLs & Polished Sidebar** — Migrated legacy paths to `/app/command`, `/app/runs`, `/app/files`, `/app/scheduler`, `/app/sources`, `/app/metrics`, and `/app/checks` (with automatic redirects), plus evenly spaced `ARC` / `WORKSPACE` / `SYSTEM` navigation with gradient hairlines and live pulse indicators.

---

## Screens & Routes

| Route | Screen | Highlights |
| --- | --- | --- |
| `/` | **Landing** | Frosted pill navbar, live animated DAG hero, *"Inside Arc."* 4-card strip, 3-pillar architecture, workflow timeline |
| `/login` `/register` | **Auth** | JWT authentication backed by MongoDB Atlas, animated Arc emblem, responsive split-screen layout, toast/alert feedback |
| `/app` | **Home** | Natural-language objective creator (`POST /api/planner/goals`), live agent status bar, execution KPIs, progress chart, next deadline |
| `/app/command` | **Command** | Multi-mode console (`Chat`/`Research`/`Plan`/`Report`), **HealGen** claim verification, in-place `Continue`, live Python tracer, PDF export |
| `/app/runs` | **Runs** | Per-agent pause/resume, live recovery simulation (`POST /api/agents/simulate-recovery`), decision log |
| `/app/approvals` | **Approvals** | Auto-dismissing approval queue with SHA-256 verification and live **Recently decided** audit trail |
| `/app/files` | **Files & Reports** | Arc-generated completion reports (`Download .md`) and autonomous workspace artifacts |
| `/app/scheduler` | **Scheduler** | Manage deadlines, dependencies, delayed actions, and scheduled runs |
| `/app/sources` | **Sources** | Uploaded MongoDB sources + connected laptop folders with exact counts and live multi-format file preview |
| `/app/metrics` | **Metrics** | Real-time 10s-polled completion rate, recovery, scheduling accuracy, deadline SLA, and interventions |
| `/app/checks` | **Checks** | Output verification, relevance evaluation, and run quality checks |
| `/app/settings` | **Settings** | Account, Workflows, Agent, **Privacy & Files**, Notifications, **6 live gradient themes**, and **Data & Reset** |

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
