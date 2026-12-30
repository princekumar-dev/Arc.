import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Flag,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  GlyphPlate,
  PageHeader,
  Pill,
  StatusBadge,
} from '../../components/ui'
import { useToast } from '../../components/Toast'
import { arcApi } from '../../lib/api'

interface LiveSession {
  _id: string
  day: string
  dayNum: string
  dateLabel: string
  dateIso: string
  subject: string
  title: string
  start: string
  minutes: number
}

interface LiveDeadline {
  _id: string
  title: string
  subject: string
  dueLabel: string
  daysLeft: number
  state: 'due' | 'upcoming'
}

const CATEGORIES = ['Research', 'Monitoring', 'Reporting', 'Automation'] as const

const categoryColor: Record<string, string> = {
  Research: '#0D7377',
  Monitoring: '#24598A',
  Reporting: '#2D6A4F',
  Automation: '#7A4F6B',
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function startOfWeekMonday(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const dow = copy.getDay()
  const diff = dow === 0 ? -6 : 1 - dow
  copy.setDate(copy.getDate() + diff)
  return copy
}

export default function Planner() {
  useEffect(() => {
    document.title = 'Task Scheduler — Arc'
  }, [])

  const toast = useToast()
  const todayIso = useMemo(() => toIsoDate(new Date()), [])
  const [weekOffset, setWeekOffset] = useState(0)
  const [selectedIso, setSelectedIso] = useState<string>(todayIso)

  const [sessions, setSessions] = useState<LiveSession[]>([])
  const [deadlines, setDeadlines] = useState<LiveDeadline[]>([])
  const [loading, setLoading] = useState(true)

  const [formOpen, setFormOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<string>('Research')
  const [dateIso, setDateIso] = useState(todayIso)
  const [start, setStart] = useState('09:00')
  const [minutes, setMinutes] = useState(45)

  function loadPlanner() {
    setLoading(true)
    arcApi.planner
      .get()
      .then((res) => {
        const data = res as { sessions?: LiveSession[]; deadlines?: LiveDeadline[] }
        setSessions(Array.isArray(data?.sessions) ? data.sessions : [])
        setDeadlines(Array.isArray(data?.deadlines) ? data.deadlines : [])
      })
      .catch(() => {
        setSessions([])
        setDeadlines([])
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadPlanner()
  }, [])

  const weekDays = useMemo(() => {
    const monday = startOfWeekMonday(new Date())
    monday.setDate(monday.getDate() + weekOffset * 7)
    return Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(monday)
      dt.setDate(monday.getDate() + i)
      const iso = toIsoDate(dt)
      return {
        iso,
        day: dt.toLocaleDateString('en-US', { weekday: 'short' }),
        dayNum: String(dt.getDate()),
        fullLabel: dt.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }),
        isToday: iso === todayIso,
      }
    })
  }, [weekOffset, todayIso])

  const rangeLabel = useMemo(() => {
    if (!weekDays.length) return ''
    const first = new Date(`${weekDays[0].iso}T00:00:00`)
    const last = new Date(`${weekDays[6].iso}T00:00:00`)
    const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }
    return `${first.toLocaleDateString('en-US', opts)} – ${last.toLocaleDateString('en-US', opts)}`
  }, [weekDays])

  const selectedDayMeta =
    weekDays.find((d) => d.iso === selectedIso) ?? weekDays[0]

  const daySessions = useMemo(
    () =>
      sessions
        .filter((s) => s.dateIso === selectedIso)
        .sort((a, b) => a.start.localeCompare(b.start)),
    [sessions, selectedIso],
  )

  const dayMinutes = daySessions.reduce((sum, s) => sum + (s.minutes || 0), 0)

  const weekLoad = useMemo(() => {
    const inWeek = new Set(weekDays.map((d) => d.iso))
    const byCat = new Map<string, number>()
    for (const s of sessions) {
      if (!inWeek.has(s.dateIso)) continue
      byCat.set(s.subject, (byCat.get(s.subject) || 0) + (s.minutes || 0))
    }
    return Array.from(byCat.entries()).map(([name, mins]) => ({
      name,
      hours: (mins / 60).toFixed(1),
    }))
  }, [sessions, weekDays])

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setSubmitting(true)
    try {
      await arcApi.planner.createSession({
        title: title.trim(),
        subject: category,
        dateIso,
        start,
        minutes: Number(minutes) || 45,
      })
      setTitle('')
      setFormOpen(false)
      setSelectedIso(dateIso)
      toast.success({ title: 'Task scheduled', message: `Saved to MongoDB for ${dateIso} at ${start}.` })
      loadPlanner()
    } catch (err) {
      toast.error({
        title: 'Schedule failed',
        message: err instanceof Error ? err.message : 'Could not schedule task.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(s: LiveSession) {
    try {
      await arcApi.planner.deleteSession(s._id)
      setSessions((prev) => prev.filter((item) => item._id !== s._id))
      toast.info({ title: 'Task removed', message: s.title })
    } catch (err) {
      toast.error({
        title: 'Delete failed',
        message: err instanceof Error ? err.message : 'Could not remove task.',
      })
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Execution"
        title="Task Scheduler"
        description="Schedule tasks, manage dependencies, handle delayed actions, and keep deadlines on track."
        action={
          <Button
            size="sm"
            onClick={() => {
              setDateIso(selectedIso)
              setFormOpen((v) => !v)
            }}
          >
            {formOpen ? <X size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
            {formOpen ? 'Close' : 'Schedule task'}
          </Button>
        }
      />

      {/* ── Inline Schedule Task Form (live MongoDB) ─────────── */}
      {formOpen ? (
        <Card className="p-5">
          <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
            <div className="sm:col-span-2">
              <Field
                label="Task title"
                placeholder="e.g., Collect weekly research papers"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <label className="block">
              <span className="mb-1.5 block text-[13.5px] font-semibold text-ink">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-12 w-full rounded-control border border-line bg-surface px-3.5 text-[14.5px] text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[13.5px] font-semibold text-ink">Date</span>
              <input
                type="date"
                value={dateIso}
                onChange={(e) => setDateIso(e.target.value)}
                className="num h-12 w-full rounded-control border border-line bg-surface px-3 text-[13.5px] text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1.5 block text-[13.5px] font-semibold text-ink">Time</span>
                <input
                  type="time"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  className="num h-12 w-full rounded-control border border-line bg-surface px-2.5 text-[13px] text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[13.5px] font-semibold text-ink">Mins</span>
                <input
                  type="number"
                  min={5}
                  max={480}
                  value={minutes}
                  onChange={(e) => setMinutes(Number(e.target.value))}
                  className="num h-12 w-full rounded-control border border-line bg-surface px-2.5 text-[13px] text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
                />
              </label>
            </div>

            <div className="sm:col-span-2 lg:col-span-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={submitting || !title.trim()}>
                {submitting ? 'Scheduling…' : 'Save to schedule'}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,1fr)]">
        {/* ── Weekly Selector + Agenda Timeline ──────────────── */}
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous week"
                onClick={() => setWeekOffset((w) => w - 1)}
                className="inline-flex h-8.5 w-8.5 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-elevated text-muted transition-colors hover:border-line-strong hover:text-ink"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="num text-[13px] font-medium text-ink">{rangeLabel}</span>
              <button
                type="button"
                aria-label="Next week"
                onClick={() => setWeekOffset((w) => w + 1)}
                className="inline-flex h-8.5 w-8.5 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-elevated text-muted transition-colors hover:border-line-strong hover:text-ink"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setWeekOffset(0)
                setSelectedIso(todayIso)
              }}
            >
              Today
            </Button>
          </div>

          <div className="mt-5 grid grid-cols-7 gap-2">
            {weekDays.map((d) => {
              const selected = d.iso === selectedIso
              const count = sessions.filter((s) => s.dateIso === d.iso).length
              return (
                <button
                  key={d.iso}
                  type="button"
                  onClick={() => setSelectedIso(d.iso)}
                  className={`flex cursor-pointer flex-col items-center rounded-control border py-2.5 transition-all ${
                    selected
                      ? 'border-primary bg-primary text-on-primary shadow-[0_2px_10px_color-mix(in_srgb,var(--color-primary)_30%,transparent)]'
                      : 'border-line bg-surface-elevated text-ink hover:border-line-strong hover:bg-surface-soft'
                  }`}
                >
                  <span
                    className={`num text-[10px] uppercase tracking-[0.06em] ${
                      selected ? 'text-on-primary/85' : 'text-muted'
                    }`}
                  >
                    {d.day}
                  </span>
                  <span className="mt-0.5 text-[16px] font-semibold leading-tight">{d.dayNum}</span>
                  <span className="mt-1 flex h-1.5 items-center gap-1" aria-hidden="true">
                    {Array.from({ length: Math.min(3, count) }).map((_, i) => (
                      <span
                        key={i}
                        className={`h-1.5 w-1.5 rounded-full ${selected ? 'bg-on-primary' : 'bg-primary'}`}
                      />
                    ))}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-baseline justify-between gap-2 border-t border-line pt-4">
            <div className="flex items-center gap-2">
              <h2 className="font-editorial text-[21px] text-ink">{selectedDayMeta?.fullLabel}</h2>
              {selectedDayMeta?.isToday ? <Pill tone="blue">Today</Pill> : null}
            </div>
            <p className="num text-[12px] text-muted">
              {daySessions.length} task{daySessions.length === 1 ? '' : 's'} · {dayMinutes} min
            </p>
          </div>

          <div className="mt-4 space-y-3">
            {loading ? (
              <p className="py-8 text-center text-[13.5px] text-muted">Loading schedule…</p>
            ) : daySessions.length === 0 ? (
              <EmptyState
                icon={<CalendarClock size={20} />}
                title="Open execution window"
                body={`No tasks scheduled for ${selectedDayMeta?.fullLabel}. Use “Schedule task” to add one.`}
              />
            ) : (
              daySessions.map((s) => (
                <div
                  key={s._id}
                  className="flex items-center gap-4 rounded-control border border-line bg-surface-elevated px-4 py-3.5 transition-colors hover:border-line-strong"
                >
                  <div className="w-16 shrink-0">
                    <p className="num text-[13px] font-semibold text-ink">{s.start}</p>
                    <p className="num text-[11px] text-muted">{s.minutes} min</p>
                  </div>
                  <span
                    className="h-9 w-1 shrink-0 rounded-full"
                    style={{ backgroundColor: categoryColor[s.subject] ?? 'var(--color-primary)' }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-semibold text-ink">{s.title}</p>
                    <p className="text-[12.5px] text-muted">{s.subject}</p>
                  </div>
                  <Pill tone="neutral">{s.subject}</Pill>
                  <button
                    type="button"
                    onClick={() => void handleDelete(s)}
                    aria-label={`Remove ${s.title}`}
                    className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-danger-fill hover:text-danger"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <span className="num text-[10.5px] uppercase tracking-[0.08em] text-muted">
              Week load
            </span>
            {weekLoad.length === 0 ? (
              <span className="text-[12.5px] text-muted">0.0h scheduled this week</span>
            ) : (
              weekLoad.map((item) => (
                <span
                  key={item.name}
                  className="num inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-elevated px-3 py-1 text-[11.5px] text-ink"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: categoryColor[item.name] ?? 'var(--color-primary)' }}
                    aria-hidden="true"
                  />
                  {item.name} {item.hours}h
                </span>
              ))
            )}
          </div>
        </Card>

        {/* ── Live Upcoming Deadlines from MongoDB ───────────── */}
        <Card className="flex flex-col">
          <CardHeader
            title="Upcoming deadlines"
            subtitle="Prioritized by dependency order and due date"
          />
          <div className="flex-1 space-y-3 border-t border-line p-5">
            {loading ? (
              <p className="py-6 text-center text-[13.5px] text-muted">Loading deadlines…</p>
            ) : deadlines.length === 0 ? (
              <EmptyState
                icon={<Flag size={18} />}
                title="No upcoming deadlines"
                body="Assign an objective from the Dashboard to populate prioritized deadlines here."
              />
            ) : (
              deadlines.map((d) => (
                <div
                  key={d._id}
                  className="flex items-start gap-3.5 rounded-control border border-line bg-surface-elevated p-4"
                >
                  <GlyphPlate tone={d.state === 'due' ? 'warning' : 'neutral'} size={36}>
                    <Flag size={15} aria-hidden="true" />
                  </GlyphPlate>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[14px] font-semibold leading-snug text-ink">{d.title}</p>
                      <StatusBadge status={d.state === 'due' ? 'pending' : 'queued'} />
                    </div>
                    <p className="num mt-1 text-[11.5px] text-muted">
                      {d.subject} · {d.dueLabel}
                    </p>
                    <div className="mt-2.5">
                      <Pill tone={d.daysLeft <= 2 ? 'warning' : 'neutral'}>
                        {d.daysLeft === 0 ? 'Due today' : `in ${d.daysLeft}d`}
                      </Pill>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
