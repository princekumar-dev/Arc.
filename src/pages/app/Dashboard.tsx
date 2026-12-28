import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  FileUp,
  Flag,
  ListChecks,
  Plus,
  Target,
} from 'lucide-react'
import { Button, Card, CardHeader, GlyphPlate, PageHeader, Pill, StatBlock } from '../../components/ui'
import { LineSeries, ProgressRing, TaskBar } from '../../components/charts'
import { NewObjectiveCard } from '../../components/NewObjectiveCard'
import { arcApi } from '../../lib/api'
import {
  activeGoals as fallbackActiveGoals,
  agentStatus,
  goal as fallbackGoal,
  queueCounts as fallbackQueueCounts,
  student as fallbackStudent,
  tasks as fallbackTasks,
  tasksToday,
  weekProgress as fallbackWeekProgress,
} from '../../lib/data'

const quickActions = [
  { label: 'Schedule Task', hint: 'Task Scheduler', icon: Target, to: '/app/planner' },
  { label: 'Add Sources', hint: 'Sources & Context', icon: FileUp, to: '/app/documents' },
  { label: 'Review Checks', hint: 'Checks & Validation', icon: ListChecks, to: '/app/assessments' },
  { label: 'View Reports', hint: 'Completion Reports', icon: BarChart3, to: '/app/reports' },
]

interface DashboardLiveData {
  student?: { fullName?: string; name?: string }
  activeGoals?: number
  goal?: { title: string; daysLeft: number; completion: number; tasks?: Array<{ status: string; title: string; progress?: number }> } | null
  runningTask?: { title: string; progress?: number } | null
  queueCounts?: { completed: number; running: number; pending: number; failed: number }
  weekProgress?: Array<{ label: string; you: number; classAvg: number }>
  nextDeadline?: { title: string; dueLabel: string; daysLeft: number } | null
}

export default function Dashboard() {
  useEffect(() => {
    document.title = 'Dashboard — Arc'
  }, [])

  const [live, setLive] = useState<DashboardLiveData | null>(null)

  function loadLive() {
    arcApi
      .dashboard()
      .then((data) => {
        setLive(data as DashboardLiveData)
      })
      .catch(() => {
        // silent fallback
      })
  }

  useEffect(() => {
    loadLive()
  }, [])

  const displayName =
    live?.student?.fullName?.split(' ')[0] ||
    live?.student?.name ||
    (() => {
      try {
        const saved = JSON.parse(window.localStorage.getItem('arc-user') || 'null')
        return saved?.fullName?.split(' ')[0] || saved?.name || fallbackStudent.name
      } catch {
        return fallbackStudent.name
      }
    })()
  const activeGoals = live ? (live.activeGoals ?? 0) : fallbackActiveGoals
  const goalTitle = live ? (live.goal?.title ?? 'No active objective yet') : fallbackGoal.title
  const daysLeft = live ? (live.goal?.daysLeft ?? 0) : fallbackGoal.daysLeft
  const completion = live ? (live.goal?.completion ?? 0) : fallbackGoal.completion
  const queueCounts = live
    ? (live.queueCounts ?? { completed: 0, running: 0, pending: 0, failed: 0 })
    : fallbackQueueCounts
  const runningTask = live
    ? live.runningTask ?? null
    : (fallbackTasks.find((t) => t.status === 'running') ?? null)
  const totalTasks = live ? (live.goal?.tasks?.length ?? 0) : fallbackTasks.length
  const doneToday = live ? queueCounts.completed : queueCounts.completed
  const weekProgress = live ? (live.weekProgress ?? []) : fallbackWeekProgress
  const deadline = live
    ? live.nextDeadline ?? null
    : {
        title: 'DSA Final Revision',
        dueLabel: 'Dec 30, 2026',
        daysLeft: fallbackGoal.daysLeft,
      }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title={`Good afternoon, ${displayName}`}
        description="Your autonomous background agent is planning, scheduling, and executing your active objectives."
        action={
          <div className="flex items-center gap-2.5">
            <Link to="/app/planner">
              <Button size="sm">
                <Plus size={15} aria-hidden="true" />
                New Objective
              </Button>
            </Link>
          </div>
        }
      />

      {/* ── Live agent status strip ───────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-line bg-navy px-5 py-4 text-on-navy">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy-soft text-primary">
            <Bot size={17} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-success nn-pulse-soft" aria-hidden="true" />
              <p className="num text-[11px] uppercase tracking-[0.08em] text-on-navy-muted">
                {agentStatus.state} · {agentStatus.checkpoint}
              </p>
            </div>
            <p className="mt-0.5 truncate text-[14.5px] font-medium text-on-navy">
              Working on: {runningTask?.title ?? 'Idle — awaiting objective'} ({runningTask?.progress ?? 0}%)
            </p>
          </div>
        </div>
        <Link to="/app/agent" className="shrink-0">
          <Button size="sm" variant="onDark">
            Inspect Agent
            <ArrowRight size={14} aria-hidden="true" />
          </Button>
        </Link>
      </div>

      {/* ── Natural-Language Objective Creator (wired to MongoDB Atlas) */}
      <NewObjectiveCard onCreated={() => loadLive()} />

      {/* ── Headline KPI numbers ─────────────────────────────── */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <Card className="p-5">
          <StatBlock
            label="Active Goals"
            value={activeGoals}
            sub={activeGoals > 0 ? `${goalTitle.slice(0, 38)} · due in ${daysLeft}d` : 'Assign an objective above to begin'}
            icon={<Target size={16} />}
            tone="blue"
          />
        </Card>

        <Card className="p-5">
          <StatBlock
            label="Tasks Today"
            value={live ? queueCounts.running + queueCounts.pending + queueCounts.completed : tasksToday}
            sub={`${doneToday} of ${totalTasks} plan tasks finished`}
            icon={<CheckCircle2 size={16} />}
          />
        </Card>

        <Card className="p-5">
          <StatBlock
            label="Completion"
            value={`${completion}%`}
            sub={`${queueCounts.running} running · ${queueCounts.pending} pending`}
            icon={<BarChart3 size={16} />}
            tone="success"
          />
        </Card>
      </div>

      {/* ── Progress + Next Deadline ─────────────────────────── */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader
            title="Execution Progress"
            subtitle="Daily autonomous task completion rate vs baseline target"
            action={
              <Link
                to="/app/analytics"
                className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-full border border-line bg-surface-elevated text-muted transition-colors hover:border-line-strong hover:text-primary"
                aria-label="Open progress analytics"
              >
                <ArrowRight size={15} />
              </Link>
            }
          />
          <div className="flex flex-col gap-6 border-t border-line px-5 py-6 md:flex-row md:items-center">
            <div className="flex shrink-0 justify-center md:w-[152px]">
              <ProgressRing value={completion} size={132} stroke={11} label="of plan" />
            </div>
            <div className="min-w-0 flex-1">
              <LineSeries data={weekProgress} height={180} markerLabel={`${completion}%`} />
            </div>
          </div>
        </Card>

        <Card className="flex flex-col">
          <CardHeader title="Next Deadline" subtitle="Prioritized by the task scheduler" />
          <div className="flex items-start gap-3.5 border-t border-line px-5 pt-5">
            <GlyphPlate tone="warning" size={38}>
              <Flag size={16} />
            </GlyphPlate>
            <div className="min-w-0">
              <p className="font-editorial text-[20px] leading-snug text-ink">
                {deadline ? deadline.title : 'No upcoming deadlines'}
              </p>
              <p className="num mt-1 text-[12.5px] text-muted">
                {deadline ? deadline.dueLabel : 'Create an objective to schedule'}
              </p>
              <div className="mt-3">
                <Pill tone={deadline ? 'warning' : 'neutral'}>
                  {deadline ? `${deadline.daysLeft} days left` : 'Clear schedule'}
                </Pill>
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-line px-5 py-4">
            <div className="flex items-baseline justify-between gap-2">
              <p className="num text-[11px] uppercase tracking-[0.06em] text-muted">Current task</p>
              <p className="num text-[12px] text-primary">{runningTask?.progress ?? 0}%</p>
            </div>
            <p className="mt-1.5 truncate text-[14px] font-medium text-ink">
              {runningTask?.title ?? 'No task running'}
            </p>
            <div className="mt-2.5">
              <TaskBar value={runningTask?.progress ?? 0} live />
            </div>
          </div>

          <div className="mt-auto border-t border-line p-5">
            <Link to="/app/planner" className="block">
              <Button variant="secondary" className="w-full">
                Open Task Scheduler
                <ArrowRight size={15} aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </Card>
      </div>

      {/* ── Quick actions ────────────────────────────────────── */}
      <Card>
        <CardHeader title="Quick Actions" subtitle="Jump straight into your background execution workflow" />
        <div className="grid gap-px overflow-hidden rounded-b-card border-t border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
          {quickActions.map((a) => (
            <Link
              key={a.label}
              to={a.to}
              className="group flex items-center gap-3.5 bg-surface px-5 py-4.5 transition-colors hover:bg-surface-soft"
            >
              <GlyphPlate>
                <a.icon size={15} />
              </GlyphPlate>
              <div className="min-w-0">
                <span className="block text-[14px] font-medium text-ink">{a.label}</span>
                <span className="num block text-[10.5px] uppercase tracking-[0.06em] text-muted">{a.hint}</span>
              </div>
              <ArrowRight
                size={15}
                className="ml-auto text-line-strong transition-all duration-150 ease-out-expo group-hover:translate-x-0.5 group-hover:text-primary"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </Card>
    </div>
  )
}
