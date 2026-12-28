import { useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Compass,
  Flag,
  LoaderCircle,
} from 'lucide-react'
import { Button, Card, GlyphPlate, Pill } from './ui'
import { arcApi } from '../lib/api'

const EXAMPLE_OBJECTIVES = [
  {
    label: 'Weekly Research Summary',
    title:
      'Prepare a weekly AI agents research summary: collect papers, evaluate relevance, summarize findings, generate PDF report, and ask approval before emailing.',
    schedule: 'weekly',
    priority: 'high',
  },
  {
    label: 'Incident Root-Cause Pipeline',
    title:
      'Monitor error logs every 6 hours, isolate recurring failures, draft a mitigation checklist, and pause for approval before notifying the team.',
    schedule: 'daily',
    priority: 'high',
  },
  {
    label: 'Delayed Checkpoint Workflow',
    title:
      'Run the weekly data sync tomorrow at 6 PM, verify output integrity, and only publish the completion report once checks pass above 95%.',
    schedule: 'delayed',
    priority: 'medium',
  },
] as const

interface CreatedPlan {
  goal: {
    _id: string
    title: string
    deadlineLabel: string
    daysLeft: number
    tasks: {
      taskId: string
      title: string
      status: string
      durationMin: number
      dependsOn: string[]
      dueLabel: string
    }[]
  }
  topologicalOrder: string[]
  priorityScore: number
  schedule: string
  priority: string
}

export function NewObjectiveCard({ onCreated }: { onCreated?: (plan: CreatedPlan) => void }) {
  const [objective, setObjective] = useState('')
  const [deadline, setDeadline] = useState('')
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('high')
  const [schedule, setSchedule] = useState<'now' | 'daily' | 'weekly' | 'delayed'>('weekly')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<CreatedPlan | null>(null)

  async function submitObjective() {
    if (!objective.trim() || loading) return
    setLoading(true)
    setError(null)
    try {
      const plan = await arcApi.planner.createGoal({
        title: objective.trim(),
        deadlineIso: deadline || undefined,
        priority,
        schedule,
      })
      setCreated(plan)
      setObjective('')
      onCreated?.(plan)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not reach the Arc API. Please ensure you are signed in and the backend is running.',
      )
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    void submitObjective()
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      void submitObjective()
    }
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <GlyphPlate tone="blue" size={36}>
            <Compass size={17} strokeWidth={1.9} aria-hidden="true" />
          </GlyphPlate>
          <div className="min-w-0">
            <h2 className="font-editorial text-[22px] font-normal leading-tight text-ink">
              Assign an Autonomous Objective
            </h2>
            <p className="mt-0.5 text-[13.5px] text-muted">
              Describe any goal in plain English. Arc maps dependencies, schedules execution, and
              persists checkpoints automatically.
            </p>
          </div>
        </div>
        <Pill tone="blue">Validated DAG</Pill>
      </div>

      {/* Quick template chips */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="num mr-0.5 text-[10.5px] uppercase tracking-[0.08em] text-muted">
          Templates
        </span>
        {EXAMPLE_OBJECTIVES.map((ex) => (
          <button
            key={ex.label}
            type="button"
            onClick={() => {
              setObjective(ex.title)
              setSchedule(ex.schedule)
              setPriority(ex.priority)
              setError(null)
            }}
            className="cursor-pointer rounded-full border border-line bg-surface-elevated px-3 py-1 text-[12px] font-medium text-muted transition-colors hover:border-primary/45 hover:bg-primary-soft hover:text-primary"
          >
            {ex.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
        <div className="relative rounded-control border border-line bg-surface-elevated transition-colors hover:border-line-strong focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
          <textarea
            rows={2}
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="e.g., Every Monday collect AI agent research papers, evaluate relevance, summarize findings, and generate a PDF report…"
            aria-label="New autonomous objective"
            className="block w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[14px] leading-relaxed text-ink placeholder:text-muted/75 focus:outline-none"
          />
          <div className="flex items-center justify-between border-t border-line/70 px-4 py-1.5">
            <span className="num text-[10.5px] text-muted">
              Ctrl + Enter to queue
            </span>
            <span className="num text-[10.5px] text-muted">
              {objective.length} chars
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Schedule pill */}
          <label className="relative inline-flex items-center">
            <Clock
              size={13.5}
              className="pointer-events-none absolute left-3 text-muted"
              aria-hidden="true"
            />
            <select
              value={schedule}
              onChange={(e) => setSchedule(e.target.value as typeof schedule)}
              aria-label="Schedule"
              className="h-9.5 cursor-pointer appearance-none rounded-full border border-line bg-surface-elevated pl-8.5 pr-8 text-[12.5px] font-medium text-ink transition-colors hover:border-line-strong focus:border-primary focus:outline-none"
            >
              <option value="now">Run: Now</option>
              <option value="delayed">Run: Tomorrow</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </select>
            <span className="pointer-events-none absolute right-3 text-[10px] text-muted" aria-hidden="true">
              ▾
            </span>
          </label>

          {/* Priority pill */}
          <label className="relative inline-flex items-center">
            <Flag
              size={13.5}
              className="pointer-events-none absolute left-3 text-muted"
              aria-hidden="true"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as typeof priority)}
              aria-label="Priority"
              className="h-9.5 cursor-pointer appearance-none rounded-full border border-line bg-surface-elevated pl-8.5 pr-8 text-[12.5px] font-medium text-ink transition-colors hover:border-line-strong focus:border-primary focus:outline-none"
            >
              <option value="high">High priority</option>
              <option value="medium">Medium priority</option>
              <option value="low">Low priority</option>
            </select>
            <span className="pointer-events-none absolute right-3 text-[10px] text-muted" aria-hidden="true">
              ▾
            </span>
          </label>

          {/* Optional deadline */}
          <label className="relative inline-flex items-center">
            <CalendarDays
              size={13.5}
              className="pointer-events-none absolute left-3 text-muted"
              aria-hidden="true"
            />
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              aria-label="Optional deadline"
              className="num h-9.5 cursor-pointer rounded-full border border-line bg-surface-elevated pl-8.5 pr-3.5 text-[12px] text-ink transition-colors hover:border-line-strong focus:border-primary focus:outline-none"
            />
          </label>

          <Button type="submit" size="sm" disabled={!objective.trim() || loading} className="ml-auto h-9.5 px-5">
            {loading ? (
              <>
                <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                Planning DAG…
              </>
            ) : (
              <>
                Plan &amp; Queue
                <ArrowRight size={14} aria-hidden="true" />
              </>
            )}
          </Button>
        </div>
      </form>

      {error ? (
        <p
          role="alert"
          className="mt-3.5 rounded-control border border-danger/25 bg-danger-fill px-3.5 py-2.5 text-[12.5px] font-medium text-danger"
        >
          {error}
        </p>
      ) : null}

      {/* Instant validated DAG output */}
      {created ? (
        <div className="mt-4 rounded-control border border-success/25 bg-success-fill/45 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-success">
              <CheckCircle2 size={15} aria-hidden="true" />
              Objective queued · DAG validated
            </span>
            <span className="num text-[11px] text-muted">
              Priority {created.priorityScore} · Order: {created.topologicalOrder.join(' → ')}
            </span>
          </div>

          <ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {created.goal.tasks.map((t) => (
              <li
                key={t.taskId}
                className="rounded-control border border-line bg-surface-elevated px-3.5 py-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="num text-[10.5px] font-semibold uppercase text-primary">
                    {t.taskId} · {t.durationMin}m
                  </span>
                  <span className="num text-[10px] text-muted">{t.dueLabel}</span>
                </div>
                <p className="mt-1 text-[12.5px] font-medium text-ink">{t.title}</p>
                {t.dependsOn.length > 0 ? (
                  <p className="num mt-0.5 text-[10px] text-muted">
                    depends on: {t.dependsOn.join(', ')}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </Card>
  )
}
