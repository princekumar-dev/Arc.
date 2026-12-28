import { useEffect, useState } from 'react'
import { arcApi } from '../../lib/api'
import { Bot, Target, Trophy, TriangleAlert } from 'lucide-react'
import {
  Button,
  Card,
  CardHeader,
  GlyphPlate,
  PageHeader,
  Pill,
  StatBlock,
} from '../../components/ui'
import { analyticsSummary, weeklyReport } from '../../lib/data'

/* ── Period selector ───────────────────────────────────────── */

const tabs = [
  { id: 'week', label: 'This week' },
  { id: 'last', label: 'Last week' },
  { id: 'month', label: 'This month' },
  { id: 'custom', label: 'Custom' },
] as const

type PeriodId = (typeof tabs)[number]['id']

interface Highlight {
  icon: typeof Target
  title: string
  body: string
}

interface PeriodReport {
  title: string
  range: string
  summary: string
  stats: { label: string; value: string; sub: string }[]
  labels: string[]
  series: number[]
  previous: number[]
  chartTitle: string
  seriesLabels: [string, string]
  subjects: { label: string; value: number }[]
  highlights: Highlight[]
}

const reports: Record<PeriodId, PeriodReport> = {
  week: {
    title: `Learning report · Dec 22–28, 2026`,
    range: 'Dec 22 – Dec 28, 2026',
    summary: `${weeklyReport.headline} Retention across your quizzes averaged ${weeklyReport.accuracy}%, and two evenings finished below the 90-minute target.`,
    stats: [
      { label: 'Hours studied', value: `${weeklyReport.focusHours} h`, sub: '1.4 h more than last week' },
      { label: 'Sessions', value: '18', sub: `${weeklyReport.tasksCompleted} of ${weeklyReport.tasksPlanned} planned tasks done` },
      { label: 'Retention', value: `${weeklyReport.accuracy}%`, sub: 'across 5 quizzes' },
      { label: 'New concepts', value: '12', sub: 'added to your notes' },
    ],
    labels: ['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon'],
    series: [1.1, 1.4, 0.7, 1.6, 1.5, 1.8, 1.3],
    previous: [0.9, 1.2, 1.1, 0.8, 1.4, 1.6, 1.0],
    chartTitle: 'Study time this week vs last week',
    seriesLabels: ['This week', 'Last week'],
    subjects: [
      { label: 'DSA', value: 5.2 },
      { label: 'ML', value: 2.1 },
      { label: 'DBMS', value: 1.4 },
      { label: 'Web Dev', value: 0.7 },
    ],
    highlights: [
      { icon: Trophy, title: 'Strongest day', body: 'Saturday — 1.8 hours and every planned session closed.' },
      { icon: Target, title: 'Best retention', body: 'Linked lists at 92% on the Dec 26 quiz, your highest in two weeks.' },
      { icon: TriangleAlert, title: 'Needs attention', body: `${analyticsSummary.weakTopic} is still the weakest area and was flagged again on Dec 27.` },
      { icon: Bot, title: 'Agent activity', body: '12 changes applied inside your autonomy level; 6 proposals came to you.' },
    ],
  },
  last: {
    title: 'Learning report · Dec 15–21, 2026',
    range: 'Dec 15 – Dec 21, 2026',
    summary:
      'A quieter week: 8.0 hours across 15 sessions, with two evenings skipped. DSA mastery moved from 71% to 78% after the baseline quiz, while retention dipped mid-week and recovered by Sunday.',
    stats: [
      { label: 'Hours studied', value: '8.0 h', sub: '0.6 h more than the week before' },
      { label: 'Sessions', value: '15', sub: '2 evenings skipped' },
      { label: 'Retention', value: '79%', sub: 'across 4 quizzes' },
      { label: 'New concepts', value: '9', sub: 'added to your notes' },
    ],
    labels: ['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon'],
    series: [0.9, 1.2, 1.1, 0.8, 1.4, 1.6, 1.0],
    previous: [1.0, 1.1, 0.9, 1.2, 1.3, 1.4, 0.9],
    chartTitle: 'Study time last week vs the week before',
    seriesLabels: ['Last week', 'Week before'],
    subjects: [
      { label: 'DSA', value: 4.4 },
      { label: 'ML', value: 1.8 },
      { label: 'DBMS', value: 1.2 },
      { label: 'Web Dev', value: 0.6 },
    ],
    highlights: [
      { icon: Trophy, title: 'Strongest day', body: 'Sunday — 1.6 hours, closing the week above target.' },
      { icon: Target, title: 'Best retention', body: 'Baseline quiz at 71%, the first solid read on your starting point.' },
      { icon: TriangleAlert, title: 'Needs attention', body: 'Wednesday and Friday both finished under an hour.' },
      { icon: Bot, title: 'Agent activity', body: '9 changes applied; one proposal rejected by you.' },
    ],
  },
  month: {
    title: 'Learning report · December 2026',
    range: 'Dec 1 – Dec 28, 2026',
    summary:
      'Since Dec 1 you have logged 31.6 hours across 62 sessions, and the pace has risen sharply in the last ten days ahead of the exam. Retention across all subjects averages 81%. DBMS and Web Dev together received under a quarter of the time.',
    stats: [
      { label: 'Hours studied', value: '31.6 h', sub: '4.8 h more than November' },
      { label: 'Sessions', value: '62', sub: `${analyticsSummary.streakDays}-day streak right now` },
      { label: 'Retention', value: '81%', sub: 'across 14 quizzes' },
      { label: 'New concepts', value: '34', sub: 'added to your notes' },
    ],
    labels: ['W1', 'W2', 'W3', 'W4'],
    series: [6.2, 7.4, 8.6, 9.4],
    previous: [5.8, 6.9, 7.9, 7.4],
    chartTitle: 'Study time this month vs last month',
    seriesLabels: ['This month', 'Last month'],
    subjects: [
      { label: 'DSA', value: 16.8 },
      { label: 'ML', value: 7.2 },
      { label: 'DBMS', value: 4.9 },
      { label: 'Web Dev', value: 2.7 },
    ],
    highlights: [
      { icon: Trophy, title: 'Strongest day', body: 'Dec 26 — 2.1 hours and a 92% linked-lists quiz.' },
      { icon: Target, title: 'Best retention', body: 'DSA at 92% mastery, up from 71% at the start of the month.' },
      { icon: TriangleAlert, title: 'Needs attention', body: 'Web Dev received 2.7 hours all month, the smallest share.' },
      { icon: Bot, title: 'Agent activity', body: '41 changes applied; 18 proposals reviewed by you.' },
    ],
  },
  custom: {
    title: 'Learning report · Dec 24–28, 2026',
    range: 'Dec 24 – Dec 28, 2026',
    summary:
      'A five-day window you picked yourself: 6.5 hours over 12 sessions, almost all of it DSA ahead of Wednesday’s exam. Retention is the highest of any range at 86%. Monday is still in progress, so today’s bar is partial.',
    stats: [
      { label: 'Hours studied', value: '6.5 h', sub: 'today still in progress' },
      { label: 'Sessions', value: '12', sub: '3 of them today' },
      { label: 'Retention', value: '86%', sub: 'across 3 quizzes' },
      { label: 'New concepts', value: '7', sub: 'added to your notes' },
    ],
    labels: ['Thu', 'Fri', 'Sat', 'Sun', 'Mon'],
    series: [1.6, 1.5, 1.8, 1.3, 0.3],
    previous: [1.2, 1.4, 1.6, 1.0, 0.9],
    chartTitle: 'Study time · Dec 24–28 vs the five days before',
    seriesLabels: ['Selected range', 'Previous range'],
    subjects: [
      { label: 'DSA', value: 4.1 },
      { label: 'ML', value: 1.2 },
      { label: 'DBMS', value: 0.8 },
      { label: 'Web Dev', value: 0.4 },
    ],
    highlights: [
      { icon: Trophy, title: 'Strongest day', body: 'Saturday — 1.8 hours of graph practice.' },
      { icon: Target, title: 'Best retention', body: '86% across three quizzes, your best read on any range.' },
      { icon: TriangleAlert, title: 'Needs attention', body: 'Today is only 0.3 hours in — the 90-minute target still needs 72 more minutes.' },
      { icon: Bot, title: 'Agent activity', body: '5 changes applied; one proposal waiting in the approval centre.' },
    ],
  },
}

/* ── Charts (inline, token-matched) ────────────────────────── */

function StudyAreaChart({
  labels,
  series,
  previous,
  seriesLabels,
}: {
  labels: string[]
  series: number[]
  previous: number[]
  seriesLabels: [string, string]
}) {
  const w = 560
  const h = 210
  const padL = 36
  const padR = 12
  const padT = 16
  const padB = 28
  const innerW = w - padL - padR
  const innerH = h - padT - padB
  const top = Math.max(1, Math.ceil(Math.max(...series, ...previous) * 1.15 * 2) / 2)

  const x = (i: number) => padL + (innerW * i) / Math.max(1, labels.length - 1)
  const y = (v: number) => padT + innerH * (1 - v / top)
  const path = (vals: number[]) =>
    vals.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const area = `${path(series)} L${x(labels.length - 1).toFixed(1)},${(padT + innerH).toFixed(1)} L${padL},${(padT + innerH).toFixed(1)} Z`
  const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1))
  const total = (vals: number[]) => vals.reduce((sum, v) => sum + v, 0).toFixed(1)

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full"
        style={{ height: h }}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${seriesLabels[0]} ${total(series)} hours, ${seriesLabels[1]} ${total(previous)} hours, by ${labels.join(', ')}.`}
      >
        {[0, 0.5, 1].map((t) => {
          const gy = padT + innerH * t
          return (
            <g key={t}>
              <line
                x1={padL}
                x2={w - padR}
                y1={gy}
                y2={gy}
                stroke="var(--color-line)"
                strokeWidth="1"
                strokeDasharray={t === 1 ? '0' : '3 4'}
              />
              <text
                x={padL - 8}
                y={gy + 3.5}
                textAnchor="end"
                className="num"
                fontSize="10"
                fill="var(--color-muted)"
              >
                {fmt(top * (1 - t))}
              </text>
            </g>
          )
        })}

        <path d={area} fill="var(--color-primary)" fillOpacity="0.1" />

        <path
          d={path(previous)}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="2"
          strokeDasharray="5 5"
          strokeLinecap="round"
        />
        <path
          d={path(series)}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {series.map((v, i) => (
          <circle
            key={`${labels[i]}-${i}`}
            cx={x(i)}
            cy={y(v)}
            r={i === series.length - 1 ? 4 : 2.5}
            fill={i === series.length - 1 ? 'var(--color-primary)' : 'var(--color-surface)'}
            stroke="var(--color-primary)"
            strokeWidth="2"
          />
        ))}

        {labels.map((l, i) => (
          <text
            key={l}
            x={x(i)}
            y={h - 8}
            textAnchor="middle"
            className="num"
            fontSize="10.5"
            fill="var(--color-muted)"
          >
            {l}
          </text>
        ))}
      </svg>

      <div className="mt-3 flex flex-wrap items-center gap-5 text-[12.5px] text-muted">
        <span className="inline-flex items-center gap-2">
          <span className="h-[3px] w-5 rounded-full bg-primary" aria-hidden="true" />
          {seriesLabels[0]}
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="h-[3px] w-5 rounded-full [background-image:repeating-linear-gradient(90deg,var(--color-accent)_0_5px,transparent_5px_9px)]"
            aria-hidden="true"
          />
          {seriesLabels[1]}
        </span>
      </div>
    </div>
  )
}

function SubjectBars({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1)
  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[14px] font-medium text-ink">{r.label}</span>
            <span className="num text-[13.5px] text-muted">{r.value.toFixed(1)} h</span>
          </div>
          <div
            className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-surface-strong"
            role="img"
            aria-label={`${r.label}: ${r.value} hours`}
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out-expo"
              style={{ width: `${(r.value / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}

/* ── Page ──────────────────────────────────────────────────── */

export default function Reports() {
  useEffect(() => {
    document.title = 'Completion Reports — Arc'
  }, [])

  const [active, setActive] = useState<PeriodId>('week')
  const [exportNote, setExportNote] = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [downloadError, setDownloadError] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [liveReports, setLiveReports] = useState<
    Array<{
      _id: string
      title: string
      date: string
      headline: string
      objectiveText?: string
      taskResults?: Array<{
        taskId: string
        title: string
        status: string
        durationMin?: number
        dependsOn?: string[]
        checkpoint?: string
        output?: string
      }>
      tasksCompleted: number
      tasksPlanned: number
      accuracy: number
      focusHours: number
    }>
  >([])
  const report = reports[active]

  async function handleDownload(r: { _id: string; title: string }) {
    setDownloadingId(r._id)
    setDownloadError(null)
    try {
      const token = window.localStorage.getItem('arc-auth-token')
      const resp = await fetch(arcApi.reports.downloadUrl(r._id), {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!resp.ok) {
        const body = await resp.json().catch(() => null)
        throw new Error(body?.error?.message || `Download failed (${resp.status})`)
      }
      const blob = await resp.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const safeName = r.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      a.href = url
      a.download = `${safeName || 'arc-report'}.md`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Could not download report.')
    } finally {
      setDownloadingId(null)
    }
  }

  useEffect(() => {
    arcApi.reports
      .list()
      .then((res) => {
        const data = res as { reports?: typeof liveReports }
        if (data?.reports) setLiveReports(data.reports)
      })
      .catch(() => {
        // silent fallback
      })
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Completion Reports"
        description="Automated completion summaries, SLA metrics, and audit logs — ready to inspect or export."
        action={<Pill tone="neutral">Updated 12:05 · Dec 28</Pill>}
      />



      {/* ── Auto-generated completion reports from live background runs ── */}
      {liveReports.length > 0 ? (
        <Card>
          <CardHeader
            title="Generated Completion Reports"
            subtitle="Auto-created when background DAG objectives finish"
            action={<Pill tone="success">{liveReports.length} saved</Pill>}
          />
          <ul className="divide-y divide-line border-t border-line">
            {liveReports.map((r) => {
              const isOpen = expandedId === r._id
              return (
                <li key={r._id} className="px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-[14.5px] font-semibold text-ink">{r.title}</p>
                      <p className="mt-0.5 text-[13px] text-muted">{r.headline}</p>
                      <p className="num mt-1 text-[11.5px] text-muted">
                        {r.date} · {r.tasksCompleted}/{r.tasksPlanned} tasks · {r.focusHours}h · {r.accuracy}% accuracy
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isOpen ? null : r._id)}
                        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
                      >
                        {isOpen ? 'Hide outcome' : 'View outcome'}
                      </button>
                      <button
                        type="button"
                        disabled={downloadingId === r._id}
                        onClick={() => void handleDownload(r)}
                        className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-control border border-line bg-surface-elevated px-3.5 text-[13px] font-semibold text-ink transition-colors hover:border-primary/40 hover:bg-primary-soft hover:text-primary disabled:opacity-60"
                      >
                        {downloadingId === r._id ? 'Downloading…' : 'Download .md'}
                      </button>
                    </div>
                  </div>

                  {isOpen ? (
                    <div className="mt-4 rounded-control border border-line bg-surface p-4">
                      {r.objectiveText ? (
                        <div className="mb-3">
                          <p className="num text-[10.5px] uppercase tracking-[0.08em] text-muted">
                            Objective
                          </p>
                          <p className="mt-1 text-[13.5px] text-ink">{r.objectiveText}</p>
                        </div>
                      ) : null}

                      <p className="num text-[10.5px] uppercase tracking-[0.08em] text-muted">
                        Executed Steps &amp; Outcome
                      </p>
                      {r.taskResults && r.taskResults.length > 0 ? (
                        <ul className="mt-2 space-y-2">
                          {r.taskResults.map((t) => (
                            <li
                              key={t.taskId}
                              className="rounded-control border border-line bg-surface-elevated px-3.5 py-2.5 text-[13px]"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <span className="num mr-2 text-[11px] font-semibold text-primary">
                                    {t.taskId}
                                  </span>
                                  <span className="font-medium text-ink">{t.title}</span>
                                  {t.dependsOn && t.dependsOn.length > 0 ? (
                                    <span className="num ml-2 text-[11px] text-muted">
                                      after {t.dependsOn.join(', ')}
                                    </span>
                                  ) : null}
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                  {t.checkpoint ? (
                                    <span className="num text-[11px] text-muted">{t.checkpoint}</span>
                                  ) : null}
                                  <Pill tone={t.status === 'completed' ? 'success' : 'neutral'}>
                                    {t.status}
                                  </Pill>
                                </div>
                              </div>
                              {t.output ? (
                                <pre className="mt-2.5 whitespace-pre-wrap rounded-control border border-line/70 bg-surface px-3 py-2 font-sans text-[12.5px] leading-relaxed text-ink/90">
                                  {t.output}
                                </pre>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-[13px] text-muted">
                          This report was generated before detailed step tracking was enabled. Complete a new objective to see the full step-by-step outcome here and in the downloaded `.md` file.
                        </p>
                      )}
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
          {downloadError ? (
            <p role="alert" className="border-t border-danger/25 bg-danger-fill px-5 py-2.5 text-[12.5px] font-medium text-danger">
              {downloadError}
            </p>
          ) : null}
        </Card>
      ) : null}

      {/* ── Period selector ──────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Report period">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={active === t.id}
            onClick={() => setActive(t.id)}
            className={`rounded-full border px-4 py-2 text-[13.5px] font-semibold transition-colors duration-150 ${
              active === t.id
                ? 'border-primary bg-primary text-on-primary'
                : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
        {active === 'custom' ? (
          <span className="num text-[12.5px] text-muted">Range: Dec 24 – Dec 28, 2026</span>
        ) : null}
      </div>

      {/* ── Report summary ───────────────────────────────────── */}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4 px-5 pt-5 pb-4">
          <div className="min-w-0">
            <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">{report.title}</h2>
            <p className="mt-2.5 max-w-[74ch] text-[14.5px] leading-relaxed text-muted">
              {report.summary}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setExportNote(true)}>
              Download PDF
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setExportNote(true)}>
              Share
            </Button>
            {exportNote ? <Pill tone="neutral">Demo — export disabled</Pill> : null}
          </div>
        </div>

        <div className="grid gap-5 border-t border-line px-5 py-5 sm:grid-cols-2 xl:grid-cols-4">
          {report.stats.map((s) => (
            <StatBlock key={s.label} label={s.label} value={s.value} sub={s.sub} />
          ))}
        </div>
      </Card>

      {/* ── Charts ───────────────────────────────────────────── */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card>
          <CardHeader title={report.chartTitle} subtitle={`Execution hours per day · ${report.range}`} />
          <div className="border-t border-line px-5 pt-5 pb-5">
            <StudyAreaChart
              labels={report.labels}
              series={report.series}
              previous={report.previous}
              seriesLabels={report.seriesLabels}
            />
          </div>
        </Card>

        <Card>
          <CardHeader title="Workflow mix" subtitle={`Hours per workflow · ${report.range}`} />
          <div className="border-t border-line px-5 pt-5 pb-5">
            <SubjectBars rows={report.subjects} />
          </div>
        </Card>
      </div>

      {/* ── Highlights ───────────────────────────────────────── */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {report.highlights.map((hl) => (
          <Card key={hl.title} className="p-5">
            <div className="flex items-start gap-3.5">
              <GlyphPlate tone="blue" size={34}>
                <hl.icon size={16} />
              </GlyphPlate>
              <div className="min-w-0">
                <p className="text-[14.5px] font-semibold text-ink">{hl.title}</p>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{hl.body}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* ── Export footer ────────────────────────────────────── */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-5">
    
          <div className="flex flex-wrap gap-2">
            {['PDF', 'CSV', 'Copy link'].map((format) => (
              <Button key={format} variant="ghost" size="sm">
                {format}
                <Pill tone="neutral" className="ml-1">
                  Demo
                </Pill>
              </Button>
            ))}
          </div>
        </div>
      </Card>
    </div>
  )
}
