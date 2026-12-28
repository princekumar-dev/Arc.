---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

# Surface brief — NeuralNest (landing + 13 app screens)

## Scope and visitor mode

Multi-route React app. One Persuade surface (landing/home) and twelve Operate surfaces (login, register, dashboard, study planner, agent control center, AI tutor workspace, document library, assessments, progress analytics, approval center, reports, settings). Shared authenticated shell: persistent left sidebar, top bar with search/notifications/profile, responsive main area.

## Audience, job, action, proof, constraints

- Audience: college/university students running multi-day learning goals; also the demo audience for the PS09 hackathon review.
- Job: get oriented in one glance, run and monitor an autonomous study plan, approve what needs a human, review progress.
- Action: start a goal / approve a pending agent action / read status at a glance without hunting.
- Proof: working screens carrying persisted task state — task queue with real states, checkpoint recovery, approval queue, mastery trends. Synthetic data, labeled.
- Constraints: blue-and-white professional SaaS is pinned; light mode only; no fabricated proof — the stats-strip numbers (10K+ Students, 4.9/5 Rating) come from the user's own reference image and are flagged as placeholder copy to replace; status never by colour alone; keyboard-reachable controls with visible focus.

## Chosen direction and memorable moment

Coinbase design-system analysis (from awesome-design-md-main) translated to NeuralNest's pinned royal blue: white canvas, one scarce action blue, navy shell bands, hairline depth, calm weight-400 Inter display with negative tracking, mono numerals.

Memorable moment: the Agent Control Center's live task queue — Coinbase's asset-row grammar applied to agent work: 32px circular status glyph plate, two-line label, mono numeric columns, hairline dividers, and exactly one row lit royal blue because it is the task running right now.

## Unresolved decisions

- Backend contract, realtime transport, auth strategy (deliberately out of scope this build).
- Whether the stats-strip figures stay or are replaced with real numbers before any public use.

---

## Direction contract

THESIS: An autonomous study agent earns trust by showing its persisted work — so every screen leads with real task state in an editorial, institutional register, refusing the glowing-orb purple AI default.

OWN-WORLD: White canvas `#FFFFFF` over cool soft bands `#F5F8FC`; one royal-blue voltage `#174EA6` reserved for primary actions, active navigation, and the single running-task row; deep navy `#102F68` shell for the sidebar and dark bands; hairline borders `#DFE7F1` with exactly one shadow tier; Inter 400 display at negative tracking, Inter 400/600 body, JetBrains Mono 500 on every number; 16px card radius, 10px buttons/inputs, pill badges, 32px circular glyph plates.

STORY: A visitor reads "Learn Smarter. Achieve More.", watches the agent's plan already working, and starts a goal. Inside, the student scans the queue, approves what needs a human, and leaves certain the agent persists and recovers.

FIRST VIEWPORT: Landing at 1440px — white top nav (logo, Features/Solutions/Pricing/About, theme toggle, royal-blue Get Started pill); two-column hero, left holding "Learn Smarter." / "Achieve More." with "More." in royal blue, the descriptor line, Start Learning and Watch Demo actions; right holding an authored SVG scene of a graduation cap resting on a stacked blue book plinth inside an orbital ring with floating glass icon tiles; a full-width stats strip below (10K+ Students · 4.9/5 Rating · AI Powered · Expert Agents).

FORM: Editorial white-band marketing surface above a dark-navy app shell — the brief-pinned direction, rank 1 of 1 by pin; seed: none (direction user-pinned; concept-seed not run).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
