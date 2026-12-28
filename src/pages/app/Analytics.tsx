import { useEffect, useState } from 'react'
import { ArrowRight, Clock, Flame, RefreshCw, Target, TriangleAlert } from 'lucide-react'
import { Button, Card, CardHeader, PageHeader, Pill, StatBlock } from '../../components/ui'
import { LineSeries, MasteryBars } from '../../components/charts'
import type { SeriesPoint } from '../../components/charts'
import {
  activityLog,
  analyticsSummary,
  goal,
  scoreHistory,
  topicMastery,
  weekProgress,
} from '../../lib/data'

const tabs = [
  { id: 'overview', label: 'Overview' },
  { id: 'topics', label: 'Topics' },
  { id: 'performance', label: 'Performance' },
  { id: 'activity', label: 'Activity' },
] as const

type TabId = (typeof tabs)[number]['id']

const kindDots: Record<string, string> = {
  ok: 'bg-success',
  warn: 'bg-warning',
  info: 'bg-primary',
}

/** Mastery bars at the larger scale the Topics view needs. */
function MasteryRows({ rows }: { rows: { topic: string; mastery: number }[] }) {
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
            aria-label={`${row.topic} mastery ${row.mastery} percent`}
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
  const [activityNotice, setActivityNotice] = useState(false)

  // Derived straight from the dataset — nothing here is hand-typed.
  const weekAvg = Math.round(weekProgress.reduce((sum, d) => sum + d.you, 0) / weekProgress.length)
  const peakDay = weekProgress.reduce((best, d) => (d.you > best.you ? d : best), weekProgress[0])
  const scoreSeries: SeriesPoint[] = scoreHistory.map((s) => ({ label: s.label, you: s.score }))
  const firstScore = scoreHistory[0]
  const lastScore = scoreHistory[scoreHistory.length - 1]
  const scoreDelta = lastScore.score - firstScore.score

  return (
    <div className="space-y-6">
      <PageHeader title="Evaluation Metrics" description="Autonomous completion rate, recovery, scheduling accuracy, deadline adherence, and interventions" />

      <div role="tablist" aria-label="Analytics views" className="flex gap-1 overflow-x-auto">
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
              <CardHeader title="Task Completion Rate" subtitle="Daily autonomous execution performance against target SLA" />
              <div className="px-5 pb-5">
                <LineSeries data={weekProgress} markerLabel={`${goal.completion}%`} />
                <p className="num mt-4 border-t border-line pt-4 text-[13px] text-muted">
                  7-day average {weekAvg}% · peak {peakDay.you}% on {peakDay.label} · goal completion{' '}
                  {goal.completion}%
                </p>
              </div>
            </Card>

            <Card>
              <CardHeader title="Top Workflows" subtitle="Reliability across your active background pipelines" />
              <div className="px-5 pb-6">
                <MasteryBars rows={topicMastery} />
              </div>
            </Card>
          </div>
        ) : null}

        {tab === 'topics' ? (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Card>
              <CardHeader title="Workflow Reliability" subtitle="Success rate per workflow, from checkpoints and verification checks" />
              <div className="px-5 pb-6">
                <MasteryRows rows={topicMastery} />
              </div>
            </Card>

            <Card>
              <CardHeader title="Optimization Focus" />
              <div className="px-5 pb-5">
                <p className="text-[16px] font-semibold tracking-[-0.01em] text-ink">
                  {analyticsSummary.weakTopic}
                </p>
                <div className="mt-2.5">
                  <Pill tone="warning">
                    <TriangleAlert size={12} strokeWidth={2.5} aria-hidden="true" />
                    Needs practice
                  </Pill>
                </div>
                <p className="mt-3 text-[14px] leading-relaxed text-muted">
                  Your lowest-scoring topic, so the agent has re-ranked your study plan: {analyticsSummary.weakTopic}{' '}
                  practice now comes first in the next sessions, and mastery is re-checked after the next quiz.
                </p>
                <div className="mt-4 border-t border-line pt-3.5">
                  <Button variant="ghost" size="sm" onClick={() => setTab('activity')}>
                    View in activity log
                    <ArrowRight size={15} aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        ) : null}

        {tab === 'performance' ? (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Card>
              <CardHeader title="Quality Score Trend" subtitle="Relevance and verification score across recent runs" />
              <div className="px-5 pb-5">
                <LineSeries data={scoreSeries} showLegend={false} markerLabel={`${lastScore.score}%`} />
                <p className="num mt-4 border-t border-line pt-4 text-[13px] text-muted">
                  First {firstScore.score}% → latest {lastScore.score}% · {scoreDelta >= 0 ? '+' : ''}
                  {scoreDelta} points since {firstScore.label}
                </p>
              </div>
            </Card>

            <Card>
              <CardHeader title="This Week" />
              <div className="border-t border-line">
                <div className="px-5 py-4">
                  <StatBlock
                    label="Plan completion"
                    value={`${analyticsSummary.completion}%`}
                    sub="of the active goal"
                    icon={<Target size={18} />}
                    tone="blue"
                  />
                </div>
                <div className="border-t border-line px-5 py-4">
                  <StatBlock
                    label="Study streak"
                    value={analyticsSummary.streakDays}
                    sub="days in a row"
                    icon={<Flame size={18} />}
                    tone="success"
                  />
                </div>
                <div className="border-t border-line px-5 py-4">
                  <StatBlock
                    label="Hours this week"
                    value={analyticsSummary.hoursThisWeek}
                    sub="focused study time"
                    icon={<Clock size={18} />}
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
              subtitle="What your background agent executed and recovered today"
              action={
                <Button variant="ghost" size="sm" onClick={() => setActivityNotice(true)}>
                  <RefreshCw size={15} aria-hidden="true" />
                  Refresh
                </Button>
              }
            />
            <ul className="border-t border-line">
              {activityLog.map((entry, index) => (
                <li
                  key={entry.id}
                  className={`flex items-start gap-3 px-5 py-3.5 ${
                    index < activityLog.length - 1 ? 'border-b border-line' : ''
                  }`}
                >
                  <span
                    className={`mt-[7px] h-2 w-2 shrink-0 rounded-full ${kindDots[entry.kind] ?? 'bg-line-strong'}`}
                    aria-hidden="true"
                  />
                  <p className="min-w-0 flex-1 text-[14.5px] leading-snug text-ink">{entry.text}</p>
                  <time className="num shrink-0 text-[12.5px] text-muted">{entry.time}</time>
                </li>
              ))}
            </ul>
            {activityNotice ? (
              <div className="border-t border-line px-5 py-4">
                <p
                  role="status"
                  className="rounded-control bg-warning-fill px-3.5 py-2.5 text-[13px] font-medium text-warning"
                >
                  Activity cannot be refreshed in this demo build — this view reads the bundled dataset instead of a
                  live agent feed.
                </p>
              </div>
            ) : null}
          </Card>
        ) : null}
      </div>

      <p className="text-[13px] text-muted">
        Synthetic demonstration data — this build is frontend-only, so every figure comes from the bundled dataset.
      </p>
    </div>
  )
}
