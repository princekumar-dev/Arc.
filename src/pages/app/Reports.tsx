import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, FileText, FolderOpen, Trash2 } from 'lucide-react'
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
  const [wsLoading, setWsLoading] = useState(false)
  const [wsFiles, setWsFiles] = useState<
    { path: string; name: string; size: number; isDir?: boolean; kind?: string; root?: string; updatedAt: string }[]
  >([])
  const [wsPreview, setWsPreview] = useState<{ root: string; path: string; kind?: string; content: string } | null>(null)
  const [wsNotice, setWsNotice] = useState<string | null>(null)

  function loadWorkspaceFiles() {
    setWsLoading(true)
    arcApi.arcTools
      .files('', 'workspace')
      .then((res) => {
        setWsFiles(Array.isArray(res?.files) ? res.files : [])
      })
      .catch(() => {
        setWsFiles([])
      })
      .finally(() => setWsLoading(false))
  }

  useEffect(() => {
    loadWorkspaceFiles()
  }, [])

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
        title="Files & Reports"
        description="Real execution outcomes, AI outputs, and files saved directly inside your local Arc workspace."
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

      {/* ── Arc-Generated Workspace Artifacts (task outputs only) ── */}
      <Card>
        <CardHeader
          title="Arc-Generated Artifacts"
          subtitle="Markdown summaries, logs, and files created autonomously by your background tasks (backend/workspace/)"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="neutral">{wsFiles.length} artifacts</Pill>
              <Link to="/app/sources">
                <Button size="sm" variant="outline">
                  Browse local files
                  <ArrowRight size={13} aria-hidden="true" />
                </Button>
              </Link>
              <Button size="sm" variant="secondary" onClick={loadWorkspaceFiles}>
                Refresh
              </Button>
            </div>
          }
        />
        {wsNotice ? (
          <p className="border-t border-primary/20 bg-primary-soft px-5 py-2 text-[12.5px] font-medium text-primary">
            {wsNotice}
          </p>
        ) : null}
        {wsLoading ? (
          <div className="border-t border-line px-5 py-8 text-center text-[13px] text-muted">
            Loading Arc artifacts…
          </div>
        ) : wsFiles.length === 0 ? (
          <div className="border-t border-line px-5 py-10 text-center">
            <FolderOpen size={22} className="mx-auto text-muted" aria-hidden="true" />
            <p className="mt-2 text-[13.5px] font-medium text-ink">No task artifacts generated yet</p>
            <p className="mt-1 text-[13px] text-muted">
              Every completed background task saves its output artifact here. To browse your laptop files, open{' '}
              <Link to="/app/sources" className="font-semibold text-primary hover:underline">
                Sources
              </Link>
              .
            </p>
          </div>
        ) : (
          <ul className="max-h-[420px] divide-y divide-line overflow-y-auto border-t border-line">
            {wsFiles.map((f) => {
              const modified = f.updatedAt
                ? new Date(f.updatedAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : ''
              return (
                <li
                  key={f.path}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-surface-soft/50"
                >
                  <button
                    type="button"
                    disabled={Boolean(f.isDir)}
                    onClick={() =>
                      arcApi.arcTools
                        .readFile(f.path, 'workspace')
                        .then((res) => setWsPreview(res))
                        .catch(() => setWsNotice('Could not read artifact.'))
                    }
                    className={`flex min-w-0 flex-1 items-center gap-3 text-left ${
                      f.isDir ? 'cursor-default' : 'cursor-pointer hover:text-primary'
                    }`}
                  >
                    {f.isDir ? (
                      <FolderOpen size={15} className="shrink-0 text-primary" aria-hidden="true" />
                    ) : (
                      <FileText size={15} className="shrink-0 text-muted" aria-hidden="true" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="num truncate text-[13px] font-medium text-ink">{f.path}</p>
                      <p className="num text-[11px] text-muted">
                        {f.isDir
                          ? 'Folder'
                          : f.size < 1024
                            ? `${f.size} B`
                            : f.size < 1048576
                              ? `${(f.size / 1024).toFixed(1)} KB`
                              : `${(f.size / 1048576).toFixed(1)} MB`}
                        {modified ? ` · ${modified}` : ''}
                      </p>
                    </div>
                  </button>
                  {!f.isDir ? (
                    <button
                      type="button"
                      title="Request deletion via Approval Gate"
                      onClick={() =>
                        arcApi.arcTools
                          .execute('delete_file', { root: 'workspace', path: f.path })
                          .then((res) => {
                            setWsNotice(
                              res.message || 'Sensitive delete queued in Approval Gates.',
                            )
                            window.setTimeout(() => setWsNotice(null), 3500)
                          })
                          .catch(() => setWsNotice('Could not queue delete request.'))
                      }
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-danger/40 hover:bg-danger-fill hover:text-danger"
                    >
                      <Trash2 size={13.5} />
                    </button>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
        {wsPreview ? (
          <div className="border-t border-line bg-surface-soft/50 p-5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="num text-[12px] font-semibold text-ink">{wsPreview.path}</span>
              <Button size="sm" variant="ghost" onClick={() => setWsPreview(null)}>
                Close
              </Button>
            </div>
            <pre className="num max-h-[340px] overflow-auto whitespace-pre-wrap rounded-control border border-line bg-surface p-3.5 text-[12px] leading-relaxed text-ink">
              {wsPreview.content}
            </pre>
          </div>
        ) : null}
      </Card>
    </div>
  )
}
