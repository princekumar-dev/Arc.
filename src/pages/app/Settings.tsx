import { useEffect, useState } from 'react'
import {
  Bell,
  Bot,
  Database,
  Palette,
  Shuffle,
  User,
  Workflow,
} from 'lucide-react'
import {
  applyAccent,
  dispatchAmbientChange,
  pickRandomAccent,
  type AccentKey as AmbientAccentKey,
  type AmbientSpeed,
} from '../../components/AmbientThemeEngine'
import {
  Button,
  Card,
  CardHeader,
  Field,
  PageHeader,
  Pill,
  StatusBadge,
} from '../../components/ui'
import { useToast } from '../../components/Toast'
import { arcApi } from '../../lib/api'
import { user as fallbackUser } from '../../lib/data'

const workflowCategories = [
  { id: 'research', label: 'Research', defaultChecked: true },
  { id: 'monitoring', label: 'Monitoring', defaultChecked: true },
  { id: 'reporting', label: 'Reporting', defaultChecked: false },
  { id: 'automation', label: 'Automation', defaultChecked: false },
]

/* ── Section rail ──────────────────────────────────────────── */

const sections = [
  { id: 'account', label: 'Account', icon: User },
  { id: 'learning', label: 'Workflows', icon: Workflow },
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

  const toast = useToast()
  const [active, setActive] = useState<SectionId>('account')
  const [profile, setProfile] = useState<{
    fullName: string
    email: string
    initials: string
    timezone: string
    memberSince: string
    level: string
  }>(() => {
    try {
      const raw = JSON.parse(window.localStorage.getItem('arc-user') || 'null')
      if (raw?.fullName) {
        return {
          fullName: raw.fullName,
          email: raw.email || '',
          initials:
            raw.initials ||
            raw.fullName
              .split(/\s+/)
              .slice(0, 2)
              .map((p: string) => p[0]?.toUpperCase() || '')
              .join(''),
          timezone: raw.timezone || 'Asia/Kolkata (GMT+5:30)',
          memberSince: raw.memberSince || 'December 2026',
          level: raw.level || 'Workspace owner',
        }
      }
    } catch {
      // ignore storage errors
    }
    return {
      fullName: fallbackUser.fullName,
      email: fallbackUser.email,
      initials: fallbackUser.initials,
      timezone: fallbackUser.timezone,
      memberSince: fallbackUser.memberSince,
      level: 'Workspace owner',
    }
  })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    arcApi.settings
      .get()
      .then((res) => {
        const u = (res as {
          user?: Partial<typeof profile> & {
            notifications?: {
              briefing?: boolean
              approvalAlerts?: boolean
              weeklyReport?: boolean
              failureAlerts?: boolean
              quietHours?: boolean
            }
          }
        })?.user
        if (u?.fullName) {
          setProfile((prev) => ({
            ...prev,
            fullName: u.fullName || prev.fullName,
            email: u.email || prev.email,
            initials: u.initials || prev.initials,
            timezone: u.timezone || prev.timezone,
            memberSince: u.memberSince || prev.memberSince,
            level: 'Workspace owner',
          }))
        }
        if (u?.notifications) {
          if (typeof u.notifications.briefing === 'boolean') setBriefing(u.notifications.briefing)
          if (typeof u.notifications.approvalAlerts === 'boolean') {
            setApprovalAlerts(u.notifications.approvalAlerts)
          }
          if (typeof u.notifications.weeklyReport === 'boolean') {
            setWeeklyReport(u.notifications.weeklyReport)
          }
          if (typeof u.notifications.failureAlerts === 'boolean') {
            setFailureAlerts(u.notifications.failureAlerts)
          }
          if (typeof u.notifications.quietHours === 'boolean') {
            setQuietHours(u.notifications.quietHours)
          }
        }
      })
      .catch(() => {
        // silent fallback
      })
  }, [])

  async function saveAccount() {
    setSaving(true)
    try {
      const nextInitials = profile.fullName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || '')
        .join('') || profile.initials
      const res = (await arcApi.settings.update({
        fullName: profile.fullName.trim(),
        timezone: profile.timezone.trim(),
      })) as { user?: Record<string, unknown> }
      const updated = {
        ...profile,
        initials: nextInitials,
        ...(res?.user || {}),
      }
      setProfile((prev) => ({ ...prev, initials: nextInitials }))
      try {
        window.localStorage.setItem('arc-user', JSON.stringify(updated))
      } catch {
        // ignore storage errors
      }
      setSaved(true)
      toast.success({ title: 'Changes saved', message: 'Your account settings were updated in MongoDB.' })
    } catch (err) {
      toast.error({
        title: 'Save failed',
        message: err instanceof Error ? err.message : 'Could not save account settings.',
      })
    } finally {
      setSaving(false)
    }
  }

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
  const [density, setDensity] = useState<'comfortable' | 'compact'>(() => {
    try {
      return window.localStorage.getItem('arc-density') === 'compact' ? 'compact' : 'comfortable'
    } catch {
      return 'comfortable'
    }
  })
  const [radius, setRadius] = useState<'crisp' | 'rounded' | 'soft'>(() => {
    try {
      const saved = window.localStorage.getItem('arc-radius')
      if (saved === 'crisp' || saved === 'soft') return saved
    } catch {
      // ignore storage errors
    }
    return 'rounded'
  })
  const [surfaceStyle, setSurfaceStyle] = useState<'glass' | 'solid'>(() => {
    try {
      return window.localStorage.getItem('arc-surface') === 'solid' ? 'solid' : 'glass'
    } catch {
      return 'glass'
    }
  })
  const [fontScale, setFontScale] = useState<'compact' | 'standard' | 'large'>(() => {
    try {
      const saved = window.localStorage.getItem('arc-font-scale')
      if (saved === 'compact' || saved === 'large') return saved
    } catch {
      // ignore storage errors
    }
    return 'standard'
  })
  const [fluidMotion, setFluidMotion] = useState(true)

  function chooseRadius(next: 'crisp' | 'rounded' | 'soft') {
    setRadius(next)
    if (next === 'rounded') document.documentElement.removeAttribute('data-radius')
    else document.documentElement.setAttribute('data-radius', next)
    try {
      window.localStorage.setItem('arc-radius', next)
    } catch {
      // ignore storage errors
    }
  }

  function chooseSurface(next: 'glass' | 'solid') {
    setSurfaceStyle(next)
    if (next === 'glass') document.documentElement.removeAttribute('data-surface')
    else document.documentElement.setAttribute('data-surface', next)
    try {
      window.localStorage.setItem('arc-surface', next)
    } catch {
      // ignore storage errors
    }
  }

  function chooseFontScale(next: 'compact' | 'standard' | 'large') {
    setFontScale(next)
    if (next === 'standard') document.documentElement.removeAttribute('data-font-scale')
    else document.documentElement.setAttribute('data-font-scale', next)
    try {
      window.localStorage.setItem('arc-font-scale', next)
    } catch {
      // ignore storage errors
    }
  }

  const [ambientOn, setAmbientOn] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('arc-ambient') === 'on'
    } catch {
      return false
    }
  })
  const [ambientSpeed, setAmbientSpeed] = useState<AmbientSpeed>(() => {
    try {
      const saved = window.localStorage.getItem('arc-ambient-speed')
      if (saved === 'calm' || saved === 'lively') return saved
    } catch {
      // ignore storage errors
    }
    return 'smooth'
  })
  const [backdropStyle, setBackdropStyle] = useState<'aura' | 'dots' | 'minimal'>(() => {
    try {
      const saved = window.localStorage.getItem('arc-backdrop')
      if (saved === 'dots' || saved === 'minimal') return saved
    } catch {
      // ignore storage errors
    }
    return 'aura'
  })
  const [borderContrast, setBorderContrast] = useState<'subtle' | 'crisp'>(() => {
    try {
      return window.localStorage.getItem('arc-border') === 'crisp' ? 'crisp' : 'subtle'
    } catch {
      return 'subtle'
    }
  })

  function toggleAmbient(next: boolean) {
    setAmbientOn(next)
    try {
      window.localStorage.setItem('arc-ambient', next ? 'on' : 'off')
    } catch {
      // ignore storage errors
    }
    dispatchAmbientChange()
    toast.info({
      title: next ? 'Gradient drift enabled' : 'Gradient drift paused',
      message: next
        ? 'Smoothly cycling across all 6 Arc themes (logo, badges, buttons & cards).'
        : 'Locked to your selected accent palette.',
    })
  }

  function chooseAmbientSpeed(next: AmbientSpeed) {
    setAmbientSpeed(next)
    try {
      window.localStorage.setItem('arc-ambient-speed', next)
    } catch {
      // ignore storage errors
    }
    dispatchAmbientChange()
  }

  function shuffleThemeNow() {
    const next = pickRandomAccent(accentKey as AmbientAccentKey)
    setAccentKey(next)
    applyAccent(next, true)
    const found = palettes.find((p) => p.id === next)
    toast.success({
      title: `Switched to ${found?.name ?? next}`,
      message: found?.note ?? 'Random soothing gradient applied.',
    })
  }

  function chooseBackdrop(next: 'aura' | 'dots' | 'minimal') {
    setBackdropStyle(next)
    if (next === 'aura') document.documentElement.removeAttribute('data-backdrop')
    else document.documentElement.setAttribute('data-backdrop', next)
    try {
      window.localStorage.setItem('arc-backdrop', next)
    } catch {
      // ignore storage errors
    }
  }

  function chooseBorderContrast(next: 'subtle' | 'crisp') {
    setBorderContrast(next)
    if (next === 'subtle') document.documentElement.removeAttribute('data-border')
    else document.documentElement.setAttribute('data-border', next)
    try {
      window.localStorage.setItem('arc-border', next)
    } catch {
      // ignore storage errors
    }
  }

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
  const [failureAlerts, setFailureAlerts] = useState(true)
  const [quietHours, setQuietHours] = useState(false)

  function updateNotification(
    key: 'briefing' | 'approvalAlerts' | 'weeklyReport' | 'failureAlerts' | 'quietHours',
    next: boolean,
  ) {
    const nextState = {
      briefing,
      approvalAlerts,
      weeklyReport,
      failureAlerts,
      quietHours,
      [key]: next,
    }
    if (key === 'briefing') setBriefing(next)
    if (key === 'approvalAlerts') setApprovalAlerts(next)
    if (key === 'weeklyReport') setWeeklyReport(next)
    if (key === 'failureAlerts') setFailureAlerts(next)
    if (key === 'quietHours') setQuietHours(next)

    void arcApi.settings
      .update({ notifications: nextState })
      .then(() => {
        toast.success({ title: 'Notification saved', message: 'Preference synced to MongoDB.' })
      })
      .catch(() => {
        toast.error({ title: 'Save failed', message: 'Could not update notification preference.' })
      })
  }

  // Data
  const [resetNote, setResetNote] = useState(false)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Your account, workflow defaults, appearance, and autonomous agent behavior."
      />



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
                    {profile.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-ink">{profile.fullName}</p>
                    <p className="text-[13.5px] text-muted">
                      Member since {profile.memberSince}
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Full name"
                    name="fullName"
                    value={profile.fullName}
                    onChange={(e) => {
                      setSaved(false)
                      setProfile((prev) => ({ ...prev, fullName: e.target.value }))
                    }}
                    autoComplete="name"
                  />
                  <Field
                    label="Email address"
                    type="email"
                    name="email"
                    value={profile.email}
                    disabled
                    autoComplete="email"
                  />
                  <Field
                    label="Time zone"
                    name="timezone"
                    value={profile.timezone}
                    onChange={(e) => {
                      setSaved(false)
                      setProfile((prev) => ({ ...prev, timezone: e.target.value }))
                    }}
                    hint="Scheduled tasks and reminders use this zone."
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
                  <Button variant="primary" disabled={saving} onClick={() => void saveAccount()}>
                    {saving ? 'Saving…' : 'Save changes'}
                  </Button>
                  {saved ? <Pill tone="success">Saved to MongoDB</Pill> : null}
                  <span className="text-[13px] text-muted">
                    Changes are persisted to your account preferences.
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
                    label="Daily execution budget (minutes)"
                    type="number"
                    name="goalMinutes"
                    defaultValue={fallbackUser.dailyMinutes}
                    min={15}
                    max={240}
                    step={5}
                    hint="Between 15 and 240 minutes."
                  />
                  <label className="block">
                    <span className="mb-1.5 block text-[13.5px] font-semibold text-ink">
                      Default schedule window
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
                      Shown in {profile.timezone}.
                    </span>
                  </label>
                </div>

                <fieldset>
                  <legend className="mb-2.5 text-[13.5px] font-semibold text-ink">
                    Default workflow categories
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {workflowCategories.map((c) => (
                      <label key={c.id} className="cursor-pointer">
                        <input
                          type="checkbox"
                          name="categories"
                          value={c.id}
                          defaultChecked={c.defaultChecked}
                          className="peer sr-only"
                        />
                        <span className="inline-flex items-center rounded-full border border-line bg-surface px-3.5 py-2 text-[13.5px] font-medium text-muted transition-colors duration-150 peer-checked:border-primary peer-checked:bg-primary-soft peer-checked:text-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary/30">
                          {c.label}
                        </span>
                      </label>
                    ))}
                  </div>
                  <span className="mt-2 block text-[13px] text-muted">
                    The scheduler prioritizes these categories when queuing new objectives.
                  </span>
                </fieldset>

                <div className="border-t border-line pt-1">
                  <Toggle
                    label="Focus mode"
                    hint="Suppresses non-urgent alerts while background runs execute."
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
                subtitle="Control alerts, failure monitoring, quiet hours, and automated digests."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      toast.info({
                        title: 'Test notification',
                        message: 'Alerts are working — approval gates and failure alerts will appear like this.',
                      })
                    }
                  >
                    Send test alert
                  </Button>
                }
              />
              <div className="divide-y divide-line border-t border-line px-5">
                <Toggle
                  label="Daily briefing"
                  hint="A short morning summary of the schedule, objective progress, and anything waiting."
                  checked={briefing}
                  onChange={(v) => updateNotification('briefing', v)}
                />
                <Toggle
                  label="Agent needs approval"
                  hint="Alerts when an agent pauses before an irreversible or external action."
                  checked={approvalAlerts}
                  onChange={(v) => updateNotification('approvalAlerts', v)}
                />
                <Toggle
                  label="Failure & retry alerts"
                  hint="Notifies when a background task hits a transient error or recovers from a checkpoint."
                  checked={failureAlerts}
                  onChange={(v) => updateNotification('failureAlerts', v)}
                />
                <Toggle
                  label="Weekly completion report"
                  hint="Automated completion summary and evaluation metrics, delivered every Sunday evening."
                  checked={weeklyReport}
                  onChange={(v) => updateNotification('weeklyReport', v)}
                />
                <Toggle
                  label="Quiet hours (22:00 – 07:00)"
                  hint="Suppress non-urgent notifications overnight. Critical approval gates still reach you."
                  checked={quietHours}
                  onChange={(v) => updateNotification('quietHours', v)}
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

                {/* 3. Premium 2×2 Workspace Tuning Grid */}
                <div>
                  <div className="mb-3 flex items-baseline justify-between gap-2">
                    <p className="num text-[11px] uppercase tracking-[0.08em] text-muted">
                      Interface tuning
                    </p>
                    <p className="num text-[11px] text-primary">
                      Live preview · Auto-saved
                    </p>
                  </div>

                  <div className="grid gap-3.5 md:grid-cols-2">
                    {/* Density */}
                    <div className="flex flex-col justify-between gap-3.5 rounded-control border border-line bg-surface-soft/40 p-4 transition-colors hover:border-line-strong">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[14px] font-semibold text-ink">Interface density</p>
                          <p className="mt-0.5 text-[12px] text-muted">
                            Balance breathing room vs. information per screen.
                          </p>
                        </div>
                        <span className="num shrink-0 rounded-full border border-primary/20 bg-primary-soft px-2.5 py-0.5 text-[10.5px] font-semibold capitalize text-primary">
                          {density}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1 rounded-control border border-line bg-surface-strong/50 p-1">
                        {([
                          { id: 'comfortable', label: 'Comfortable', gap: 'gap-1.5' },
                          { id: 'compact', label: 'Compact', gap: 'gap-0.5' },
                        ] as const).map((d) => {
                          const selected = density === d.id
                          return (
                            <button
                              key={d.id}
                              type="button"
                              onClick={() => chooseDensity(d.id)}
                              className={`flex cursor-pointer items-center justify-center gap-2 rounded-[calc(var(--radius-control)-3px)] px-3 py-2 text-[12.5px] font-semibold transition-all duration-200 ${
                                selected
                                  ? 'bg-primary text-on-primary shadow-[0_2px_8px_color-mix(in_srgb,var(--color-primary)_30%,transparent)]'
                                  : 'text-muted hover:bg-surface-elevated/70 hover:text-ink'
                              }`}
                            >
                              <span className={`inline-flex flex-col ${d.gap}`} aria-hidden="true">
                                <span className={`h-[2px] w-3 rounded-full ${selected ? 'bg-on-primary' : 'bg-muted/70'}`} />
                                <span className={`h-[2px] w-2 rounded-full ${selected ? 'bg-on-primary/80' : 'bg-muted/50'}`} />
                              </span>
                              {d.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Corner Style */}
                    <div className="flex flex-col justify-between gap-3.5 rounded-control border border-line bg-surface-soft/40 p-4 transition-colors hover:border-line-strong">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[14px] font-semibold text-ink">Corner style</p>
                          <p className="mt-0.5 text-[12px] text-muted">
                            Tune border curvature on cards, inputs, and buttons.
                          </p>
                        </div>
                        <span className="num shrink-0 rounded-full border border-primary/20 bg-primary-soft px-2.5 py-0.5 text-[10.5px] font-semibold capitalize text-primary">
                          {radius === 'crisp' ? '10px' : radius === 'rounded' ? '16px' : '22px'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-1 rounded-control border border-line bg-surface-strong/50 p-1">
                        {([
                          { id: 'crisp', label: 'Crisp', rClass: 'rounded-[3px]' },
                          { id: 'rounded', label: 'Rounded', rClass: 'rounded-[6px]' },
                          { id: 'soft', label: 'Soft', rClass: 'rounded-full' },
                        ] as const).map((r) => {
                          const selected = radius === r.id
                          return (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => chooseRadius(r.id)}
                              className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-[calc(var(--radius-control)-3px)] px-2.5 py-2 text-[12.5px] font-semibold transition-all duration-200 ${
                                selected
                                  ? 'bg-primary text-on-primary shadow-[0_2px_8px_color-mix(in_srgb,var(--color-primary)_30%,transparent)]'
                                  : 'text-muted hover:bg-surface-elevated/70 hover:text-ink'
                              }`}
                            >
                              <span
                                className={`h-3 w-3 shrink-0 border-[1.75px] ${r.rClass} ${
                                  selected ? 'border-on-primary' : 'border-muted/75'
                                }`}
                                aria-hidden="true"
                              />
                              {r.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Card Surface */}
                    <div className="flex flex-col justify-between gap-3.5 rounded-control border border-line bg-surface-soft/40 p-4 transition-colors hover:border-line-strong">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[14px] font-semibold text-ink">Card surface</p>
                          <p className="mt-0.5 text-[12px] text-muted">
                            Switch between tinted frosted glass and flat solid cards.
                          </p>
                        </div>
                        <span className="num shrink-0 rounded-full border border-primary/20 bg-primary-soft px-2.5 py-0.5 text-[10.5px] font-semibold capitalize text-primary">
                          {surfaceStyle === 'glass' ? 'Glass' : 'Flat'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1 rounded-control border border-line bg-surface-strong/50 p-1">
                        {([
                          { id: 'glass', label: 'Frosted glass', swatch: 'bg-gradient-to-br from-primary/35 via-surface-elevated/70 to-accent/30 backdrop-blur-sm' },
                          { id: 'solid', label: 'Solid flat', swatch: 'bg-surface-elevated' },
                        ] as const).map((s) => {
                          const selected = surfaceStyle === s.id
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => chooseSurface(s.id)}
                              className={`flex cursor-pointer items-center justify-center gap-2 rounded-[calc(var(--radius-control)-3px)] px-3 py-2 text-[12.5px] font-semibold transition-all duration-200 ${
                                selected
                                  ? 'bg-primary text-on-primary shadow-[0_2px_8px_color-mix(in_srgb,var(--color-primary)_30%,transparent)]'
                                  : 'text-muted hover:bg-surface-elevated/70 hover:text-ink'
                              }`}
                            >
                              <span
                                className={`h-3.5 w-3.5 shrink-0 rounded-[4px] border ${
                                  selected ? 'border-on-primary/50' : 'border-line-strong'
                                } ${s.swatch}`}
                                aria-hidden="true"
                              />
                              {s.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Text Size */}
                    <div className="flex flex-col justify-between gap-3.5 rounded-control border border-line bg-surface-soft/40 p-4 transition-colors hover:border-line-strong">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[14px] font-semibold text-ink">Text size</p>
                          <p className="mt-0.5 text-[12px] text-muted">
                            Scale interface typography smoothly across every page.
                          </p>
                        </div>
                        <span className="num shrink-0 rounded-full border border-primary/20 bg-primary-soft px-2.5 py-0.5 text-[10.5px] font-semibold text-primary">
                          {fontScale === 'compact' ? '94%' : fontScale === 'standard' ? '100%' : '106%'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-1 rounded-control border border-line bg-surface-strong/50 p-1">
                        {([
                          { id: 'compact', label: 'Compact', glyph: 'text-[11px]' },
                          { id: 'standard', label: 'Standard', glyph: 'text-[13px]' },
                          { id: 'large', label: 'Large', glyph: 'text-[15px]' },
                        ] as const).map((f) => {
                          const selected = fontScale === f.id
                          return (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => chooseFontScale(f.id)}
                              className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-[calc(var(--radius-control)-3px)] px-2.5 py-2 text-[12.5px] font-semibold transition-all duration-200 ${
                                selected
                                  ? 'bg-primary text-on-primary shadow-[0_2px_8px_color-mix(in_srgb,var(--color-primary)_30%,transparent)]'
                                  : 'text-muted hover:bg-surface-elevated/70 hover:text-ink'
                              }`}
                            >
                              <span className={`font-editorial leading-none ${f.glyph}`} aria-hidden="true">
                                Aa
                              </span>
                              {f.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Backdrop Style */}
                    <div className="flex flex-col justify-between gap-3.5 rounded-control border border-line bg-surface-soft/40 p-4 transition-colors hover:border-line-strong">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[14px] font-semibold text-ink">Backdrop style</p>
                          <p className="mt-0.5 text-[12px] text-muted">
                            Layer a soft ambient aura, dot matrix, or clean flat canvas.
                          </p>
                        </div>
                        <span className="num shrink-0 rounded-full border border-primary/20 bg-primary-soft px-2.5 py-0.5 text-[10.5px] font-semibold capitalize text-primary">
                          {backdropStyle}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-1 rounded-control border border-line bg-surface-strong/50 p-1">
                        {([
                          { id: 'aura', label: 'Aura' },
                          { id: 'dots', label: 'Dot grid' },
                          { id: 'minimal', label: 'Minimal' },
                        ] as const).map((b) => {
                          const selected = backdropStyle === b.id
                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => chooseBackdrop(b.id)}
                              className={`flex cursor-pointer items-center justify-center rounded-[calc(var(--radius-control)-3px)] px-2.5 py-2 text-[12.5px] font-semibold transition-all duration-200 ${
                                selected
                                  ? 'bg-primary text-on-primary shadow-[0_2px_8px_color-mix(in_srgb,var(--color-primary)_30%,transparent)]'
                                  : 'text-muted hover:bg-surface-elevated/70 hover:text-ink'
                              }`}
                            >
                              {b.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Border Contrast */}
                    <div className="flex flex-col justify-between gap-3.5 rounded-control border border-line bg-surface-soft/40 p-4 transition-colors hover:border-line-strong">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[14px] font-semibold text-ink">Border contrast</p>
                          <p className="mt-0.5 text-[12px] text-muted">
                            Choose delicate whisper hairlines or sharper architectural edges.
                          </p>
                        </div>
                        <span className="num shrink-0 rounded-full border border-primary/20 bg-primary-soft px-2.5 py-0.5 text-[10.5px] font-semibold capitalize text-primary">
                          {borderContrast}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1 rounded-control border border-line bg-surface-strong/50 p-1">
                        {([
                          { id: 'subtle', label: 'Subtle' },
                          { id: 'crisp', label: 'Crisp' },
                        ] as const).map((c) => {
                          const selected = borderContrast === c.id
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => chooseBorderContrast(c.id)}
                              className={`flex cursor-pointer items-center justify-center rounded-[calc(var(--radius-control)-3px)] px-3 py-2 text-[12.5px] font-semibold transition-all duration-200 ${
                                selected
                                  ? 'bg-primary text-on-primary shadow-[0_2px_8px_color-mix(in_srgb,var(--color-primary)_30%,transparent)]'
                                  : 'text-muted hover:bg-surface-elevated/70 hover:text-ink'
                              }`}
                            >
                              {c.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4. Random Ambient Gradient Drift (All 6 Themes) */}
                <div className="overflow-hidden rounded-control border border-line bg-surface-soft/45">
                  <div className="arc-flow-bar h-1.5 w-full" aria-hidden="true" />
                  <div className="p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[14.5px] font-semibold text-ink">
                            Random gradient theme drift
                          </p>
                          <span
                            className={`num rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] ${
                              ambientOn
                                ? 'bg-success-fill text-success'
                                : 'bg-surface-strong text-muted'
                            }`}
                          >
                            {ambientOn ? 'Flowing · 6 themes' : 'Static'}
                          </span>
                        </div>
                        <p className="mt-1 max-w-[56ch] text-[12.5px] text-muted">
                          Gradually cycles the entire app — logo dot, badges, buttons, borders, and glass
                          washes — through all 6 curated palettes with smooth cross-fades.
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={shuffleThemeNow}
                        >
                          <Shuffle size={14} aria-hidden="true" />
                          Shuffle now
                        </Button>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={ambientOn}
                          aria-label="Random gradient theme drift"
                          onClick={() => toggleAmbient(!ambientOn)}
                          className="rounded-control px-1 py-1"
                        >
                          <span
                            aria-hidden="true"
                            className={`relative inline-block h-6 w-11 rounded-full transition-colors duration-150 ${
                              ambientOn ? 'bg-primary' : 'bg-line-strong'
                            }`}
                          >
                            <span
                              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-[0_1px_2px_rgba(16,47,104,0.3)] transition-all duration-150 ${
                                ambientOn ? 'left-[22px]' : 'left-0.5'
                              }`}
                            />
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5">
                      <span className="num text-[11px] uppercase tracking-[0.08em] text-muted">
                        Drift pace
                      </span>
                      <div className="grid grid-cols-3 gap-1 rounded-control border border-line bg-surface-strong/50 p-1">
                        {([
                          { id: 'calm', label: 'Calm (9s)' },
                          { id: 'smooth', label: 'Smooth (5s)' },
                          { id: 'lively', label: 'Lively (3s)' },
                        ] as const).map((sp) => {
                          const selected = ambientSpeed === sp.id
                          return (
                            <button
                              key={sp.id}
                              type="button"
                              onClick={() => chooseAmbientSpeed(sp.id)}
                              className={`cursor-pointer rounded-[calc(var(--radius-control)-3px)] px-3 py-1.5 text-[12px] font-semibold transition-all duration-200 ${
                                selected
                                  ? 'bg-primary text-on-primary shadow-[0_2px_8px_color-mix(in_srgb,var(--color-primary)_30%,transparent)]'
                                  : 'text-muted hover:bg-surface-elevated/70 hover:text-ink'
                              }`}
                            >
                              {sp.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 7. Fluid Motion */}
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
              <CardHeader title="Data & Appearance" subtitle="Workspace persistence and local display preferences" />
              <div className="space-y-4 border-t border-line p-5">
                <p className="max-w-[70ch] text-[14px] leading-relaxed text-muted">
                  Account, objectives, execution state, approvals, and reports are stored in your MongoDB Atlas
                  workspace. Local theme and display tuning preferences are saved in this browser.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      chooseRadius('rounded')
                      chooseSurface('glass')
                      chooseFontScale('standard')
                      chooseDensity('comfortable')
                      chooseBackdrop('aura')
                      chooseBorderContrast('subtle')
                      toggleAmbient(false)
                      setResetNote(true)
                      toast.info({
                        title: 'Appearance reset',
                        message: 'Display tuning restored to defaults.',
                      })
                    }}
                  >
                    Reset display tuning
                  </Button>
                  {resetNote ? <Pill tone="success">Defaults restored</Pill> : null}
                </div>
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  )
}
