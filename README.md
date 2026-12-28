<div align="center">

<img src="public/favicon.svg" width="68" height="68" alt="Arc. logo" />

# Arc.

### Autonomous AI Learning Agent — *Learn with an agent built for clarity.*

Turn high-level study goals into dependency-aware task graphs, execute background work with persistent checkpoints, and pause for human approval where it counts.

[![React](https://img.shields.io/badge/React-19-0D7377?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-24598A?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-7-0F1E22?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-2D6A4F?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Version](https://img.shields.io/badge/release-v1.0.0-4C518E?style=flat-square)](https://github.com/princekumar-dev/Arc./releases)

</div>

---

## Overview

Reactive AI tutors wait for every prompt and put the coordination burden on the student. **Arc.** is designed as an **execution agent**:

```text
Objective  →  Validated Task DAG  →  Background Execution  →  Checkpoint Recovery  →  Approval Gate  →  Report
```

Every transition is persisted visually with real task states, adaptive re-ranking, and honest human oversight across all **13 screens**.

---

## Signature Design & Interactions

- **Editorial Typography** — Optical-sized **Newsreader** serif display paired with **Inter Variable** body and **JetBrains Mono** tabular telemetry.
- **4 Live Appearance Palettes** — Switch seamlessly across both light and dark modes (persisted in `localStorage` with zero FOUC):
  - **Verdigris Teal** (`#0D7377` / `#2CC3B9`)
  - **Nordic Cobalt** (`#24598A` / `#6AAEE2`)
  - **Botanical Sage** (`#2D6A4F` / `#5DC192`)
  - **Slate Indigo** (`#4C518E` / `#9BA0E0`)
- **Reversible Organic Fluid Theme Toggle** — Powered by the View Transitions API with a 128-point randomized harmonic wave that pours outward (`light → dark`) and pulls back into the clicked icon (`dark → light`).
- **Animated Interactive Hero DAG** — Live 6-stage state machine (*Planning → Running → Alarm/Retry → Checkpoint → Approval → Complete/Rejected*) synced natively to the active theme with clickable **Approve / Reject** buttons.
- **Collapsible Sidebar & Floating Logo Dock** — Slide the left rail away smoothly to reveal an animated floating **Arc.** logo orb at the bottom-left with a frosted quick-navigation menu.
- **Smooth Glassmorphism Cards** — Subtle diagonal linear-gradient theme washes with crisp specular borders and soft diffused hover glow.

---

## Pages & Features

| Route | Screen | Highlights |
| --- | --- | --- |
| `/` | **Landing** | Frosted pill navbar, live animated DAG hero, 3-pillar architecture, interactive 2×3 bento spotlight, editorial footer |
| `/login` `/register` | **Auth** | Responsive split-screen editorial layout with live theme toggle & form validation |
| `/app` | **Dashboard** | Live agent status banner, KPI cards, dual-series progress chart, next deadline, quick actions |
| `/app/planner` | **Study Planner** | Compact 7-day selector strip, spacious full-width agenda timeline, weekly subject load, inline goal form |
| `/app/agent` | **Agent Center** | Current task progress, checkpoint telemetry, queue breakdown, pause/resume controls, activity log |
| `/app/tutor` | **AI Tutor** | Full-height ChatGPT-style workspace: history sidebar, subject switcher, grounded-note checkboxes, copyable code blocks, fixed bottom composer |
| `/app/documents` | **Documents** | Category filters, search, interactive simulated upload dropzone, extracted topic tags |
| `/app/assessments` | **Assessments** | Featured quiz banner, interactive sample quiz runner with instant feedback, KPI strip, status filters |
| `/app/analytics` | **Analytics** | Weekly target line series, topic mastery bars, score trend, adaptive weak-topic recommendation |
| `/app/approvals` | **Approval Center** | Balanced KPI strip, horizontal agent autonomy control bar, approve/adjust/dismiss cards, audit table |
| `/app/reports` | **Reports** | Weekly digest summary, daily bar chart, goal report exports |
| `/app/settings` | **Settings** | Account, learning, agent autonomy, notifications, **4 live accent palettes**, density, and motion controls |

> **Note:** This is a frontend-only demonstration build. All student records, scores, and agent runs use synthetic in-browser demo data labeled directly in the UI.

---

## Tech Stack

- **Framework:** React 19 + TypeScript 5.9
- **Bundler:** Vite 7
- **Styling:** Tailwind CSS v4 + custom design tokens (`src/styles/app.css`)
- **Routing:** React Router DOM v7
- **Icons:** Lucide React
- **Fonts:** Newsreader (Google Fonts), `@fontsource-variable/inter`, `@fontsource-variable/jetbrains-mono`

---

## Getting Started

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Type-check and build for production
npm run build

# Preview production build
npm run preview
```

---

<div align="center">

Built by **Prince Rathore** · © 2026 **Arc.** — *Learn Smarter. Achieve More.*

</div>
