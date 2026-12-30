import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  Bot,
  CalendarRange,
  ClipboardCheck,
  Compass,
  FileText,
  Gauge,
  Menu,
  Play,
  RefreshCw,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { Button, Eyebrow, Logo } from '../components/ui'
import { ThemeToggle } from '../components/ThemeToggle'
import { HeroArt } from '../components/HeroArt'
import { landingStats } from '../lib/data'

const navLinks = [
  { id: 'pillars', label: 'Pillars', to: '#pillars' },
  { id: 'features', label: 'Capabilities', to: '#features' },
  { id: 'workflow', label: 'Workflow', to: '#workflow' },
  { id: 'start', label: 'Preview', to: '#start' },
]

const pillars = [
  {
    index: '01',
    tag: 'Plan',
    title: 'Objective to dependency graph',
    body: 'Describe any high-level objective once. Arc decomposes it into a validated task DAG ordered by dependencies, deadlines, and priority.',
    icon: Compass,
    accent: 'text-primary bg-primary-soft border-primary/20',
  },
  {
    index: '02',
    tag: 'Execute',
    title: 'Independent background workflows',
    body: 'Workers schedule delayed actions, run parallel tasks, monitor execution state, and recover automatically from transient failures.',
    icon: BarChart3,
    accent: 'text-accent-deep bg-accent-soft border-accent/20',
  },
  {
    index: '03',
    tag: 'Supervise',
    title: 'Human-in-the-loop oversight',
    body: 'Every checkpoint persists across interruptions. Sensitive or irreversible actions pause inside Approval Gates with clear rationale.',
    icon: Users,
    accent: 'text-success bg-success-fill border-success/20',
  },
]

const capabilityRows = [
  {
    index: '01',
    tag: 'Graph',
    metric: 'DAG-validated order',
    icon: CalendarRange,
    title: 'Dependency-aware planning',
    body: 'High-level objectives become validated task graphs. Nothing executes before the prerequisite step or input it depends on completes.',
  },
  {
    index: '02',
    tag: 'Workers',
    metric: 'Zero prompt loops',
    icon: Bot,
    title: 'Autonomous background workers',
    body: 'Dedicated agents collect sources, evaluate relevance, synthesize summaries, and execute scheduled tasks without constant prompting.',
  },
  {
    index: '03',
    tag: 'Recovery',
    metric: 'Persistent checkpoints',
    icon: RefreshCw,
    title: 'Resumable checkpoint recovery',
    body: 'Every state transition is persisted. Resume interrupted runs, retry transient failures, and continue from the last verified checkpoint.',
  },
  {
    index: '04',
    tag: 'Oversight',
    metric: 'Human-in-the-loop',
    icon: ShieldCheck,
    title: 'Explicit approval gates',
    body: 'Before sending reports, publishing changes, or modifying deadlines, the agent pauses and waits for your explicit approval.',
  },
  {
    index: '05',
    tag: 'Scheduling',
    metric: 'Dynamic priority',
    icon: Gauge,
    title: 'Adaptive priority re-ranking',
    body: 'When deadlines shift, delays occur, or priorities change, the scheduler rebalances remaining tasks calmly and transparently.',
  },
  {
    index: '06',
    tag: 'Reports',
    metric: 'Completion telemetry',
    icon: ClipboardCheck,
    title: 'Automated completion reports',
    body: 'Track completion rate, recovery success, scheduling accuracy, and human interventions — exported as clean completion reports.',
  },
]

const workflowSteps = [
  { icon: FileText, label: 'Objective', body: 'Define your high-level goal, deadline, and context sources.' },
  { icon: CalendarRange, label: 'Task graph', body: 'Scheduler validates dependencies and prioritizes runs.' },
  { icon: Bot, label: 'Execution', body: 'Background workers execute independent tasks reliably.' },
  { icon: RefreshCw, label: 'Checkpoints', body: 'Interrupted or failed tasks resume from saved state.' },
  { icon: ShieldCheck, label: 'Approval', body: 'Approve sensitive actions and export completion reports.' },
]

export default function Landing() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeNav, setActiveNav] = useState<string>('pillars')
  const [activeCap, setActiveCap] = useState<number>(0)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    document.title = 'Arc — Autonomous Background Task Agent'
  }, [])

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 12)
      const scrollPos = window.scrollY + 180
      for (let i = navLinks.length - 1; i >= 0; i--) {
        const el = document.getElementById(navLinks[i].id)
        if (el && el.offsetTop <= scrollPos) {
          setActiveNav(navLinks[i].id)
          break
        }
      }
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <div className="min-h-dvh bg-surface text-ink">
      {/* ── Nav: Floating frosted pill dock with scroll state ── */}
      <header
        className={`sticky top-0 z-40 border-b transition-[background-color,border-color,box-shadow] duration-200 ${scrolled
            ? 'border-line bg-surface/92 shadow-[0_4px_20px_rgba(16,27,30,0.06)] backdrop-blur-lg'
            : 'border-line/70 bg-surface/80 backdrop-blur-md'
          }`}
      >
        <div className="mx-auto flex h-[70px] max-w-[1260px] items-center justify-between gap-6 px-6">
          <Link to="/" aria-label="Arc home" className="shrink-0">
            <Logo size={30} />
          </Link>

          {/* Centered premium glass pill nav */}
          <nav
            aria-label="Primary"
            className="hidden items-center gap-0.5 rounded-full border border-line bg-surface-elevated/80 p-1 shadow-[0_1px_2px_rgba(16,27,30,0.04)] backdrop-blur-md md:flex"
          >
            {navLinks.map((l) => {
              const isActive = activeNav === l.id
              return (
                <a
                  key={l.id}
                  href={l.to}
                  onClick={() => setActiveNav(l.id)}
                  className={`relative rounded-full px-4 py-1.5 text-[13.5px] font-medium transition-all duration-200 ${isActive
                      ? 'bg-primary-soft text-primary shadow-[0_1px_2px_rgba(13,115,119,0.08)]'
                      : 'text-muted hover:bg-surface-soft/80 hover:text-ink'
                    }`}
                >
                  {l.label}
                </a>
              )
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2.5">
            <ThemeToggle />
            <span className="hidden h-5 w-px bg-line sm:block" aria-hidden="true" />
            <Link
              to="/login"
              className="hidden rounded-full px-3.5 py-2 text-[13.5px] font-medium text-muted transition-colors hover:bg-surface-soft/80 hover:text-ink sm:block"
            >
              Sign in
            </Link>
            <Link to="/register">
              <Button variant="dark" size="sm" className="group h-9.5 gap-1.5 px-4 text-[13.5px]">
                Try Arc
                <ArrowRight
                  size={13.5}
                  className="transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Button>
            </Link>
            <button
              type="button"
              className="inline-flex h-9.5 w-9.5 items-center justify-center rounded-full border border-line bg-surface-elevated text-muted transition-colors hover:text-ink md:hidden"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {menuOpen ? (
          <nav aria-label="Mobile" className="border-t border-line bg-surface px-6 py-4 md:hidden">
            <ul className="space-y-1">
              {navLinks.map((l) => (
                <li key={l.label}>
                  <a
                    href={l.to}
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-control px-3 py-2.5 text-[14.5px] font-medium text-ink hover:bg-surface-soft"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
              <li>
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="block rounded-control px-3 py-2.5 text-[14.5px] font-medium text-ink hover:bg-surface-soft"
                >
                  Sign in
                </Link>
              </li>
            </ul>
          </nav>
        ) : null}
      </header>

      <main>
        {/* ── Hero: Warm parchment + dot grid + editorial serif ── */}
        <section className="relative overflow-hidden border-b border-line bg-surface nn-dot-grid">
          <div className="mx-auto grid max-w-[1260px] items-center gap-8 px-6 pt-14 pb-16 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-10 lg:pt-20 lg:pb-20">
            <div className="nn-enter">
              <Eyebrow>
                <span className="h-1.5 w-1.5 rounded-full bg-primary nn-pulse-soft" aria-hidden="true" />
                PS09 · Autonomous Agent · Local Workspace
              </Eyebrow>

              <h1 className="display mt-6 text-[clamp(2.35rem,5.2vw,4.6rem)] leading-[1.08] text-ink">
                <span className="block sm:whitespace-nowrap">Delegate to</span>
                <span className="block sm:whitespace-nowrap">an agent</span>
                <span className="block sm:whitespace-nowrap">
                  built for <span className="italic text-primary">autonomy.</span>
                </span>
              </h1>

              <p className="mt-6 max-w-[46ch] text-[clamp(1rem,1.35vw,1.14rem)] leading-[1.65] text-muted">
                Arc turns one plain-English objective into a validated task DAG, runs real tools in the
                background with persistent checkpoints, and pauses at SHA-256 approval gates only when it matters.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link to="/register">
                  <Button size="lg" variant="primary">
                    Launch Agent
                    <ArrowRight size={17} aria-hidden="true" />
                  </Button>
                </Link>
                <Link to="/app">
                  <Button size="lg" variant="outline">
                    <Play size={14} fill="currentColor" aria-hidden="true" />
                    Explore Workspace
                  </Button>
                </Link>
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4 border-t border-line pt-6">
                {landingStats.map((s) => (
                  <div key={s.label}>
                    <p className="font-editorial text-[22px] leading-none text-ink">{s.value}</p>
                    <p className="num mt-1 text-[10.5px] uppercase tracking-[0.07em] text-muted">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="nn-enter nn-enter-delay relative min-w-0">
              <HeroArt className="mx-auto h-auto w-full max-w-[600px]" />
            </div>
          </div>
        </section>

        {/* ── Three Pillars (AI Club structure + editorial voice) ─ */}
        <section id="pillars" className="scroll-mt-20 border-b border-line bg-ground py-20 lg:py-24">
          <div className="mx-auto max-w-[1220px] px-6">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="num text-[11px] uppercase tracking-[0.1em] text-primary">Core Architecture</p>
                <h2 className="font-editorial mt-2 text-[clamp(1.9rem,3.6vw,2.75rem)] font-normal leading-[1.08] text-ink">
                  Three pillars of autonomous execution
                </h2>
              </div>
              <p className="max-w-[44ch] text-[14.5px] leading-relaxed text-muted">
                State lives in the system — not inside an endless chat thread. Every pillar is designed for
                multi-day momentum and honest oversight.
              </p>
            </div>

            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {pillars.map((p) => (
                <article
                  key={p.title}
                  className="group flex flex-col rounded-card border border-line bg-surface p-7 transition-all duration-200 hover:border-line-strong hover:shadow-card"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-full border ${p.accent}`}
                      aria-hidden="true"
                    >
                      <p.icon size={18} strokeWidth={1.9} />
                    </span>
                    <span className="num text-[11px] uppercase tracking-[0.1em] text-muted">
                      {p.index} · {p.tag}
                    </span>
                  </div>
                  <h3 className="font-editorial mt-6 text-[23px] font-normal leading-snug text-ink">{p.title}</h3>
                  <p className="mt-3 text-[14.5px] leading-relaxed text-muted">{p.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ── Capabilities: Interactive spotlight + compact 2×3 bento grid (fits in 1 frame) ── */}
        <section id="features" className="scroll-mt-16 border-b border-line bg-surface py-15 lg:py-18">
          <div className="mx-auto max-w-[1260px] px-6">
            <div className="grid gap-11 lg:grid-cols-[minmax(0,375px)_minmax(0,1fr)] lg:items-center lg:gap-14">
              {/* Vertically centered left spotlight column */}
              <div>
                <p className="num text-[11px] uppercase tracking-[0.1em] text-primary">Execution Engine</p>
                <h2 className="font-editorial mt-2 text-[clamp(2rem,3.3vw,2.75rem)] font-normal leading-[1.06] text-ink">
                  What the agent handles while you <span className="italic text-primary">think</span>
                </h2>
                <p className="mt-3 max-w-[38ch] text-[14.5px] leading-relaxed text-muted">
                  Reactive tutors wait for every prompt. Arc coordinates the work in the background so you
                  can spend your energy mastering the material.
                </p>

                {/* Live selected capability spotlight */}
                {(() => {
                  const sel = capabilityRows[activeCap]
                  const SelIcon = sel.icon
                  return (
                    <div className="mt-5 rounded-card border border-line bg-ground p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="num inline-flex items-center gap-2 text-[10.5px] uppercase tracking-[0.08em] text-primary">
                          <span className="h-1.5 w-1.5 rounded-full bg-primary nn-pulse-soft" aria-hidden="true" />
                          {sel.index} · {sel.tag}
                        </span>
                        <span className="num rounded-full border border-line bg-surface px-2.5 py-0.5 text-[10px] text-muted">
                          {sel.metric}
                        </span>
                      </div>
                      <div className="mt-3 flex items-start gap-3">
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
                          <SelIcon size={14} strokeWidth={2} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-ink">{sel.title}</p>
                          <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">{sel.body}</p>
                        </div>
                      </div>
                    </div>
                  )
                })()}

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Link to="/app/runs">
                    <Button variant="dark" size="sm" className="h-10 px-5 text-[13.5px]">
                      Inspect Agent Center
                      <ArrowRight size={14} aria-hidden="true" />
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Balanced 2×3 interactive bento grid */}
              <div className="grid gap-4 sm:grid-cols-2">
                {capabilityRows.map((row, idx) => {
                  const isActive = activeCap === idx
                  return (
                    <button
                      key={row.title}
                      type="button"
                      onMouseEnter={() => setActiveCap(idx)}
                      onFocus={() => setActiveCap(idx)}
                      onClick={() => setActiveCap(idx)}
                      className={`group flex h-full cursor-pointer flex-col rounded-card border p-5 text-left transition-all duration-200 ${
                        isActive
                          ? 'border-primary/45 bg-surface-elevated shadow-[0_6px_24px_color-mix(in_srgb,var(--color-primary)_12%,transparent)]'
                          : 'border-line bg-surface-elevated/70 hover:border-line-strong hover:bg-surface-elevated hover:shadow-card'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors duration-200 ${
                            isActive
                              ? 'border-primary bg-primary text-on-primary'
                              : 'border-line bg-surface text-ink group-hover:border-primary/30 group-hover:bg-primary-soft group-hover:text-primary'
                          }`}
                          aria-hidden="true"
                        >
                          <row.icon size={15.5} strokeWidth={1.9} />
                        </span>
                        <span className="num text-[10.5px] uppercase tracking-[0.09em] text-muted">
                          {row.index} · {row.tag}
                        </span>
                      </div>

                      <h3 className="mt-3.5 text-[15px] font-semibold tracking-[-0.015em] text-ink">
                        {row.title}
                      </h3>
                      <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-muted">{row.body}</p>

                      <div className="mt-3.5 flex items-center justify-between border-t border-line pt-3">
                        <span className="num text-[10.5px] text-muted">{row.metric}</span>
                        <ArrowRight
                          size={13}
                          className={`transition-all duration-200 ${
                            isActive
                              ? 'translate-x-0.5 text-primary opacity-100'
                              : 'text-line-strong opacity-60 group-hover:translate-x-0.5 group-hover:text-primary group-hover:opacity-100'
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ── Workflow: 5-step sequence ───────────────────────── */}
        <section id="workflow" className="scroll-mt-20 bg-ground py-20 lg:py-24">
          <div className="mx-auto max-w-[1220px] px-6">
            <p className="num text-[11px] uppercase tracking-[0.1em] text-primary">How it works</p>
            <h2 className="font-editorial mt-2 max-w-[24ch] text-[clamp(1.9rem,3.4vw,2.65rem)] font-normal leading-[1.08] text-ink">
              One objective in. One verified report out.
            </h2>

            <ol className="mt-12 grid gap-px overflow-hidden rounded-card border border-line bg-line sm:grid-cols-2 lg:grid-cols-5">
              {workflowSteps.map((s, i) => (
                <li key={s.label} className="bg-surface px-6 py-7">
                  <div className="flex items-center justify-between">
                    <span
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-ink text-surface"
                      aria-hidden="true"
                    >
                      <s.icon size={15} strokeWidth={1.9} />
                    </span>
                    <span className="num text-[11.5px] text-muted">{String(i + 1).padStart(2, '0')}</span>
                  </div>
                  <h3 className="font-editorial mt-5 text-[20px] font-normal text-ink">{s.label}</h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{s.body}</p>
                </li>
              ))}
            </ol>

            {/* ── PS09 Example & Evaluation Criteria ─────────── */}
            <div className="mt-10 grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
              <div className="nn-glass-card rounded-card p-6">
                <p className="num text-[11px] uppercase tracking-[0.1em] text-primary">
                  Example Objective · PS09
                </p>
                <h3 className="font-editorial mt-2 text-[22px] font-normal text-ink">
                  “Prepare a weekly research summary.”
                </h3>
                <p className="mt-2.5 text-[14px] leading-relaxed text-muted">
                  Arc decomposes the objective automatically — collecting new papers, evaluating relevance,
                  synthesizing findings, pausing for approval before external send, and generating a completion report.
                </p>
              </div>

              <div className="nn-glass-card rounded-card p-6">
                <p className="num text-[11px] uppercase tracking-[0.1em] text-primary">
                  Evaluation Metrics Tracked
                </p>
                <ul className="mt-3 grid gap-2 text-[13.5px] text-ink sm:grid-cols-2">
                  {[
                    'Autonomous completion rate',
                    'Recovery from interruptions',
                    'Scheduling correctness',
                    'Deadline adherence',
                    'Human interventions',
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ── Real Execution Capabilities Strip ───────────────── */}
        <section className="border-t border-line bg-surface-elevated/60 py-20">
          <div className="mx-auto max-w-[1260px] px-6">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="num text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
                  Inside Arc.
                </p>
                <h2 className="font-editorial mt-2 text-[clamp(2rem,3.6vw,3rem)] font-normal leading-tight text-ink">
                  Built for real execution, not static demos.
                </h2>
              </div>
              <p className="max-w-[42ch] text-[14.5px] leading-relaxed text-muted">
                Five focused hubs — <strong className="font-semibold text-ink">Home</strong>,{' '}
                <strong className="font-semibold text-ink">Command</strong>,{' '}
                <strong className="font-semibold text-ink">Runs</strong>,{' '}
                <strong className="font-semibold text-ink">Approvals</strong>, and{' '}
                <strong className="font-semibold text-ink">Files &amp; Reports</strong>.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  tag: 'Local Engine',
                  title: 'Sandboxed workspace tools',
                  body: 'Reads, writes, and organizes real artifacts inside backend/workspace/ with path-traversal protection and approval-gated deletes.',
                  meta: '6 real tools',
                },
                {
                  tag: 'Whiteboard',
                  title: 'Live Python tracer',
                  body: 'Step through real Python execution via sys.settrace with active line highlights, LIFO call stacks, and heap byte tracking.',
                  meta: '0x1000 heap view',
                },
                {
                  tag: 'Documents',
                  title: 'Styled vector A4 PDFs',
                  body: 'Turns long reports, biographies, and run summaries into clean editorial PDFs with Newsreader typography in one click.',
                  meta: 'Instant export',
                },
                {
                  tag: 'Craft',
                  title: '6 ambient gradient themes',
                  body: 'Teal, Cobalt, Sage, Indigo, Dusk, and Dune — smoothly drifting with full Light & Dark mode harmony and frosted surfaces.',
                  meta: '60fps RGB drift',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="flex flex-col rounded-card border border-line bg-surface p-5 shadow-card transition-colors duration-200 hover:border-primary/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="num rounded-full border border-primary/25 bg-primary-soft px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-primary">
                      {item.tag}
                    </span>
                    <span className="num text-[10.5px] text-muted">{item.meta}</span>
                  </div>
                  <h3 className="mt-4 text-[17px] font-semibold leading-snug text-ink">
                    {item.title}
                  </h3>
                  <p className="mt-2 flex-1 text-[13.5px] leading-relaxed text-muted">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Theme-aware CTA band */}
        <section id="start" className="scroll-mt-20 border-t border-b border-navy-line bg-navy py-24 text-on-navy transition-colors duration-300">
          <div className="mx-auto max-w-[1220px] px-6 text-center">
            <p className="num text-[11px] uppercase tracking-[0.12em] text-primary">Start your next goal</p>
            <h2 className="font-editorial mx-auto mt-3 max-w-[18ch] text-[clamp(2.5rem,5vw,4rem)] font-normal leading-[1.04] text-on-navy">
              Set the deadline. Let the agent <span className="italic text-primary">coordinate.</span>
            </h2>
            <p className="mx-auto mt-5 max-w-[50ch] text-[15.5px] leading-relaxed text-on-navy-muted">
              Assign any objective — like a weekly research summary — let the background agent schedule and recover
              every step, and approve only sensitive actions.
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Link to="/register">
                <Button size="lg" variant="primary">
                  Create Free Account
                  <ArrowRight size={17} aria-hidden="true" />
                </Button>
              </Link>
              <Link to="/app">
                <Button size="lg" variant="onDark">
                  Open Workspace
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* ── Footer ──────────────────────────────────────────── */}
      <footer id="footer" className="scroll-mt-20 border-t border-line bg-ground">
        {/* Top link band with watermark cleanly clipped above the divider */}
        <div className="relative overflow-hidden pt-14 pb-12">
          <div
            className="pointer-events-none absolute inset-x-0 -bottom-3 z-0 flex select-none items-end justify-center"
            aria-hidden="true"
          >
            <p className="display whitespace-nowrap text-center text-[clamp(4.8rem,15vw,13rem)] leading-[0.78] tracking-[-0.045em] text-ink/[0.028]">
              Arc
            </p>
          </div>

          <div className="relative z-10 mx-auto max-w-[1260px] px-6">
            <div className="grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
            <div>
              <Logo size={32} />
              <p className="mt-4 max-w-[34ch] text-[14px] leading-relaxed text-muted">
                An autonomous background task execution agent built to plan, schedule, recover, and carry
                long-running objectives to completion.
              </p>

              <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5">
                <span className="h-2 w-2 rounded-full bg-success nn-pulse-soft" aria-hidden="true" />
                <span className="num text-[11px] uppercase tracking-[0.06em] text-muted">
                  All Systems Operational · v1.2
                </span>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2">
                <Link
                  to="/app"
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[12.5px] font-medium text-ink transition-colors hover:border-primary/40 hover:bg-primary-soft hover:text-primary"
                >
                  Open Workspace
                  <ArrowRight size={12} aria-hidden="true" />
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1.5 text-[12.5px] font-medium text-surface transition-opacity hover:opacity-90"
                >
                  Get Started
                </Link>
              </div>
            </div>

            <div>
              <h3 className="num text-[11px] uppercase tracking-[0.1em] text-muted">Product</h3>
              <ul className="mt-4 space-y-3">
                {[
                  { label: 'Task Scheduler', to: '/app/scheduler' },
                  { label: 'Agent Center', to: '/app/runs' },
                  { label: 'Arc Command', to: '/app/command' },
                  { label: 'Evaluation Metrics', to: '/app/metrics' },
                ].map((l) => (
                  <li key={l.label}>
                    <Link
                      to={l.to}
                      className="group inline-flex items-center gap-1.5 text-[14px] font-medium text-ink/80 transition-colors hover:text-primary"
                    >
                      {l.label}
                      <ArrowRight
                        size={12}
                        className="opacity-0 -translate-x-1 transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="num text-[11px] uppercase tracking-[0.1em] text-muted">Workspace</h3>
              <ul className="mt-4 space-y-3">
                {[
                  { label: 'Dashboard', to: '/app' },
                  { label: 'Metrics', to: '/app/metrics' },
                  { label: 'Sources', to: '/app/sources' },
                  { label: 'Files & Reports', to: '/app/files' },
                ].map((l) => (
                  <li key={l.label}>
                    <Link
                      to={l.to}
                      className="group inline-flex items-center gap-1.5 text-[14px] font-medium text-ink/80 transition-colors hover:text-primary"
                    >
                      {l.label}
                      <ArrowRight
                        size={12}
                        className="opacity-0 -translate-x-1 transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="num text-[11px] uppercase tracking-[0.1em] text-muted">Account</h3>
              <ul className="mt-4 space-y-3">
                {[
                  { label: 'Sign in', to: '/login' },
                  { label: 'Create account', to: '/register' },
                  { label: 'Approvals', to: '/app/approvals' },
                  { label: 'Settings', to: '/app/settings' },
                ].map((l) => (
                  <li key={l.label}>
                    <Link
                      to={l.to}
                      className="group inline-flex items-center gap-1.5 text-[14px] font-medium text-ink/80 transition-colors hover:text-primary"
                    >
                      {l.label}
                      <ArrowRight
                        size={12}
                        className="opacity-0 -translate-x-1 transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          </div>
        </div>

        {/* Clean copyright bar — zero watermark bleed */}
        <div className="border-t border-line bg-ground">
          <div className="mx-auto flex max-w-[1260px] flex-col gap-3 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] text-muted">
              © 2026 <span className="font-medium text-ink">Arc</span> · Learn Smarter. Achieve More.
            </p>
            <span className="num inline-flex w-fit items-center rounded-full border border-line bg-surface px-3 py-1 text-[11px] text-muted">
              Arc. · Autonomous Background Task Agent
            </span>
          </div>
        </div>
      </footer>
    </div>
  )
}
