import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Bell,
  Bot,
  CalendarRange,
  FileText,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react'
import { Logo } from './ui'
import { ThemeToggle } from './ThemeToggle'
import { arcApi } from '../lib/api'
import { today } from '../lib/data'

const SIDEBAR_KEY = 'arc-sidebar-collapsed'

interface NavItem {
  to: string
  label: string
  icon: typeof LayoutDashboard
  end?: boolean
  live?: boolean
  badge?: number
}

const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: 'Arc',
    items: [
      { to: '/app', label: 'Home', icon: LayoutDashboard, end: true },
      { to: '/app/command', label: 'Command', icon: Terminal },
      { to: '/app/runs', label: 'Runs', icon: Bot, live: true },
      { to: '/app/approvals', label: 'Approvals', icon: ShieldCheck },
      { to: '/app/files', label: 'Files & Reports', icon: FileText },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { to: '/app/scheduler', label: 'Scheduler', icon: CalendarRange },
      { to: '/app/sources', label: 'Sources', icon: FolderOpen },
      { to: '/app/metrics', label: 'Metrics', icon: BarChart3 },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/app/settings', label: 'Settings', icon: Settings },
    ],
  },
]

const secondarySearchPages: SearchEntry[] = [
  { label: 'Checks & Validation', hint: 'Page', to: '/app/assessments' },
]

const allNavItems = navGroups.flatMap((g) => g.items)

interface SearchEntry {
  label: string
  hint: string
  to: string
}

function buildSearchEntries(liveTasks: { title: string }[]): SearchEntry[] {
  const pages: SearchEntry[] = allNavItems.map((n) => ({
    label: n.label,
    hint: 'Page',
    to: n.to,
  }))
  const taskEntries: SearchEntry[] = liveTasks.map((t) => ({
    label: t.title,
    hint: 'Task',
    to: '/app/runs',
  }))
  return [...pages, ...secondarySearchPages, ...taskEntries]
}

export function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_KEY) === 'true'
    } catch {
      return false
    }
  })
  const [dockOpen, setDockOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [bellOpen, setBellOpen] = useState(false)
  const [pendingApprovals, setPendingApprovals] = useState(0)
  const [liveCompletion, setLiveCompletion] = useState(0)
  const [liveAction, setLiveAction] = useState('Idle — create your first objective')
  const [liveTasks, setLiveTasks] = useState<{ title: string }[]>([])
  const [currentUser] = useState<{ fullName: string; initials: string; email: string }>(() => {
    try {
      const raw = window.localStorage.getItem('arc-user')
      if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed?.fullName) {
          return {
            fullName: parsed.fullName,
            initials:
              parsed.initials ||
              parsed.fullName
                .split(/\s+/)
                .slice(0, 2)
                .map((p: string) => p[0]?.toUpperCase() || '')
                .join(''),
            email: parsed.email || '',
          }
        }
      }
    } catch {
      // ignore storage errors
    }
    return { fullName: 'Workspace User', initials: 'AR', email: '' }
  })

  const location = useLocation()
  const navigate = useNavigate()
  const searchRef = useRef<HTMLDivElement>(null)
  const bellRef = useRef<HTMLDivElement>(null)
  const dockRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    const sync = () => {
      arcApi
        .dashboard()
        .then((d: any) => {
          if (!active || !d) return
          setPendingApprovals(Number(d.pendingApprovals || 0))
          setLiveCompletion(d.activeGoals > 0 ? Number(d.goal?.completion || 0) : 0)
          setLiveTasks(Array.isArray(d.goal?.tasks) ? d.goal.tasks : [])
          if (d.runningTask?.title) {
            setLiveAction(d.runningTask.title)
          } else if (d.activeGoals > 0) {
            setLiveAction(d.goal?.title || 'Monitoring active objective')
          } else {
            setLiveAction('Idle — create your first objective')
          }
        })
        .catch(() => {
          // keep clean empty state
        })
    }
    sync()
    const id = window.setInterval(sync, 5000)
    return () => {
      active = false
      window.clearInterval(id)
    }
  }, [location.pathname])

  useEffect(() => {
    setDrawerOpen(false)
    setDockOpen(false)
    setSearchOpen(false)
    setBellOpen(false)
    setQuery('')
  }, [location.pathname])

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_KEY, String(collapsed))
    } catch {
      // ignore storage errors
    }
  }, [collapsed])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((v) => !v)
      }
      if (e.key === 'Escape') {
        setSearchOpen(false)
        setBellOpen(false)
        setDockOpen(false)
      }
    }
    function onClick(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false)
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false)
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) setDockOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [])

  const entries = buildSearchEntries(liveTasks).filter((e) =>
    query.trim() ? e.label.toLowerCase().includes(query.trim().toLowerCase()) : true,
  )
  const liveNotifications =
    pendingApprovals > 0
      ? [
          {
            id: 'pending-approvals',
            text: `${pendingApprovals} action${pendingApprovals === 1 ? '' : 's'} waiting at Approval Gates`,
            time: 'Action required',
            unread: true,
          },
        ]
      : []
  const unread = liveNotifications.length

  const sidebar = (isDesktop = false) => (
    <div className="flex h-full min-h-0 flex-col border-r border-navy-line bg-navy px-3 py-[clamp(6px,1.2vh,12px)] transition-colors duration-300">
      <div className="flex shrink-0 items-center justify-between gap-2 px-2 pb-[clamp(6px,1vh,10px)]">
        <NavLink to="/" aria-label="Arc home">
          <Logo onDark />
        </NavLink>
        {isDesktop ? (
          <button
            type="button"
            onClick={() => {
              setCollapsed(true)
              setDockOpen(false)
            }}
            aria-label="Minimize sidebar to bottom logo dock"
            title="Minimize to logo dock"
            className="group inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-navy-line bg-navy-soft/70 text-on-navy-muted transition-all duration-200 hover:border-primary/60 hover:bg-primary/15 hover:text-on-navy hover:shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-primary)_22%,transparent),0_2px_10px_color-mix(in_srgb,var(--color-primary)_28%,transparent)] active:scale-95"
          >
            <PanelLeftClose
              size={14}
              strokeWidth={1.9}
              className="transition-transform duration-200 group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
          </button>
        ) : null}
      </div>

      <nav
        aria-label="Primary"
        data-tour={isDesktop ? 'sidebar-nav' : undefined}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-1 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="flex h-full flex-col justify-between py-1">
          {navGroups.map((group) => {
            const isSystem = group.label === 'System'
            return (
              <div key={group.label} className="flex flex-col gap-1.5">
                {group.label !== 'Arc' ? (
                  <div
                    aria-hidden="true"
                    className="mx-2 mb-2 h-px bg-gradient-to-r from-transparent via-navy-line/80 to-transparent"
                  />
                ) : null}
                <div className="flex items-center justify-between px-3 pb-1">
                  <p className="num text-[9.5px] font-semibold uppercase tracking-[0.14em] text-on-navy-muted/65">
                    {group.label}
                  </p>
                  {group.label === 'Arc' && pendingApprovals > 0 ? (
                    <span className="num rounded-full bg-primary/15 px-1.5 py-[1px] text-[9px] font-semibold text-primary">
                      {pendingApprovals} pending
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-col gap-1">
                  {group.items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      data-tour={
                        isDesktop
                          ? item.to === '/app'
                            ? 'nav-dashboard'
                            : `nav-${item.to.split('/').pop()}`
                          : undefined
                      }
                      className={({ isActive }) =>
                        `group relative flex items-center gap-2.5 rounded-xl px-2.5 py-[clamp(7px,0.95vh,10px)] text-[13px] font-medium leading-tight transition-all duration-200 ${
                          isActive
                            ? 'bg-primary text-on-primary shadow-[0_6px_18px_-6px_color-mix(in_srgb,var(--color-primary)_65%,transparent),inset_0_1px_0_rgba(255,255,255,0.22)]'
                            : 'text-on-navy-muted hover:bg-navy-soft/85 hover:text-on-navy'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive ? (
                            <span
                              aria-hidden="true"
                              className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-white/80"
                            />
                          ) : null}
                          <span
                            className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-colors duration-200 ${
                              isActive
                                ? 'bg-white/18 text-on-primary'
                                : 'bg-transparent text-on-navy-muted group-hover:bg-navy-line/50 group-hover:text-on-navy'
                            }`}
                          >
                            <item.icon
                              size={14}
                              strokeWidth={isActive ? 2.15 : 1.85}
                              aria-hidden="true"
                            />
                          </span>
                          <span className="flex-1 truncate transition-transform duration-200 group-hover:translate-x-[1.5px]">
                            {item.label}
                          </span>
                          {'live' in item && item.live ? (
                            <span
                              className={`relative flex h-2 w-2 shrink-0 items-center justify-center`}
                              aria-label="Live"
                            >
                              <span
                                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-55 ${
                                  isActive ? 'bg-white' : 'bg-success'
                                }`}
                              />
                              <span
                                className={`relative inline-flex h-1.5 w-1.5 rounded-full ${
                                  isActive ? 'bg-on-primary' : 'bg-success'
                                }`}
                              />
                            </span>
                          ) : null}
                          {item.to === '/app/approvals' && pendingApprovals > 0 ? (
                            <span
                              className={`num inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full px-1 text-[9.5px] font-semibold ${
                                isActive
                                  ? 'bg-white/22 text-on-primary'
                                  : 'bg-primary/20 text-primary'
                              }`}
                            >
                              {pendingApprovals}
                            </span>
                          ) : null}
                        </>
                      )}
                    </NavLink>
                  ))}
                  {isSystem ? (
                    <button
                      type="button"
                      onClick={() => setSearchOpen(true)}
                      className="group flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-[clamp(7px,0.95vh,10px)] text-left text-[13px] font-medium text-on-navy-muted transition-all duration-200 hover:bg-navy-soft/85 hover:text-on-navy"
                    >
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-on-navy-muted transition-colors duration-200 group-hover:bg-navy-line/50 group-hover:text-on-navy">
                        <Search size={14} strokeWidth={1.85} aria-hidden="true" />
                      </span>
                      <span className="flex-1 truncate transition-transform duration-200 group-hover:translate-x-[1.5px]">
                        Quick Jump
                      </span>
                      <kbd className="num rounded-md border border-navy-line/80 bg-navy-soft/90 px-1.5 py-[2px] text-[9.5px] font-semibold text-on-navy-muted shadow-sm">
                        ⌘K
                      </kbd>
                    </button>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      </nav>

      {/* Interactive live agent status card */}
      <NavLink
        to="/app/runs"
        className="group mx-1 mt-2 block shrink-0 rounded-xl border border-navy-line/80 bg-gradient-to-br from-navy-soft/95 to-navy-soft/55 px-3 py-2.5 shadow-sm transition-all duration-200 hover:border-primary/50 hover:shadow-[0_4px_14px_-6px_color-mix(in_srgb,var(--color-primary)_40%,transparent)]"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2 items-center justify-center" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-55" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" />
            </span>
            <span className="num text-[10px] font-semibold uppercase tracking-[0.09em] text-on-navy">
              {liveCompletion > 0 ? 'Agent active' : 'Agent ready'}
            </span>
          </div>
          <span className="num text-[10px] font-semibold text-primary">{liveCompletion}%</span>
        </div>
        <p className="mt-1 truncate text-[11.5px] text-on-navy-muted transition-colors group-hover:text-on-navy/90">
          {liveAction}
        </p>
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-navy-line/80">
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-primary/70 transition-[width] duration-500"
            style={{ width: `${liveCompletion}%` }}
          />
        </div>
      </NavLink>

      {/* Refined profile + compact sign out row */}
      <div className="mx-1 mt-2.5 flex items-center gap-1.5 border-t border-navy-line/60 pt-2.5">
        <NavLink
          to="/app/settings"
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-1.5 py-1.5 transition-colors hover:bg-navy-soft/80"
        >
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary/30 to-primary/10 text-[11px] font-semibold text-on-navy ring-1 ring-primary/45 shadow-sm">
            {currentUser.initials}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[12.5px] font-semibold text-on-navy">
              {currentUser.fullName}
            </span>
            <span className="num block truncate text-[10px] text-on-navy-muted">
              {currentUser.email || 'Active session'}
            </span>
          </span>
        </NavLink>
        <NavLink
          to="/login"
          onClick={() => {
            try {
              window.localStorage.removeItem('arc-auth-token')
              window.localStorage.removeItem('arc-user')
            } catch {
              // ignore storage errors
            }
          }}
          aria-label="Sign out"
          title="Sign out"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-on-navy-muted transition-colors hover:bg-navy-soft hover:text-on-navy"
        >
          <LogOut size={15} strokeWidth={1.9} aria-hidden="true" />
        </NavLink>
      </div>
    </div>
  )

  return (
    <div className="min-h-dvh">
      {/* Desktop rail — silky spring slide with subtle depth blur */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden w-[252px] border-r border-navy-line will-change-transform transition-[transform,opacity,filter] duration-[520ms] ease-[cubic-bezier(0.16,1,0.3,1)] lg:block ${
          collapsed
            ? '-translate-x-full scale-[0.985] opacity-0 blur-[2px] pointer-events-none'
            : 'translate-x-0 scale-100 opacity-100 blur-0'
        }`}
      >
        {sidebar(true)}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-navy-deep/55 backdrop-blur-[2px]"
            aria-label="Close navigation"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-[264px] shadow-lift">{sidebar(false)}</div>
        </div>
      ) : null}

      {/* Main area — moves in exact lockstep with the sidebar */}
      <div
        className={`transition-[padding] duration-[520ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
          collapsed ? 'lg:pl-0' : 'lg:pl-[252px]'
        }`}
      >
        <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur-md">
          <div className="mx-auto flex h-15 max-w-[1320px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              className="inline-flex h-9.5 w-9.5 items-center justify-center rounded-control text-muted transition-colors hover:bg-surface-soft hover:text-ink lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={18} />
            </button>

            {/* Search */}
            <div ref={searchRef} data-tour="topbar-search" className="relative min-w-0 max-w-[400px] flex-1">
              <Search
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setSearchOpen(true)
                }}
                placeholder="Search pages, tasks, notes…"
                aria-label="Search pages and tasks"
                className="h-9.5 w-full rounded-full border border-line bg-surface-elevated pl-9.5 pr-13 text-[13.5px] text-ink placeholder:text-muted/85 transition-colors hover:border-line-strong focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <kbd className="num pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded-full border border-line bg-surface-soft px-2 py-0.5 text-[10px] text-muted sm:block">
                ⌘K
              </kbd>

              {searchOpen ? (
                <div className="absolute left-0 right-0 top-[calc(100%+8px)] overflow-hidden rounded-card border border-line bg-surface-elevated shadow-lift">
                  {entries.length ? (
                    <ul className="max-h-72 overflow-y-auto py-1.5">
                      {entries.slice(0, 8).map((e) => (
                        <li key={`${e.hint}-${e.label}`}>
                          <button
                            type="button"
                            onClick={() => navigate(e.to)}
                            className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-soft"
                          >
                            <span className="truncate text-[13.5px] text-ink">{e.label}</span>
                            <span className="num shrink-0 text-[10.5px] uppercase tracking-[0.06em] text-muted">
                              {e.hint}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="px-4 py-5 text-center text-[13.5px] text-muted">
                      No pages or tasks match “{query}”.
                    </p>
                  )}
                </div>
              ) : null}
            </div>

            <div className="ml-auto flex items-center gap-2">
              <span className="num hidden items-center gap-2 rounded-full border border-line bg-surface-elevated px-3.5 py-1.5 text-[11.5px] text-muted md:inline-flex">
                {today.weekday} · {today.short}
              </span>

              <div data-tour="topbar-theme" className="inline-flex">
                <ThemeToggle />
              </div>

              {/* Notifications */}
              <div ref={bellRef} data-tour="topbar-bell" className="relative">
                <button
                  type="button"
                  onClick={() => setBellOpen((v) => !v)}
                  aria-label={`Notifications, ${unread} unread`}
                  aria-expanded={bellOpen}
                  className="relative inline-flex h-9.5 w-9.5 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-elevated text-muted transition-colors hover:border-line-strong hover:text-ink"
                >
                  <Bell size={16} />
                  {unread ? (
                    <span className="num absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9.5px] font-semibold text-on-primary">
                      {unread}
                    </span>
                  ) : null}
                </button>

                {bellOpen ? (
                  <div className="absolute right-0 top-[calc(100%+8px)] w-[300px] overflow-hidden rounded-card border border-line bg-surface-elevated shadow-lift">
                    <div className="border-b border-line px-4 py-3">
                      <p className="text-[13.5px] font-semibold text-ink">Notifications</p>
                    </div>
                    {liveNotifications.length > 0 ? (
                      <ul className="divide-y divide-line">
                        {liveNotifications.map((n) => (
                          <li key={n.id} className="flex gap-3 px-4 py-3">
                            <span
                              className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.unread ? 'bg-primary' : 'bg-line-strong'}`}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <p className="text-[13px] leading-snug text-ink">{n.text}</p>
                              <p className="num mt-1 text-[11px] text-muted">{n.time}</p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="px-4 py-6 text-center text-[13px] text-muted">
                        You're all caught up — no notifications yet.
                      </p>
                    )}
                    <div className="border-t border-line px-4 py-2.5">
                      <NavLink to="/app/settings" className="text-[12.5px] font-medium text-primary hover:underline">
                        Notification settings
                      </NavLink>
                    </div>
                  </div>
                ) : null}
              </div>

              <NavLink
                to="/app/settings"
                aria-label="Your profile"
                className="inline-flex h-9.5 w-9.5 items-center justify-center rounded-full bg-ink text-[12px] font-semibold text-surface transition-transform duration-150 ease-out-expo hover:scale-105"
              >
                {currentUser.initials}
              </NavLink>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>

      {/* ── Floating Bottom-Left Enhanced Logo Dock (spring condense entrance) */}
      <div
        ref={dockRef}
        className={`fixed bottom-5 left-5 z-50 hidden will-change-transform transition-[transform,opacity] duration-[460ms] lg:block ${
          collapsed
            ? 'translate-y-0 scale-100 opacity-100 delay-[140ms] ease-[cubic-bezier(0.34,1.56,0.64,1)]'
            : 'translate-y-10 scale-75 opacity-0 delay-0 ease-[cubic-bezier(0.4,0,1,1)] pointer-events-none'
        }`}
      >
        {/* Animated glass menu flowing upward from the bottom-left logo */}
        <div
          className={`absolute bottom-[calc(100%+12px)] left-0 w-[288px] origin-bottom-left overflow-hidden rounded-2xl border border-navy-line bg-navy/95 p-3.5 shadow-[0_20px_54px_rgba(16,27,30,0.18)] backdrop-blur-2xl will-change-transform transition-[transform,opacity,filter] duration-[320ms] ease-[cubic-bezier(0.16,1,0.3,1)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_20px_54px_rgba(0,0,0,0.42)] ${
            dockOpen
              ? 'translate-y-0 scale-100 opacity-100 blur-0 pointer-events-auto'
              : 'translate-y-4 scale-95 opacity-0 blur-[4px] pointer-events-none'
          }`}
          role="menu"
          aria-label="Quick navigation dock"
        >
          <div className="mb-3 flex items-center justify-between border-b border-navy-line pb-3">
            <Logo size={22} onDark />
            <button
              type="button"
              onClick={() => {
                setCollapsed(false)
                setDockOpen(false)
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-navy-line bg-navy-soft px-2.5 py-1 text-[11px] font-medium text-on-navy transition-all hover:border-primary/50 hover:bg-primary hover:text-on-primary"
            >
              <PanelLeftOpen size={11.5} aria-hidden="true" />
              Pin sidebar
            </button>
          </div>

          <nav className="max-h-[58vh] space-y-3 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {navGroups.map((group) => (
              <div key={group.label}>
                <p className="num mb-1 px-2.5 text-[9.5px] uppercase tracking-[0.12em] text-on-navy-muted/60">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 rounded-control px-2.5 py-1.5 text-[13px] font-medium transition-all duration-150 ${
                          isActive
                            ? 'bg-primary text-on-primary shadow-[0_2px_10px_color-mix(in_srgb,var(--color-primary)_35%,transparent)]'
                            : 'text-on-navy-muted hover:bg-navy-soft hover:text-on-navy'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <item.icon
                            size={15}
                            strokeWidth={isActive ? 2.1 : 1.85}
                            aria-hidden="true"
                          />
                          <span className="flex-1 truncate">{item.label}</span>
                          {item.live ? (
                            <span
                              className={`h-1.5 w-1.5 rounded-full nn-pulse-soft ${
                                isActive ? 'bg-on-primary' : 'bg-success'
                              }`}
                              aria-label="Live"
                            />
                          ) : null}
                          {item.to === '/app/approvals' && pendingApprovals > 0 ? (
                            <span
                              className={`num inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-[9.5px] font-semibold ${
                                isActive
                                  ? 'bg-white/20 text-on-primary'
                                  : 'bg-navy-line text-on-navy'
                              }`}
                            >
                              {pendingApprovals}
                            </span>
                          ) : null}
                        </>
                      )}
                    </NavLink>
                  ))}
                </div>
              </div>
            ))}
          </nav>

          {/* Compact live agent bar inside popup */}
          <NavLink
            to="/app/runs"
            className="mt-3 block rounded-control border border-navy-line bg-navy-soft/80 px-3 py-2 transition-colors hover:border-primary/50 hover:bg-navy-soft"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-success nn-pulse-soft" aria-hidden="true" />
                <span className="num text-[10px] uppercase tracking-[0.07em] text-on-navy">
                  {liveCompletion > 0 ? 'Agent active' : 'Agent ready'}
                </span>
              </span>
              <span className="num text-[10px] font-semibold text-on-navy-muted">{liveCompletion}%</span>
            </div>
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-navy-line">
              <div className="h-full rounded-full bg-primary" style={{ width: `${liveCompletion}%` }} />
            </div>
          </NavLink>
        </div>

        {/* Floating Logo-Only Orb Button */}
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          aria-expanded={dockOpen}
          aria-label={dockOpen ? 'Close navigation menu' : 'Open navigation menu'}
          title="Open Arc menu"
          className={`group relative flex h-13 w-13 cursor-pointer items-center justify-center rounded-2xl border bg-navy shadow-[0_8px_28px_rgba(0,0,0,0.28)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-primary/70 hover:shadow-[0_12px_34px_color-mix(in_srgb,var(--color-primary)_35%,rgba(0,0,0,0.25))] active:scale-95 ${
            dockOpen ? 'border-primary ring-2 ring-primary/35' : 'border-navy-line'
          }`}
        >
          {dockOpen ? (
            <X size={20} className="text-on-navy transition-transform duration-200" aria-hidden="true" />
          ) : (
            <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true" className="transition-transform duration-300 group-hover:scale-105">
              <circle cx="16" cy="16" r="10.5" fill="none" stroke="var(--color-on-navy)" strokeOpacity="0.22" strokeWidth="1.4" />
              <path
                d="M10.5 21 16 10l5.5 11"
                fill="none"
                stroke="var(--color-on-navy)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M12.2 17.5c1.3-1.4 2.5-2.1 3.8-2.1s2.5.7 3.8 2.1"
                fill="none"
                stroke="var(--color-primary)"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="16" cy="10" r="2.3" fill="var(--color-primary)" />
            </svg>
          )}
          <span
            className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-ground bg-success nn-pulse-soft"
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  )
}
