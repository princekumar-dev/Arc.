import { useEffect, useState } from 'react'
import {
  Bell,
  Bot,
  Database,
  GraduationCap,
  Palette,
  User,
} from 'lucide-react'
import {
  Button,
  Card,
  CardHeader,
  Field,
  PageHeader,
  Pill,
  StatusBadge,
} from '../../components/ui'
import { demoNote, subjects, user } from '../../lib/data'

/* ── Section rail ──────────────────────────────────────────── */

const sections = [
  { id: 'account', label: 'Account', icon: User },
  { id: 'learning', label: 'Workflows', icon: GraduationCap },
  { id: 'agent', label: 'Agent', icon: Bot },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'data', label: 'Data', icon: Database },
] as const

type SectionId = (typeof sections)[number]['id']

/* ── Shared switch row ─────────────────────────────────────── */

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 py-4">
      <div className="min-w-0">
        <p className="text-[14.5px] font-medium text-ink">{label}</p>
        {hint ? <p className="mt-1 max-w-[52ch] text-[13px] text-muted">{hint}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold ${
            checked ? 'bg-success-fill text-success' : 'bg-surface-strong text-muted'
          }`}
        >
          {checked ? 'On' : 'Off'}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={label}
          onClick={() => onChange(!checked)}
          className="rounded-control px-1 py-1"
        >
          <span
            aria-hidden="true"
            className={`relative inline-block h-6 w-11 rounded-full transition-colors duration-150 ${
              checked ? 'bg-primary' : 'bg-line-strong'
            }`}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-[0_1px_2px_rgba(16,47,104,0.3)] transition-all duration-150 ${
                checked ? 'left-[22px]' : 'left-0.5'
              }`}
            />
          </span>
        </button>
      </div>
    </div>
  )
}

/* ── Page ──────────────────────────────────────────────────── */

export default function Settings() {
  useEffect(() => {
    document.title = 'Settings — Arc'
  }, [])

  const [active, setActive] = useState<SectionId>('account')

  type AccentKey = 'teal' | 'cobalt' | 'sage' | 'indigo' | 'dusk' | 'dune'
  const [accentKey, setAccentKey] = useState<AccentKey>(() => {
    try {
      const saved = window.localStorage.getItem('arc-accent')
      if (
        saved === 'cobalt' ||
        saved === 'sage' ||
        saved === 'indigo' ||
        saved === 'dusk' ||
        saved === 'dune'
      ) {
        return saved
      }
    } catch {
      // ignore storage errors
    }
    return 'teal'
  })
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
      ? 'dark'
      : 'light',
  )
  const [density, setDensity] = useState<'comfortable' | 'compact'>('comfortable')
  const [fluidMotion, setFluidMotion] = useState(true)

  const palettes = [
    {
      id: 'teal' as const,
      name: 'Verdigris Teal',
      lightHex: '#0D7377',
      lightEnd: '#2C5F8A',
      darkHex: '#2CC3B9',
      darkEnd: '#68B0E2',
      note: 'Signature mineral teal',
    },
    {
      id: 'cobalt' as const,
      name: 'Nordic Cobalt',
      lightHex: '#24598A',
      lightEnd: '#4A82B5',
      darkHex: '#6AAEE2',
      darkEnd: '#96CAF0',
      note: 'Crisp scholarly blue',
    },
    {
      id: 'sage' as const,
      name: 'Botanical Sage',
      lightHex: '#2D6A4F',
      lightEnd: '#528F77',
      darkHex: '#5DC192',
      darkEnd: '#8FD6B7',
      note: 'Calm deep forest green',
    },
    {
      id: 'indigo' as const,
      name: 'Slate Indigo',
      lightHex: '#4C518E',
      lightEnd: '#7379B8',
      darkHex: '#9BA0E0',
      darkEnd: '#C1C5F0',
      note: 'Understated editorial indigo',
    },
    {
      id: 'dusk' as const,
      name: 'Dusk Mist',
      lightHex: '#7A4F6B',
      lightEnd: '#586A9C',
      darkHex: '#CFA3C0',
      darkEnd: '#96B0E0',
      note: 'Soothing mauve-to-periwinkle',
    },
    {
      id: 'dune' as const,
      name: 'Warm Dune',
      lightHex: '#8C633A',
      lightEnd: '#5C7362',
      darkHex: '#D9B282',
      darkEnd: '#92B59C',
      note: 'Soft sandstone & eucalyptus',
    },
  ]

  function chooseAccent(next: AccentKey) {
    setAccentKey(next)
    if (next === 'teal') {
      document.documentElement.removeAttribute('data-accent')
    } else {
      document.documentElement.setAttribute('data-accent', next)
    }
    try {
      window.localStorage.setItem('arc-accent', next)
    } catch {
      // ignore storage errors
    }
  }

  function chooseThemeMode(next: 'light' | 'dark') {
    setThemeMode(next)
    document.documentElement.classList.toggle('dark', next === 'dark')
    try {
      window.localStorage.setItem('arc-theme', next)
    } catch {
      // ignore storage errors
    }
  }

  function chooseDensity(next: 'comfortable' | 'compact') {
    setDensity(next)
    if (next === 'compact') {
      document.documentElement.setAttribute('data-density', 'compact')
    } else {
      document.documentElement.removeAttribute('data-density')
    }
  }

  // Keep themeMode synced when toggled from topbar
  useEffect(() => {
    const sync = () => {
      setThemeMode(document.documentElement.classList.contains('dark') ? 'dark' : 'light')
    }
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })
    return () => observer.disconnect()
  }, [])

  // Account
  const [saved, setSaved] = useState(false)

  // Learning
  const [focusMode, setFocusMode] = useState(true)

  // Agent
  const [autonomy, setAutonomy] = useState<'supervised' | 'balanced' | 'autonomous'>('balanced')
  const [agentsPaused, setAgentsPaused] = useState(false)

  // Notifications
  const [briefing, setBriefing] = useState(true)
  const [approvalAlerts, setApprovalAlerts] = useState(true)
  const [weeklyReport, setWeeklyReport] = useState(false)

  // Data
  const [resetNote, setResetNote] = useState(false)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Your account, workflow defaults, appearance, and autonomous agent behavior."
        action={<Pill tone="neutral">Frontend demo</Pill>}
      />

      <p className="text-[12.5px] text-muted">{demoNote}</p>

      <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
        {/* ── Section rail ──────────────────────────────────── */}
        <nav aria-label="Settings sections" className="lg:sticky lg:top-[76px] lg:self-start">
          <ul className="flex gap-1 overflow-x-auto rounded-card border border-line bg-surface p-1.5 lg:flex-col lg:overflow-visible">
            {sections.map((s) => {
              const isActive = s.id === active
              return (
                <li key={s.id} className="shrink-0 lg:shrink">
                  <button
                    type="button"
                    aria-current={isActive ? 'true' : undefined}
                    onClick={() => setActive(s.id)}
                    className={`flex w-full items-center gap-2.5 rounded-control border-l-[3px] px-3.5 py-2.5 text-left text-[14px] font-medium transition-colors duration-150 ${
                      isActive
                        ? 'border-l-primary bg-primary-soft text-primary'
                        : 'border-l-transparent text-muted hover:bg-surface-soft hover:text-ink'
                    }`}
                  >
                    <s.icon size={16} aria-hidden="true" />
                    {s.label}
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        {/* ── Panels ────────────────────────────────────────── */}
        <div className="min-w-0">
          {active === 'account' ? (
            <Card>
              <CardHeader
                title="Account"
                subtitle="Name and contact details used across Arc"
              />
              <div className="space-y-5 border-t border-line p-5">
                <div className="flex items-center gap-4">
                  <span
                    className="num inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary text-[17px] font-semibold text-on-primary"
                    aria-hidden="true"
                  >
                    {user.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-ink">{user.fullName}</p>
                    <p className="text-[13.5px] text-muted">
                      {user.level} · member since {user.memberSince}
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Full name"
                    name="fullName"
                    defaultValue={user.fullName}
                    autoComplete="name"
                  />
                  <Field
                    label="Email address"
                    type="email"
                    name="email"
                    defaultValue={user.email}
                    autoComplete="email"
                  />
                  <Field
                    label="Time zone"
                    name="timezone"
                    defaultValue={user.timezone}
                    hint="Session times and reminders use this zone."
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
                  <Button variant="primary" onClick={() => setSaved(true)}>
                    Save changes
                  </Button>
                  {saved ? <Pill tone="success">Changes saved</Pill> : null}
                  <span className="text-[13px] text-muted">
                    Demo build — nothing is written to a server.
                  </span>
                </div>
              </div>
            </Card>
          ) : null}

          {active === 'learning' ? (
            <Card>
              <CardHeader
                title="Workflows"
                subtitle="Objectives, scheduling defaults, retries, and focus windows"
              />
              <div className="space-y-6 border-t border-line p-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Daily study goal (minutes)"
                    type="number"
                    name="goalMinutes"
                    defaultValue={user.dailyMinutes}
                    min={15}
                    max={240}
                    step={5}
                    hint="Between 15 and 240 minutes."
                  />
                  <label className="block">
                    <span className="mb-1.5 block text-[13.5px] font-semibold text-ink">
                      Study reminder time
                    </span>
                    <select
                      name="reminderTime"
                      defaultValue="18:00"
                      className="h-12 w-full rounded-control border border-line bg-surface px-4 text-[15px] text-ink transition-colors duration-150 hover:border-line-strong focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
                    >
                      <option value="07:00">07:00 · morning</option>
                      <option value="13:00">13:00 · midday</option>
                      <option value="18:00">18:00 · evening</option>
                      <option value="21:00">21:00 · night</option>
                    </select>
                    <span className="mt-1.5 block text-[13px] text-muted">
                      Shown in {user.timezone}.
                    </span>
                  </label>
                </div>

                <fieldset>
                  <legend className="mb-2.5 text-[13.5px] font-semibold text-ink">
                    Preferred subjects
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {subjects.map((s) => (
                      <label key={s.id} className="cursor-pointer">
                        <input
                          type="checkbox"
                          name="subjects"
                          value={s.short}
                          defaultChecked={s.short === 'DSA' || s.short === 'ML'}
                          className="peer sr-only"
                        />
                        <span className="inline-flex items-center rounded-full border border-line bg-surface px-3.5 py-2 text-[13.5px] font-medium text-muted transition-colors duration-150 peer-checked:border-primary peer-checked:bg-primary-soft peer-checked:text-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary/30">
                          {s.short}
                        </span>
                      </label>
                    ))}
                  </div>
                  <span className="mt-2 block text-[13px] text-muted">
                    The agent weights new sessions towards these.
                  </span>
                </fieldset>

                <div className="border-t border-line pt-1">
                  <Toggle
                    label="Focus mode"
                    hint="Hides tutor suggestions and non-urgent alerts while a session is running."
                    checked={focusMode}
                    onChange={setFocusMode}
                  />
                </div>
              </div>
            </Card>
          ) : null}

          {active === 'agent' ? (
            <Card>
              <CardHeader
                title="Agent"
                subtitle="How much your agent may do without asking"
              />
              <div className="space-y-6 border-t border-line p-5">
                <fieldset>
                  <legend className="mb-2.5 text-[13.5px] font-semibold text-ink">
                    Autonomy level
                  </legend>
                  <div className="space-y-2.5">
                    {[
                      {
                        value: 'supervised',
                        label: 'Supervised',
                        hint: 'Every change is queued for your approval.',
                      },
                      {
                        value: 'balanced',
                        label: 'Balanced',
                        hint: 'Reversible changes apply; anything risky waits for you.',
                      },
                      {
                        value: 'autonomous',
                        label: 'Autonomous',
                        hint: 'The agent acts first and reports afterwards.',
                      },
                    ].map((o) => (
                      <label
                        key={o.value}
                        className={`flex cursor-pointer items-start gap-3 rounded-control border p-3.5 transition-colors duration-150 ${
                          autonomy === o.value
                            ? 'border-primary bg-primary-soft'
                            : 'border-line bg-surface hover:border-line-strong'
                        }`}
                      >
                        <input
                          type="radio"
                          name="autonomy"
                          value={o.value}
                          checked={autonomy === o.value}
                          onChange={() => setAutonomy(o.value as typeof autonomy)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                        />
                        <span className="min-w-0">
                          <span className="block text-[14.5px] font-medium text-ink">
                            {o.label}
                          </span>
                          <span className="mt-0.5 block text-[13px] text-muted">{o.hint}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <label className="block">
                  <span className="mb-1.5 block text-[13.5px] font-semibold text-ink">
                    Approval threshold
                  </span>
                  <select
                    name="approvalThreshold"
                    defaultValue="external"
                    className="h-12 w-full rounded-control border border-line bg-surface px-4 text-[15px] text-ink transition-colors duration-150 hover:border-line-strong focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
                  >
                    <option value="all">Ask before every change</option>
                    <option value="external">Ask before external or irreversible actions</option>
                    <option value="irreversible">Ask before irreversible actions only</option>
                    <option value="none">Never ask — report afterwards</option>
                  </select>
                  <span className="mt-1.5 block text-[13px] text-muted">
                    Agents ask before changing your schedule.
                  </span>
                </label>

                <div className="flex flex-wrap items-center justify-between gap-4 rounded-control border border-line bg-surface-soft px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="text-[14.5px] font-medium text-ink">Pause all agents</p>
                    <p className="mt-0.5 text-[13px] text-muted">
                      Stops proposals and auto-applied changes across every agent.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={agentsPaused}
                      aria-label="Pause all agents"
                      onClick={() => setAgentsPaused((v) => !v)}
                      className="rounded-control px-1 py-1"
                    >
                      <span
                        aria-hidden="true"
                        className={`relative inline-block h-6 w-11 rounded-full transition-colors duration-150 ${
                          agentsPaused ? 'bg-primary' : 'bg-line-strong'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-[0_1px_2px_rgba(16,47,104,0.3)] transition-all duration-150 ${
                            agentsPaused ? 'left-[22px]' : 'left-0.5'
                          }`}
                        />
                      </span>
                    </button>
                    <StatusBadge status={agentsPaused ? 'paused' : 'running'} />
                  </div>
                </div>
              </div>
            </Card>
          ) : null}

          {active === 'notifications' ? (
            <Card>
              <CardHeader
                title="Notifications"
                subtitle="What reaches you, and what stays in the app"
              />
              <div className="divide-y divide-line border-t border-line px-5">
                <Toggle
                  label="Daily briefing"
                  hint="A short morning summary of the plan, goal progress, and anything waiting."
                  checked={briefing}
                  onChange={setBriefing}
                />
                <Toggle
                  label="Agent needs approval"
                  hint="Alerts when an agent pauses before an irreversible or external action."
                  checked={approvalAlerts}
                  onChange={setApprovalAlerts}
                />
                <Toggle
                  label="Weekly completion report"
                  hint="Automated completion summary and evaluation metrics, delivered every Sunday evening."
                  checked={weeklyReport}
                  onChange={setWeeklyReport}
                />
              </div>
            </Card>
          ) : null}

          {active === 'appearance' ? (
            <Card>
              <CardHeader
                title="Appearance"
                subtitle="Choose your theme mode, accent palette, and workspace density."
              />
              <div className="space-y-6 border-t border-line p-5">
                {/* 1. Theme Mode */}
                <div>
                  <p className="num mb-2.5 text-[11px] uppercase tracking-[0.08em] text-muted">
                    Theme mode
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {([
                      { id: 'light', title: 'Light', desc: 'Crisp porcelain & mist-stone canvas.' },
                      { id: 'dark', title: 'Dark', desc: 'Deep midnight mineral surface.' },
                    ] as const).map((opt) => {
                      const selected = themeMode === opt.id
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => chooseThemeMode(opt.id)}
                          className={`flex cursor-pointer items-center justify-between gap-3 rounded-control border p-4 text-left transition-all ${
                            selected
                              ? 'border-primary bg-primary-soft/60 shadow-[0_1px_2px_rgba(16,27,30,0.04)]'
                              : 'border-line bg-surface-elevated hover:border-line-strong'
                          }`}
                        >
                          <div>
                            <p className="text-[14.5px] font-semibold text-ink">{opt.title}</p>
                            <p className="mt-0.5 text-[12.5px] text-muted">{opt.desc}</p>
                          </div>
                          <span
                            className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                              selected ? 'border-primary bg-primary' : 'border-line-strong'
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* 2. Accent Palette — 6 curated gradient palettes */}
                <div>
                  <p className="num mb-2.5 text-[11px] uppercase tracking-[0.08em] text-muted">
                    Accent palette
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {palettes.map((p) => {
                      const selected = accentKey === p.id
                      const swatchStart = themeMode === 'dark' ? p.darkHex : p.lightHex
                      const swatchEnd = themeMode === 'dark' ? p.darkEnd : p.lightEnd
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => chooseAccent(p.id)}
                          className={`flex cursor-pointer items-center gap-3.5 rounded-control border p-3.5 text-left transition-all ${
                            selected
                              ? 'border-primary bg-primary-soft/60 shadow-[0_1px_2px_rgba(16,27,30,0.04)]'
                              : 'border-line bg-surface-elevated hover:border-line-strong'
                          }`}
                        >
                          <span
                            className="h-10 w-10 shrink-0 rounded-control border border-black/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]"
                            style={{
                              background: `linear-gradient(135deg, ${swatchStart} 0%, ${swatchEnd} 100%)`,
                            }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[14px] font-semibold text-ink">{p.name}</p>
                            <p className="num text-[11.5px] text-muted">{swatchStart}</p>
                            <p className="text-[12px] text-muted">{p.note}</p>
                          </div>
                          {selected ? <Pill tone="blue">Active</Pill> : null}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* 3. Interface Density */}
                <div>
                  <p className="num mb-2.5 text-[11px] uppercase tracking-[0.08em] text-muted">
                    Interface density
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(['comfortable', 'compact'] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => chooseDensity(d)}
                        className={`cursor-pointer rounded-full px-4 py-1.5 text-[13px] font-medium capitalize transition-colors ${
                          density === d
                            ? 'bg-ink text-surface'
                            : 'border border-line bg-surface-elevated text-muted hover:border-line-strong hover:text-ink'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4. Fluid Motion */}
                <div className="border-t border-line pt-2">
                  <Toggle
                    label="Fluid theme wave"
                    hint="Play the organic liquid reveal animation when toggling light and dark mode."
                    checked={fluidMotion}
                    onChange={setFluidMotion}
                  />
                </div>
              </div>
            </Card>
          ) : null}

          {active === 'data' ? (
            <Card>
              <CardHeader title="Data" subtitle="Where the numbers on this page come from" />
              <div className="space-y-4 border-t border-line p-5">
                <p className="text-[12.5px] text-muted">{demoNote}</p>
                <p className="max-w-[70ch] text-[14px] leading-relaxed text-muted">
                  Nothing on this page is sent anywhere — the demo runs entirely in your browser, so
                  resetting only restores the local sample values.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="secondary" onClick={() => setResetNote(true)}>
                    Reset demo data
                  </Button>
                  {resetNote ? <Pill tone="neutral">Demo — nothing to reset</Pill> : null}
                </div>
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  )
}
