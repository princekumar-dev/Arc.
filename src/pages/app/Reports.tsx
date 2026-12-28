import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, FileText } from 'lucide-react'
import { arcApi } from '../../lib/api'
import { Button, Card, CardHeader, EmptyState, PageHeader, Pill } from '../../components/ui'

interface LiveReport {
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
}

export default function Reports() {
  useEffect(() => {
    document.title = 'Completion Reports — Arc'
  }, [])

  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [downloadError, setDownloadError] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [liveReports, setLiveReports] = useState<LiveReport[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    arcApi.reports
      .list()
      .then((res) => {
        const data = res as { reports?: LiveReport[] }
        if (data?.reports) setLiveReports(data.reports)
      })
      .catch(() => {
        setLiveReports([])
      })
      .finally(() => setLoading(false))
  }, [])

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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Completion Reports"
        description="Real execution outcomes and step-by-step AI outputs generated from your completed objectives."
        action={
          liveReports.length > 0 ? (
            <Pill tone="success">{liveReports.length} saved</Pill>
          ) : (
            <Pill tone="neutral">No reports yet</Pill>
          )
        }
      />

      {loading ? (
        <Card className="p-8 text-center text-[13.5px] text-muted">Loading completion reports…</Card>
      ) : liveReports.length === 0 ? (
        <Card className="p-8">
          <EmptyState
            icon={<FileText size={22} />}
            title="No completion reports yet"
            body="Once you assign an objective and the background agent finishes every step in its dependency graph, the real step-by-step outcome and downloadable Markdown report will appear here automatically."
          />
          <div className="mt-5 flex justify-center">
            <Link to="/app">
              <Button size="sm">
                Assign your first objective
                <ArrowRight size={14} aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <Card>
          <CardHeader
            title="Generated Completion Reports"
            subtitle="Auto-created from your live background DAG runs"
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
            <p
              role="alert"
              className="border-t border-danger/25 bg-danger-fill px-5 py-2.5 text-[12.5px] font-medium text-danger"
            >
              {downloadError}
            </p>
          ) : null}
        </Card>
      )}
    </div>
  )
}
