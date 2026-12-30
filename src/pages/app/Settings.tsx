import { useEffect, useState } from 'react'
import {
  Bell,
  Bot,
  Database,
  FolderOpen,
  Lock,
  Palette,
  RefreshCw,
  ShieldCheck,
  Shuffle,
  Trash2,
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
  { id: 'privacy', label: 'Privacy & Files', icon: ShieldCheck },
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
  const [dataStats, setDataStats] = useState<{
    goals: number
    threads: number
    reports: number
    approvals: number
    decisions: number
    documents: number
  } | null>(null)
  const [clearingScope, setClearingScope] = useState<string | null>(null)
  const [confirmClearAll, setConfirmClearAll] = useState(false)

  function refreshDataStats() {
    arcApi.settings
      .dataStats()
      .then((res) => setDataStats(res))
      .catch(() => {})
  }

  useEffect(() => {
    refreshDataStats()
  }, [])

  async function handleClearData(
    scope: 'chats' | 'goals' | 'reports' | 'approvals' | 'sources' | 'all',
    label: string,
  ) {
    setClearingScope(scope)
    try {
      await arcApi.settings.clearData(scope)
      setConfirmClearAll(false)
      refreshDataStats()
      toast.success({
        title: `${label} cleared`,
        message: 'Removed cleanly from your MongoDB Atlas workspace.',
      })
    } catch (err) {
      toast.error({
        title: 'Clear failed',
        message: err instanceof Error ? err.message : 'Could not clear workspace data.',
      })
    } finally {
      setClearingScope(null)
    }
  }
  const [privacyBusy, setPrivacyBusy] = useState(false)
  const [localAccess, setLocalAccess] = useState<{
    status: 'unset' | 'granted' | 'denied'
    autoLearn: boolean
    folders: {
      downloads: boolean
      documents: boolean
      desktop: boolean
      pictures: boolean
      videos: boolean
      music: boolean
    }
    consentAt: string | null
    lastLearnedAt: string | null
    learnedSummary: string
    learnedCount: number
  }>({
    status: 'unset',
    autoLearn: true,
    folders: {
      downloads: true,
      documents: true,
      desktop: false,
      pictures: false,
      videos: false,
      music: false,
    },
    consentAt: null,
    lastLearnedAt: null,
    learnedSummary: '',
    learnedCount: 0,
  })

  useEffect(() => {
    arcApi.arcTools
      .privacy()
      .then((res) => {
        if (res?.localAccess) setLocalAccess(res.localAccess)
      })
      .catch(() => {})
  }, [])

  async function savePrivacy(patch: {
    status?: 'unset' | 'granted' | 'denied'
    autoLearn?: boolean
    folders?: Partial<{
      downloads: boolean
      documents: boolean
      desktop: boolean
      pictures: boolean
      videos: boolean
      music: boolean
    }>
  }) {
    setPrivacyBusy(true)
    try {
      const res = await arcApi.arcTools.updatePrivacy(patch)
      if (res?.localAccess) setLocalAccess(res.localAccess)
      toast.success({
        title: 'Privacy updated',
        message:
          patch.status === 'granted'
            ? 'Local folder access granted and indexed.'
            : patch.status === 'denied'
              ? 'Laptop folder access revoked — learned index cleared.'
              : 'Your local file preferences were saved.',
      })
    } catch (err) {
      toast.error({
        title: 'Update failed',
        message: err instanceof Error ? err.message : 'Could not update privacy settings.',
      })
    } finally {
      setPrivacyBusy(false)
    }
  }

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
    document.documentElement.setAttribute('data-backdrop', next)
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

          {active === 'privacy' ? (
            <Card>
              <CardHeader
                title="Local Files & Privacy"
                subtitle="Control whether Arc may read and learn from your laptop folders"
                action={
                  <Pill
                    tone={
                      localAccess.status === 'granted'
                        ? 'success'
                        : localAccess.status === 'denied'
                          ? 'neutral'
                          : 'warning'
                    }
                  >
                    {localAccess.status === 'granted'
                      ? 'Allowed'
                      : localAccess.status === 'denied'
                        ? 'Workspace only'
                        : 'Needs decision'}
                  </Pill>
                }
              />
              <div className="divide-y divide-line border-t border-line px-5">
                <Toggle
                  label="Allow Arc to learn from laptop files"
                  hint="Grants read-only access to the folders selected below so Arc can answer questions using your real files. Revoking clears the learned index immediately."
                  checked={localAccess.status === 'granted'}
                  onChange={(next) =>
                    void savePrivacy({ status: next ? 'granted' : 'denied' })
                  }
                />

                <Toggle
                  label="Auto-learn context from allowed folders"
                  hint="Automatically keeps a compact index of filenames, folders, and short text snippets from allowed directories."
                  checked={localAccess.autoLearn}
                  onChange={(next) => void savePrivacy({ autoLearn: next })}
                />

                <div className="py-4">
                  <p className="text-[14.5px] font-medium text-ink">Allowed folders</p>
                  <p className="mt-1 text-[13px] text-muted">
                    Arc Workspace (<code>backend/workspace/</code>) is always enabled. Choose which
                    personal laptop folders Arc may read:
                  </p>
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                    {(
                      [
                        { key: 'downloads', label: 'Downloads', hint: 'PDFs, notes, zips & docs' },
                        { key: 'documents', label: 'Documents', hint: 'Saved docs & reports' },
                        { key: 'desktop', label: 'Desktop', hint: 'Quick workspace files' },
                        { key: 'pictures', label: 'Pictures', hint: 'Screenshots & images' },
                        { key: 'videos', label: 'Videos', hint: 'Recordings & clips' },
                        { key: 'music', label: 'Music', hint: 'Audio files' },
                      ] as const
                    ).map((f) => {
                      const on = localAccess.folders[f.key]
                      return (
                        <button
                          key={f.key}
                          type="button"
                          disabled={privacyBusy}
                          onClick={() =>
                            void savePrivacy({
                              folders: { [f.key]: !on },
                            })
                          }
                          className={`flex cursor-pointer items-start gap-2.5 rounded-control border p-3 text-left transition-colors ${
                            on
                              ? 'border-primary/40 bg-primary-soft/60 text-ink'
                              : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
                          }`}
                        >
                          <FolderOpen
                            size={15}
                            className={`mt-0.5 shrink-0 ${on ? 'text-primary' : 'text-muted'}`}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold">
                              {f.label} {on ? '· On' : '· Off'}
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-muted">{f.hint}</p>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="py-4">
                  <div className="rounded-control border border-line bg-surface-soft/60 p-3.5 text-[12.5px] text-muted">
                    <p className="flex items-center gap-1.5 font-semibold text-ink">
                      <Lock size={13.5} className="text-primary" aria-hidden="true" />
                      Built-in privacy guardrails
                    </p>
                    <ul className="mt-2 list-disc space-y-1 pl-5">
                      <li><code>.env</code>, SSH private keys (<code>id_rsa</code>, <code>id_ed25519</code>), and <code>.pem</code> files are permanently blocked.</li>
                      <li><code>node_modules</code>, <code>.git</code>, and system directories are always skipped.</li>
                      <li>File deletions always pause at a SHA-256 <strong>Approval Gate</strong> before running.</li>
                    </ul>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-[12.5px] text-muted">
                      <span className="num font-semibold text-ink">
                        {localAccess.learnedCount}
                      </span>{' '}
                      items indexed
                      {localAccess.lastLearnedAt
                        ? ` · updated ${new Date(localAccess.lastLearnedAt).toLocaleString()}`
                        : ' · not scanned yet'}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        disabled={privacyBusy || localAccess.status !== 'granted'}
                        onClick={() => {
                          setPrivacyBusy(true)
                          arcApi.arcTools
                            .learnFiles()
                            .then((res) => {
                              setLocalAccess((prev) => ({
                                ...prev,
                                learnedCount: res.learnedCount,
                                learnedSummary: res.learnedSummary,
                                lastLearnedAt: res.lastLearnedAt,
                              }))
                              toast.success({
                                title: 'Scan complete',
                                message: `Arc learned ${res.learnedCount} items from your allowed folders.`,
                              })
                            })
                            .catch((err) => {
                              toast.error({
                                title: 'Scan failed',
                                message: err instanceof Error ? err.message : 'Permission required.',
                              })
                            })
                            .finally(() => setPrivacyBusy(false))
                        }}
                      >
                        <RefreshCw size={13} className={privacyBusy ? 'animate-spin' : ''} aria-hidden="true" />
                        Scan &amp; learn now
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={privacyBusy || localAccess.learnedCount === 0}
                        onClick={() => {
                          setPrivacyBusy(true)
                          arcApi.arcTools
                            .clearLearned()
                            .then(() => {
                              setLocalAccess((prev) => ({
                                ...prev,
                                learnedCount: 0,
                                learnedSummary: '',
                                lastLearnedAt: null,
                              }))
                              toast.info({
                                title: 'Index cleared',
                                message: 'All learned local file context was removed.',
                              })
                            })
                            .finally(() => setPrivacyBusy(false))
                        }}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                        Clear index
                      </Button>
                      {localAccess.status === 'granted' ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={privacyBusy}
                          onClick={() => void savePrivacy({ status: 'denied' })}
                        >
                          Revoke access
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          ) : null}

          {active === 'data' ? (
            <Card>
              <CardHeader
                title="Data & Reset"
                subtitle="Inspect live MongoDB Atlas counts, clear specific data, or reset your workspace cleanly"
                action={
                  <Button size="sm" variant="outline" onClick={refreshDataStats}>
                    <RefreshCw size={13} aria-hidden="true" />
                    Refresh counts
                  </Button>
                }
              />
              <div className="divide-y divide-line border-t border-line">
                {/* Per-collection live counts + clear controls */}
                <div className="p-5">
                  <p className="num mb-3 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Live workspace data (MongoDB Atlas)
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {(
                      [
                        { scope: 'goals', label: 'Objectives & DAG runs', count: dataStats?.goals ?? 0 },
                        { scope: 'chats', label: 'Command chat threads', count: dataStats?.threads ?? 0 },
                        { scope: 'reports', label: 'Completion reports', count: dataStats?.reports ?? 0 },
                        {
                          scope: 'approvals',
                          label: 'Approvals & decision logs',
                          count: (dataStats?.approvals ?? 0) + (dataStats?.decisions ?? 0),
                        },
                        { scope: 'sources', label: 'Uploaded sources', count: dataStats?.documents ?? 0 },
                      ] as const
                    ).map((item) => (
                      <div
                        key={item.scope}
                        className="flex items-center justify-between gap-3 rounded-control border border-line bg-surface px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium text-ink">{item.label}</p>
                          <p className="num text-[11.5px] text-muted">{item.count} saved</p>
                        </div>
                        <button
                          type="button"
                          disabled={clearingScope !== null || item.count === 0}
                          onClick={() => void handleClearData(item.scope, item.label)}
                          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-line px-3 text-[11.5px] font-medium text-muted transition-colors hover:border-danger/40 hover:bg-danger-fill hover:text-danger disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <Trash2 size={12} aria-hidden="true" />
                          {clearingScope === item.scope ? 'Clearing…' : 'Clear'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Clear all workspace data (guarded) */}
                <div className="p-5">
                  <p className="text-[14px] font-semibold text-ink">Clear all workspace data</p>
                  <p className="mt-1 max-w-[65ch] text-[13px] text-muted">
                    Removes all objectives, chat history, completion reports, approval logs, and
                    uploaded sources for your account. Your login, theme, and privacy choices stay intact.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2.5">
                    {!confirmClearAll ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={clearingScope !== null}
                        onClick={() => setConfirmClearAll(true)}
                      >
                        <Trash2 size={13.5} aria-hidden="true" />
                        Clear all data…
                      </Button>
                    ) : (
                      <>
                        <span className="text-[12.5px] font-medium text-danger">
                          Confirm permanent wipe?
                        </span>
                        <Button
                          size="sm"
                          disabled={clearingScope !== null}
                          onClick={() => void handleClearData('all', 'All workspace data')}
                        >
                          {clearingScope === 'all' ? 'Clearing…' : 'Yes, clear everything'}
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={clearingScope !== null}
                          onClick={() => setConfirmClearAll(false)}
                        >
                          Cancel
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {/* Display tuning reset */}
                <div className="space-y-3 p-5">
                  <p className="text-[14px] font-semibold text-ink">Display preferences</p>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      variant="secondary"
                      size="sm"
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
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  )
}
