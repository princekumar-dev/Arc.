import { useEffect, useRef, useState } from 'react'
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  FileText,
  FolderOpen,
  Presentation,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Video,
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
  StatBlock,
  StatusBadge,
} from '../../components/ui'
import { ProgressBar } from '../../components/charts'
import { LocalAccessBanner } from '../../components/LocalAccessBanner'
import { useToast } from '../../components/Toast'
import { arcApi } from '../../lib/api'

type CategoryKey = 'all' | 'notes' | 'slides' | 'papers' | 'videos'

interface LiveDoc {
  _id: string
  name: string
  kind: 'pdf' | 'docx' | 'txt'
  category: 'notes' | 'slides' | 'papers' | 'videos'
  size: string
  state: 'ready' | 'processing' | 'failed'
  topics: string[]
  addedLabel: string
}

const filters: { id: CategoryKey; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'notes', label: 'Notes' },
  { id: 'slides', label: 'Slides' },
  { id: 'papers', label: 'Papers' },
  { id: 'videos', label: 'Videos' },
]

const typeLabel: Record<LiveDoc['category'], string> = {
  notes: 'Notes',
  slides: 'Slides',
  papers: 'Papers',
  videos: 'Videos',
}

const typeIcon: Record<LiveDoc['category'], typeof FileText> = {
  notes: FileText,
  slides: Presentation,
  papers: ClipboardList,
  videos: Video,
}

const typeTone: Record<LiveDoc['category'], 'blue' | 'accent' | 'success' | 'neutral'> = {
  notes: 'blue',
  slides: 'accent',
  papers: 'success',
  videos: 'neutral',
}

const statusMap: Record<LiveDoc['state'], 'completed' | 'running' | 'failed'> = {
  ready: 'completed',
  processing: 'running',
  failed: 'failed',
}

export default function Documents() {
  useEffect(() => {
    document.title = 'Sources & Context — Arc'
  }, [])

  const toast = useToast()
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [docs, setDocs] = useState<LiveDoc[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [filter, setFilter] = useState<CategoryKey>('all')
  const [query, setQuery] = useState('')
  const [showConsentModal, setShowConsentModal] = useState(false)
  const [privacyBusy, setPrivacyBusy] = useState(false)
  const [localAccess, setLocalAccess] = useState<{
    status: 'unset' | 'granted' | 'denied'
    autoLearn: boolean
    folders: {
      downloads: boolean
      documents: boolean
      desktop: boolean
      pictures: boolean
      videos: boolean
      music: boolean
    }
    lastLearnedAt: string | null
    learnedCount: number
  } | null>(null)
  const [folderStats, setFolderStats] = useState<
    Record<string, { total: number; folders: number; files: number }>
  >({})
  const [browseRoot, setBrowseRoot] = useState<string>('downloads')
  const [localFiles, setLocalFiles] = useState<
    { path: string; name: string; size: number; isDir?: boolean; kind?: string; updatedAt: string }[]
  >([])
  const [localLoading, setLocalLoading] = useState(false)
  const [localSearch, setLocalSearch] = useState('')
  const [previewFile, setPreviewFile] = useState<{
    root: string
    path: string
    kind?: string
    content: string
  } | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)

  useEffect(() => {
    if (localAccess?.status !== 'granted' || !browseRoot) {
      setLocalFiles([])
      return
    }
    setLocalLoading(true)
    arcApi.arcTools
      .files('', browseRoot)
      .then((res) => setLocalFiles(Array.isArray(res?.files) ? res.files : []))
      .catch(() => setLocalFiles([]))
      .finally(() => setLocalLoading(false))
  }, [localAccess?.status, browseRoot])

  function openLocalPreview(filePath: string, root: string) {
    setPreviewLoading(true)
    arcApi.arcTools
      .readFile(filePath, root)
      .then((res) => setPreviewFile(res))
      .catch(() =>
        toast.error({ title: 'Preview unavailable', message: `Could not read ${filePath}.` }),
      )
      .finally(() => setPreviewLoading(false))
  }

  async function loadLocalSources() {
    try {
      const res = await arcApi.arcTools.privacy()
      const la = res?.localAccess
      setLocalAccess(la)
      if (la?.status === 'granted') {
        const enabled = (
          ['downloads', 'documents', 'desktop', 'pictures', 'videos', 'music'] as const
        ).filter((k) => la.folders[k])
        const entries = await Promise.all(
          enabled.map(async (key) => {
            try {
              const info = await arcApi.arcTools.files('', key)
              return [
                key,
                {
                  total: info.totalCount ?? info.files.length,
                  folders: info.folderCount ?? info.files.filter((f) => f.isDir).length,
                  files: info.fileCount ?? info.files.filter((f) => !f.isDir).length,
                },
              ] as const
            } catch {
              return null
            }
          }),
        )
        const nextMap: Record<string, { total: number; folders: number; files: number }> = {}
        for (const e of entries) {
          if (e) nextMap[e[0]] = e[1]
        }
        setFolderStats(nextMap)
      } else {
        setFolderStats({})
      }
    } catch {
      setLocalAccess(null)
    }
  }

  useEffect(() => {
    void loadLocalSources()
    const id = window.setInterval(() => {
      void loadLocalSources()
    }, 15000)
    return () => window.clearInterval(id)
  }, [])

  async function removeConnectedFolder(
    key: 'downloads' | 'documents' | 'desktop' | 'pictures' | 'videos' | 'music',
    label: string,
  ) {
    setPrivacyBusy(true)
    try {
      const res = await arcApi.arcTools.updatePrivacy({ folders: { [key]: false } })
      setLocalAccess(res.localAccess)
      setFolderStats((prev) => {
        const copy = { ...prev }
        delete copy[key]
        return copy
      })
      toast.info({ title: 'Folder disconnected', message: `${label} removed from Arc Sources.` })
    } catch {
      toast.error({ title: 'Failed', message: `Could not disconnect ${label}.` })
    } finally {
      setPrivacyBusy(false)
    }
  }

  function loadDocs(cat: CategoryKey = filter, q: string = query) {
    setLoading(true)
    arcApi.documents
      .list(cat, q.trim() || undefined)
      .then((res) => {
        const data = res as { documents?: LiveDoc[] }
        setDocs(Array.isArray(data?.documents) ? data.documents : [])
      })
      .catch(() => {
        setDocs([])
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadDocs(filter, query)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter])

  async function handleUpload(file: File | null) {
    if (!file) return
    const fd = new FormData()
    fd.append('file', file)
    fd.append('category', filter === 'all' ? 'notes' : filter)
    setUploading(true)
    try {
      await arcApi.documents.upload(fd)
      toast.success({ title: 'Source uploaded', message: `${file.name} indexed for background agents.` })
      loadDocs(filter, query)
    } catch (err) {
      toast.error({
        title: 'Upload failed',
        message: err instanceof Error ? err.message : 'Could not upload file.',
      })
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function handleDelete(doc: LiveDoc) {
    try {
      await arcApi.documents.remove(doc._id)
      setDocs((prev) => prev.filter((d) => d._id !== doc._id))
      toast.info({ title: 'Source removed', message: doc.name })
    } catch (err) {
      toast.error({
        title: 'Delete failed',
        message: err instanceof Error ? err.message : 'Could not remove source.',
      })
    }
  }

  const visible = docs.filter((doc) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return (
      doc.name.toLowerCase().includes(q) ||
      doc.topics.some((t) => t.toLowerCase().includes(q)) ||
      typeLabel[doc.category].toLowerCase().includes(q)
    )
  })

  const readyCount = docs.filter((d) => d.state === 'ready').length
  const processingCount = docs.filter((d) => d.state === 'processing').length
  const connectedFolderKeys =
    localAccess?.status === 'granted'
      ? (['downloads', 'documents', 'desktop', 'pictures', 'videos', 'music'] as const).filter(
          (k) => localAccess.folders[k],
        )
      : []
  const liveLocalTotal = Object.values(folderStats).reduce((s, x) => s + x.total, 0)
  const totalSources = docs.length + (liveLocalTotal || (localAccess?.status === 'granted' ? localAccess.learnedCount : 0))
  const totalReady = readyCount + (liveLocalTotal || (localAccess?.status === 'granted' ? localAccess.learnedCount : 0))
  const readThrough = totalSources ? Math.round((totalReady / totalSources) * 100) : 0

  return (
    <div className="space-y-6">
      {showConsentModal ? (
        <LocalAccessBanner
          variant="modal"
          onDismiss={() => setShowConsentModal(false)}
          onResolved={(status, count) => {
            setShowConsentModal(false)
            void loadLocalSources()
            if (status === 'granted') {
              toast.success({
                title: 'Folders connected',
                message: `Arc indexed ${count || 0} live items from your laptop.`,
              })
            } else {
              toast.info({
                title: 'Workspace-only mode',
                message: 'No laptop folders were connected.',
              })
            }
          }}
        />
      ) : null}

      <PageHeader
        eyebrow="Context & Quality"
        title="Sources & Context"
        description="Papers, files, inputs, and connected laptop folders your background agent reads and cites — live and removable anytime."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => setShowConsentModal(true)}>
              <ShieldCheck size={15} aria-hidden="true" />
              {localAccess?.status === 'granted' ? 'Manage folders' : 'Connect folders'}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.doc,.docx,.txt,.md,.csv"
              className="hidden"
              onChange={(e) => void handleUpload(e.target.files?.[0] ?? null)}
            />
            <Button onClick={() => fileRef.current?.click()} disabled={uploading}>
              <Upload size={15} aria-hidden="true" />
              {uploading ? 'Uploading…' : 'Upload source'}
            </Button>
          </div>
        }
      />

      {/* ── Live storage stats + indexing progress ───────────── */}
      <Card className="p-5">
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatBlock
            label="Sources"
            value={totalSources}
            sub={
              connectedFolderKeys.length > 0
                ? `${docs.length} uploaded · ${connectedFolderKeys.length} live folders`
                : 'indexed in MongoDB'
            }
            icon={<FolderOpen size={16} />}
            tone="blue"
          />
          <StatBlock
            label="Ready"
            value={totalReady}
            sub={`${processingCount} processing`}
            icon={<CheckCircle2 size={16} />}
            tone="success"
          />
          <StatBlock
            label="Topics extracted"
            value={docs.reduce((n, d) => n + d.topics.length, 0)}
            sub="across uploaded sources"
            icon={<Calendar size={16} />}
          />
          <StatBlock
            label="Connected folders"
            value={connectedFolderKeys.length}
            sub="live on your laptop"
            icon={<FileText size={16} />}
          />
        </div>

        <div className="mt-6 border-t border-line pt-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[13.5px] font-medium text-muted">Context indexing progress</p>
            <p className="num text-[13.5px] text-ink">{readThrough}%</p>
          </div>
          <div className="mt-2.5">
            <ProgressBar
              value={readThrough}
              aria-label={`Context indexing progress: ${totalReady} of ${totalSources} sources ready`}
            />
          </div>
        </div>
      </Card>

      {/* ── Live Connected Laptop Folders (real-time + removable) ── */}
      {localAccess?.status === 'granted' && connectedFolderKeys.length > 0 ? (
        <Card>
          <CardHeader
            title="Connected Laptop Folders"
            subtitle="Synced live every 15s — remove any folder or clear the index anytime"
            action={
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={privacyBusy}
                  onClick={() => {
                    setPrivacyBusy(true)
                    arcApi.arcTools
                      .learnFiles()
                      .then((res) => {
                        void loadLocalSources()
                        toast.success({
                          title: 'Live scan complete',
                          message: `Indexed ${res.learnedCount} items across allowed folders.`,
                        })
                      })
                      .finally(() => setPrivacyBusy(false))
                  }}
                >
                  <RefreshCw size={13} className={privacyBusy ? 'animate-spin' : ''} aria-hidden="true" />
                  Re-scan
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={privacyBusy}
                  onClick={() => {
                    setPrivacyBusy(true)
                    arcApi.arcTools
                      .updatePrivacy({ status: 'denied' })
                      .then(() => {
                        setFolderStats({})
                        setLocalAccess((prev) =>
                          prev ? { ...prev, status: 'denied', learnedCount: 0 } : prev,
                        )
                        toast.info({
                          title: 'Access revoked',
                          message: 'All connected laptop folders removed and index cleared.',
                        })
                      })
                      .finally(() => setPrivacyBusy(false))
                  }}
                >
                  Revoke all
                </Button>
              </div>
            }
          />
          <ul className="grid gap-3 border-t border-line p-5 sm:grid-cols-2 xl:grid-cols-3">
            {connectedFolderKeys.map((key) => {
              const label = key.charAt(0).toUpperCase() + key.slice(1)
              const st = folderStats[key]
              const isSelected = browseRoot === key
              return (
                <li
                  key={key}
                  onClick={() => setBrowseRoot(key)}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-control border px-4 py-3 transition-colors ${
                    isSelected
                      ? 'border-primary/45 bg-primary-soft/55'
                      : 'border-line bg-surface hover:border-primary/30'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <GlyphPlate tone="blue" size={34}>
                      <FolderOpen size={15} aria-hidden="true" />
                    </GlyphPlate>
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-ink">{label}</p>
                      <p className="num text-[11.5px] text-muted">
                        {st
                          ? `${st.total} items · ${st.folders} folders · ${st.files} files`
                          : 'Scanning…'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={privacyBusy}
                    onClick={(e) => {
                      e.stopPropagation()
                      void removeConnectedFolder(key, label)
                    }}
                    aria-label={`Remove ${label} folder`}
                    title={`Disconnect ${label}`}
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-line px-2.5 text-[11.5px] font-medium text-muted transition-colors hover:border-danger/40 hover:bg-danger-fill hover:text-danger disabled:opacity-50"
                  >
                    <Trash2 size={12.5} aria-hidden="true" />
                    Remove
                  </button>
                </li>
              )
            })}
          </ul>

          {/* Live multi-format browser for the selected local folder */}
          <div className="border-t border-line">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <p className="text-[13px] font-semibold text-ink">
                {browseRoot.charAt(0).toUpperCase() + browseRoot.slice(1)} files — click any file to preview
              </p>
              <input
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder={`Filter ${browseRoot}…`}
                className="h-8 w-full max-w-[240px] rounded-full border border-line bg-surface px-3.5 text-[12.5px] text-ink placeholder:text-muted focus:border-primary focus:outline-none"
              />
            </div>

            {localLoading ? (
              <p className="border-t border-line px-5 py-6 text-center text-[13px] text-muted">
                Loading files…
              </p>
            ) : (
              <ul className="max-h-[340px] divide-y divide-line overflow-y-auto border-t border-line">
                {localFiles
                  .filter((f) =>
                    !localSearch.trim()
                      ? true
                      : f.name.toLowerCase().includes(localSearch.trim().toLowerCase()),
                  )
                  .map((f) => {
                    const ext = f.isDir ? 'DIR' : (f.name.split('.').pop() || 'FILE').toUpperCase().slice(0, 5)
                    return (
                      <li
                        key={`${browseRoot}:${f.path}`}
                        className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-surface-soft/50"
                      >
                        <button
                          type="button"
                          disabled={Boolean(f.isDir)}
                          onClick={() => openLocalPreview(f.path, browseRoot)}
                          className={`flex min-w-0 flex-1 items-center gap-3 text-left ${
                            f.isDir ? 'cursor-default' : 'cursor-pointer hover:text-primary'
                          }`}
                        >
                          {f.isDir ? (
                            <FolderOpen size={15} className="shrink-0 text-primary" aria-hidden="true" />
                          ) : (
                            <FileText size={15} className="shrink-0 text-muted" aria-hidden="true" />
                          )}
                          <span className="num min-w-0 flex-1 truncate text-[13px] font-medium text-ink">
                            {f.name}
                          </span>
                          <span className="num hidden rounded-full border border-line bg-surface-elevated px-2 py-0.5 text-[9.5px] font-semibold text-muted sm:inline-flex">
                            {ext}
                          </span>
                          <span className="num w-20 shrink-0 text-right text-[11px] text-muted">
                            {f.isDir
                              ? 'Folder'
                              : f.size < 1024
                                ? `${f.size} B`
                                : f.size < 1048576
                                  ? `${(f.size / 1024).toFixed(1)} KB`
                                  : `${(f.size / 1048576).toFixed(1)} MB`}
                          </span>
                        </button>
                      </li>
                    )
                  })}
              </ul>
            )}
          </div>
        </Card>
      ) : null}

      {/* Blurred live preview modal for ANY supported file type */}
      {previewFile || previewLoading ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md"
          style={{ backgroundColor: 'rgba(6, 14, 18, 0.62)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setPreviewFile(null)
              setPreviewLoading(false)
            }
          }}
        >
          <div className="relative flex max-h-[82vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-line-strong bg-surface-elevated shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
              <div className="min-w-0">
                <p className="num text-[10px] font-semibold uppercase tracking-[0.1em] text-primary">
                  {previewFile?.kind ? `${previewFile.kind} preview` : 'Loading preview'}
                </p>
                <p className="num truncate text-[13.5px] font-semibold text-ink">
                  {previewFile ? `${previewFile.root}/${previewFile.path}` : 'Reading file…'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPreviewFile(null)
                  setPreviewLoading(false)
                }}
                aria-label="Close preview"
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-muted hover:text-ink"
              >
                <X size={15} />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-5">
              {previewLoading ? (
                <p className="py-12 text-center text-[13.5px] text-muted">
                  Extracting file contents…
                </p>
              ) : (
                <pre className="num whitespace-pre-wrap rounded-xl border border-line bg-surface p-4 text-[12px] leading-relaxed text-ink">
                  {previewFile?.content}
                </pre>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* ── Search + filter pills ────────────────────────────── */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
        <div className="w-full lg:max-w-sm">
          <Field
            label="Search"
            type="search"
            placeholder="Search sources or topics…"
            icon={<Search size={15} aria-hidden="true" />}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div role="group" aria-label="Filter sources by type" className="flex flex-wrap gap-2 pb-1">
          {filters.map((f) => {
            const active = filter === f.id
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(f.id)}
                className={`cursor-pointer rounded-full border px-4 py-2 text-[13.5px] font-medium transition-colors ${
                  active
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
                }`}
              >
                {f.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* ── Live document grid ───────────────────────────────── */}
      {loading ? (
        <Card className="p-8 text-center">
          <p className="text-[14px] text-muted">Loading sources…</p>
        </Card>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FolderOpen size={20} aria-hidden="true" />}
            title={query.trim() ? 'No sources match' : 'No sources uploaded yet'}
            body={
              query.trim()
                ? `Nothing matches “${query.trim()}”. Try another filename or topic.`
                : 'Upload PDFs, documents, or text files so your background agents can index and cite them.'
            }
            action={
              query.trim() ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setFilter('all')
                    setQuery('')
                  }}
                >
                  Clear search and filters
                </Button>
              ) : (
                <Button size="sm" onClick={() => fileRef.current?.click()}>
                  <Upload size={14} aria-hidden="true" />
                  Upload first source
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((doc) => {
            const Icon = typeIcon[doc.category]
            return (
              <li key={doc._id}>
                <Card className="flex h-full flex-col p-5">
                  <div className="flex items-start gap-3.5">
                    <GlyphPlate tone={typeTone[doc.category]} size={40}>
                      <Icon size={17} aria-hidden="true" />
                    </GlyphPlate>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14.5px] font-semibold leading-snug text-ink">
                        {doc.name}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Pill tone="blue">{doc.kind.toUpperCase()}</Pill>
                        <Pill>{typeLabel[doc.category]}</Pill>
                      </div>
                    </div>
                  </div>

                  <p className="num mt-3.5 text-[11.5px] uppercase tracking-[0.04em] text-muted">
                    {doc.size} · uploaded {doc.addedLabel}
                  </p>

                  {doc.topics.length > 0 ? (
                    <p className="mt-2 truncate text-[12.5px] text-muted">{doc.topics.join(' · ')}</p>
                  ) : (
                    <p className="mt-2 text-[12.5px] italic text-muted">No topics extracted</p>
                  )}

                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
                    <StatusBadge status={statusMap[doc.state]} />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleDelete(doc)}
                      aria-label={`Remove ${doc.name}`}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Remove
                    </Button>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
