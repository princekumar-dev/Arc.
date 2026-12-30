import { useEffect, useState } from 'react'
import { Clock, Flame, RefreshCw, Target, TriangleAlert } from 'lucide-react'
import { Button, Card, CardHeader, EmptyState, PageHeader, Pill, StatBlock } from '../../components/ui'
import { LineSeries, MasteryBars } from '../../components/charts'
import type { SeriesPoint } from '../../components/charts'
import { arcApi } from '../../lib/api'

const tabs = [
  { id: 'overview', label: 'Overview' },
  { id: 'workflows', label: 'Workflows' },
  { id: 'performance', label: 'Performance' },
  { id: 'activity', label: 'Activity' },
] as const

type TabId = (typeof tabs)[number]['id']

interface AnalyticsPayload {
  ps09: {
    completionRate: number
    recoveryRate: number
    schedulingCorrectness: number
    deadlineAdherence: number
    humanInterventions: number
    totalGoals: number
    totalTasks: number
    completedTasks: number
    pendingApprovals: number
  }
  summary: {
    completion: number
    streakDays: number
    hoursThisWeek: number
    weakTopic: string | null
    averageScore: number
    totalAssessments: number
    gradedCount: number
  }
  weekProgress: SeriesPoint[]
  topicMastery: { topic: string; mastery: number }[]
  scoreHistory: { label: string; score: number }[]
  recentDecisions?: { _id: string; time: string; agent: string; decision: string; state: string }[]
}

const stateDots: Record<string, string> = {
  auto: 'bg-success',
  approved: 'bg-success',
  pending: 'bg-warning',
  rejected: 'bg-danger',
}

function WorkflowRows({ rows }: { rows: { topic: string; mastery: number }[] }) {
  return (
    <ul className="space-y-5">
      {rows.map((row) => (
        <li key={row.topic}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[15.5px] font-medium text-ink">{row.topic}</span>
            <span className="num text-[14.5px] text-ink">{row.mastery}%</span>
          </div>
          <div
            className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-surface-strong"
            role="img"
            aria-label={`${row.topic} reliability ${row.mastery} percent`}
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out-expo"
              style={{ width: `${row.mastery}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}

export default function Analytics() {
  useEffect(() => {
    document.title = 'Evaluation Metrics — Arc'
  }, [])

  const [tab, setTab] = useState<TabId>('overview')
  const [data, setData] = useState<AnalyticsPayload | null>(null)
  const [loading, setLoading] = useState(true)

  const [lastUpdated, setLastUpdated] = useState<string | null>(null)

  function loadMetrics(silent = false) {
    if (!silent) setLoading(true)
    arcApi
      .analytics()
      .then((res) => {
        setData(res as AnalyticsPayload)
        setLastUpdated(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        )
      })
      .catch(() => {
        if (!silent) setData(null)
      })
      .finally(() => {
        if (!silent) setLoading(false)
      })
  }

  useEffect(() => {
    loadMetrics(false)
    const timer = window.setInterval(() => loadMetrics(true), 10000)
    return () => window.clearInterval(timer)
  }, [])

  const ps09 = data?.ps09 ?? {
    completionRate: 0,
    recoveryRate: 0,
    schedulingCorrectness: 0,
    deadlineAdherence: 0,
    humanInterventions: 0,
    totalGoals: 0,
    totalTasks: 0,
    completedTasks: 0,
    pendingApprovals: 0,
  }
  const summary = data?.summary ?? {
    completion: 0,
    streakDays: 0,
    hoursThisWeek: 0,
    weakTopic: null,
    averageScore: 0,
    totalAssessments: 0,
    gradedCount: 0,
  }
  const weekProgress = data?.weekProgress ?? []
  const workflows = data?.topicMastery ?? []
  const scoreSeries: SeriesPoint[] = (data?.scoreHistory ?? []).map((s) => ({
    label: s.label,
    you: s.score,
  }))
  const decisions = data?.recentDecisions ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        title="Evaluation Metrics"
        description="Autonomous completion rate, recovery, scheduling accuracy, deadline adherence, and interventions"
        action={
          <div className="flex items-center gap-2">
            <Pill tone="success">
              <span className="mr-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-success" aria-hidden="true" />
              Live{lastUpdated ? ` · ${lastUpdated}` : ''}
            </Pill>
            <Button variant="secondary" size="sm" onClick={() => loadMetrics(false)} disabled={loading}>
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
              Refresh
            </Button>
          </div>
        }
      />

      {/* ── Live PS09 Evaluation Metrics strip (MongoDB-only) ── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="p-4">
          <StatBlock
            label="Completion Rate"
            value={`${ps09.completionRate}%`}
            sub={`${ps09.completedTasks}/${ps09.totalTasks} DAG tasks`}
            icon={<Target size={15} />}
            tone="blue"
          />
        </Card>
        <Card className="p-4">
          <StatBlock
            label="Recovery Rate"
            value={`${ps09.recoveryRate}%`}
            sub="checkpoint retries"
            icon={<RefreshCw size={15} />}
            tone="success"
          />
        </Card>
        <Card className="p-4">
          <StatBlock
            label="Scheduling"
            value={`${ps09.schedulingCorrectness}%`}
            sub="valid DAG order"
            icon={<Clock size={15} />}
          />
        </Card>
        <Card className="p-4">
          <StatBlock
            label="Deadline SLA"
            value={`${ps09.deadlineAdherence}%`}
            sub={`${ps09.totalGoals} objectives`}
            icon={<Flame size={15} />}
            tone="success"
          />
        </Card>
        <Card className="p-4">
          <StatBlock
            label="Interventions"
            value={ps09.humanInterventions}
            sub={ps09.pendingApprovals > 0 ? `${ps09.pendingApprovals} pending now` : 'approval gates'}
            icon={<TriangleAlert size={15} />}
          />
        </Card>
      </div>

      <div role="tablist" aria-label="Evaluation views" className="flex gap-1 overflow-x-auto">
        {tabs.map((t) => {
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`analytics-tab-${t.id}`}
              aria-selected={active}
              aria-controls="analytics-panel"
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded-t-control border-b-2 px-3.5 py-2.5 text-[14px] font-medium transition-colors duration-150 ${
                active
                  ? 'border-primary bg-primary-soft text-primary'
                  : 'border-transparent text-muted hover:bg-surface-soft hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          )
        })}
      </div>

      <div
        role="tabpanel"
        id="analytics-panel"
        aria-labelledby={`analytics-tab-${tab}`}
        tabIndex={0}
        className="space-y-5"
      >
        {tab === 'overview' ? (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Card>
              <CardHeader
                title="Task Completion Rate"
                subtitle="Daily autonomous execution performance against target SLA"
              />
              <div className="px-5 pb-5">
                <LineSeries data={weekProgress} markerLabel={`${ps09.completionRate}%`} />
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Top Workflows"
                subtitle="Reliability across your active background pipelines"
              />
              <div className="px-5 pb-6">
                {workflows.length === 0 ? (
                  <p className="py-8 text-center text-[13px] text-muted">
                    No scored workflows yet. Complete checks to populate reliability metrics.
                  </p>
                ) : (
                  <MasteryBars rows={workflows} />
                )}
              </div>
            </Card>
          </div>
        ) : null}

        {tab === 'workflows' ? (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Card>
              <CardHeader
                title="Workflow Reliability"
                subtitle="Success rate per workflow, from checkpoints and verification checks"
              />
              <div className="px-5 pb-6">
                {workflows.length === 0 ? (
                  <EmptyState
                    icon={<Target size={20} />}
                    title="No workflow data yet"
                    body="Assign an autonomous objective and run verification checks to track workflow reliability."
                  />
                ) : (
                  <WorkflowRows rows={workflows} />
                )}
              </div>
            </Card>

            <Card>
              <CardHeader title="Optimization Focus" />
              <div className="px-5 pb-5">
                {summary.weakTopic ? (
                  <>
                    <p className="text-[16px] font-semibold tracking-[-0.01em] text-ink">
                      {summary.weakTopic}
                    </p>
                    <div className="mt-2.5">
                      <Pill tone="warning">
                        <TriangleAlert size={12} strokeWidth={2.5} aria-hidden="true" />
                        Needs review
                      </Pill>
                    </div>
                    <p className="mt-3 text-[14px] leading-relaxed text-muted">
                      Lowest-scoring workflow — the scheduler prioritizes {summary.weakTopic} next.
                    </p>
                  </>
                ) : (
                  <p className="py-4 text-[13.5px] text-muted">
                    No bottlenecks detected. All clear across active pipelines.
                  </p>
                )}
              </div>
            </Card>
          </div>
        ) : null}

        {tab === 'performance' ? (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Card>
              <CardHeader
                title="Quality Score Trend"
                subtitle="Relevance and verification score across recent runs"
              />
              <div className="px-5 pb-5">
                <LineSeries data={scoreSeries} showLegend={false} markerLabel={`${summary.averageScore}%`} />
              </div>
            </Card>

            <Card>
              <CardHeader title="Totals" />
              <div className="border-t border-line">
                <div className="px-5 py-4">
                  <StatBlock
                    label="Completed objectives"
                    value={summary.streakDays}
                    sub={`of ${ps09.totalGoals} total`}
                    icon={<Target size={18} />}
                    tone="blue"
                  />
                </div>
                <div className="border-t border-line px-5 py-4">
                  <StatBlock
                    label="Scheduled hours"
                    value={summary.hoursThisWeek}
                    sub="autonomous execution"
                    icon={<Clock size={18} />}
                  />
                </div>
                <div className="border-t border-line px-5 py-4">
                  <StatBlock
                    label="Verification checks"
                    value={summary.gradedCount}
                    sub={`of ${summary.totalAssessments} recorded`}
                    icon={<Flame size={18} />}
                    tone="success"
                  />
                </div>
              </div>
            </Card>
          </div>
        ) : null}

        {tab === 'activity' ? (
          <Card>
            <CardHeader
              title="Agent Activity"
              subtitle="Live decisions logged by your background agents"
            />
            {decisions.length === 0 ? (
              <div className="border-t border-line p-6">
                <EmptyState
                  icon={<RefreshCw size={20} />}
                  title="No activity logged yet"
                  body="Assign an objective from the Dashboard to see autonomous execution and recovery events here."
                />
              </div>
            ) : (
              <ul className="border-t border-line">
                {decisions.map((entry, index) => (
                  <li
                    key={entry._id}
                    className={`flex items-start gap-3 px-5 py-3.5 ${
                      index < decisions.length - 1 ? 'border-b border-line' : ''
                    }`}
                  >
                    <span
                      className={`mt-[7px] h-2 w-2 shrink-0 rounded-full ${stateDots[entry.state] ?? 'bg-primary'}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] leading-snug text-ink">{entry.decision}</p>
                      <p className="num mt-0.5 text-[11px] uppercase tracking-[0.05em] text-muted">
                        {entry.agent}
                      </p>
                    </div>
                    <time className="num shrink-0 text-[12.5px] text-muted">{entry.time}</time>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        ) : null}
      </div>
    </div>
  )
}
