import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  Clock,
  Flag,
  ListChecks,
  Plus,
  Target,
  Trash2,
} from 'lucide-react'
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  GlyphPlate,
  PageHeader,
  Pill,
  StatBlock,
  StatusBadge,
} from '../../components/ui'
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

interface LiveGoal {
  _id: string
  title: string
  deadlineLabel: string
  daysLeft: number
  status: string
  completion: number
}

export default function Planner() {
  useEffect(() => {
    document.title = 'Task Scheduler — Arc'
  }, [])

  const [sessions, setSessions] = useState<LiveSession[]>([])
  const [deadlines, setDeadlines] = useState<LiveDeadline[]>([])
  const [goals, setGoals] = useState<LiveGoal[]>([])
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('General')
  const [dateIso, setDateIso] = useState(() => new Date().toISOString().slice(0, 10))
  const [start, setStart] = useState('18:00')
  const [minutes, setMinutes] = useState('45')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function loadPlanner() {
    setLoading(true)
    arcApi.planner
      .get()
      .then((res: any) => {
        setSessions(Array.isArray(res?.sessions) ? res.sessions : [])
        setDeadlines(Array.isArray(res?.deadlines) ? res.deadlines : [])
        setGoals(Array.isArray(res?.goals) ? res.goals : [])
      })
      .catch(() => {
        setSessions([])
        setDeadlines([])
        setGoals([])
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadPlanner()
  }, [])

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || saving) return
    setSaving(true)
    setError(null)
    try {
      await arcApi.planner.createSession({
        title: title.trim(),
        subject: subject.trim() || 'General',
        dateIso,
        start,
        minutes: Number(minutes) || 45,
      })
      setTitle('')
      setFormOpen(false)
      loadPlanner()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not schedule session.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    try {
      await arcApi.planner.deleteSession(id)
      setSessions((prev) => prev.filter((s) => s._id !== id))
    } catch {
      // ignore
    }
  }

  const totalMinutes = sessions.reduce((sum, s) => sum + (s.minutes || 0), 0)
  const uniqueCategories = Array.from(new Set(sessions.map((s) => s.subject)))

  return (
    <div className="space-y-6">
      <PageHeader
        title="Task Scheduler"
        description="Schedule tasks, manage dependencies, handle delayed actions, and keep deadlines on track."
        action={
          <Button size="sm" onClick={() => setFormOpen((v) => !v)}>
            <Plus size={15} aria-hidden="true" />
            {formOpen ? 'Close form' : 'Schedule a task'}
          </Button>
        }
      />

      {formOpen ? (
        <Card className="p-5">
          <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-[13px] font-semibold text-ink">Task title</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Run weekly research digest"
                className="h-10.5 w-full rounded-control border border-line bg-surface-elevated px-3.5 text-[14px] text-ink focus:border-primary focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-semibold text-ink">Category</span>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="General"
                className="h-10.5 w-full rounded-control border border-line bg-surface-elevated px-3.5 text-[14px] text-ink focus:border-primary focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-semibold text-ink">Date</span>
              <input
                type="date"
                value={dateIso}
                onChange={(e) => setDateIso(e.target.value)}
                className="num h-10.5 w-full rounded-control border border-line bg-surface-elevated px-3 text-[13px] text-ink focus:border-primary focus:outline-none"
              />
            </label>
            <div className="flex items-end gap-2">
              <label className="block flex-1">
                <span className="mb-1.5 block text-[13px] font-semibold text-ink">Time</span>
                <input
                  type="time"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  className="num h-10.5 w-full rounded-control border border-line bg-surface-elevated px-2.5 text-[13px] text-ink focus:border-primary focus:outline-none"
                />
              </label>
              <label className="block w-[74px]">
                <span className="mb-1.5 block text-[13px] font-semibold text-ink">Min</span>
                <input
                  type="number"
                  min={5}
                  max={480}
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                  className="num h-10.5 w-full rounded-control border border-line bg-surface-elevated px-2.5 text-[13px] text-ink focus:border-primary focus:outline-none"
                />
              </label>
            </div>
            <div className="flex items-center justify-end gap-2 sm:col-span-2 lg:col-span-5">
              {error ? <span className="mr-auto text-[12.5px] text-danger">{error}</span> : null}
              <Button type="button" variant="secondary" size="sm" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={saving || !title.trim()}>
                {saving ? 'Saving…' : 'Save task'}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {/* ── KPI Summary (100% live from MongoDB) ─────────────── */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <StatBlock
            label="Scheduled Tasks"
            value={sessions.length}
            sub={sessions.length ? 'stored in MongoDB' : 'none scheduled yet'}
            icon={<CalendarDays size={16} />}
            tone="blue"
          />
        </Card>
        <Card className="p-5">
          <StatBlock
            label="Planned Duration"
            value={`${(totalMinutes / 60).toFixed(1)} h`}
            sub={`${totalMinutes} minutes total`}
            icon={<Clock size={16} />}
          />
        </Card>
        <Card className="p-5">
          <StatBlock
            label="Active Objectives"
            value={goals.filter((g) => g.status === 'Active').length}
            sub={`${goals.length} total objectives`}
            icon={<Target size={16} />}
            tone="success"
          />
        </Card>
        <Card className="p-5">
          <StatBlock
            label="Categories"
            value={uniqueCategories.length}
            sub={uniqueCategories.length ? uniqueCategories.join(', ') : 'none yet'}
            icon={<ListChecks size={16} />}
          />
        </Card>
      </div>

      {/* ── Scheduled Tasks ──────────────────────────────────── */}
      <Card>
        <CardHeader
          title="Scheduled Tasks"
          subtitle="Tasks you explicitly created in your workspace"
          action={<Pill tone="neutral">{sessions.length} scheduled</Pill>}
        />
        {loading ? (
          <p className="border-t border-line px-5 py-8 text-center text-[13.5px] text-muted">
            Loading schedule…
          </p>
        ) : sessions.length === 0 ? (
          <div className="border-t border-line p-6">
            <EmptyState
              icon={<CalendarDays size={20} />}
              title="No scheduled tasks yet"
              body="Click “Schedule a task” above to add a delayed or timed action, or assign an autonomous objective from the Dashboard."
            />
          </div>
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {sessions.map((s) => (
              <li key={s._id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <div className="flex min-w-0 items-center gap-4">
                  <div className="w-[74px] shrink-0">
                    <p className="num text-[14px] font-semibold text-ink">{s.start}</p>
                    <p className="num text-[11.5px] text-muted">{s.minutes} min</p>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-medium text-ink">{s.title}</p>
                    <p className="num mt-0.5 text-[12px] text-muted">
                      {s.day}, {s.dateLabel} · {s.subject}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Pill tone="neutral">{s.subject}</Pill>
                  <button
                    type="button"
                    onClick={() => void handleDelete(s._id)}
                    aria-label={`Delete ${s.title}`}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-danger-fill hover:text-danger"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* ── Deadlines from real Objectives ───────────────────── */}
      <Card>
        <CardHeader
          title="Upcoming Deadlines"
          subtitle="Generated from your active objectives and deadlines"
        />
        {goals.length === 0 && deadlines.length === 0 ? (
          <div className="border-t border-line p-6">
            <EmptyState
              icon={<Flag size={20} />}
              title="No upcoming deadlines"
              body="Assign an autonomous objective on the Dashboard to automatically track its deadline here."
            />
            <div className="mt-4 flex justify-center">
              <Link to="/app">
                <Button size="sm" variant="secondary">
                  Go to Dashboard
                  <ArrowRight size={14} aria-hidden="true" />
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {goals.map((g) => (
              <li key={g._id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <div className="flex min-w-0 items-start gap-3">
                  <GlyphPlate tone={g.status === 'Completed' ? 'success' : 'blue'} size={34}>
                    <Flag size={15} />
                  </GlyphPlate>
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-medium text-ink">{g.title}</p>
                    <p className="num mt-0.5 text-[12px] text-muted">
                      Due {g.deadlineLabel} · {g.completion}% complete
                    </p>
                  </div>
                </div>
                <StatusBadge status={g.status === 'Completed' ? 'completed' : 'running'} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
