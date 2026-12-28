import { useEffect, useRef, useState } from 'react'
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  FileText,
  FolderOpen,
  Presentation,
  Search,
  Trash2,
  Upload,
  Video,
} from 'lucide-react'
import {
  Button,
  Card,
  EmptyState,
  Field,
  GlyphPlate,
  PageHeader,
  Pill,
  StatBlock,
  StatusBadge,
} from '../../components/ui'
import { ProgressBar } from '../../components/charts'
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
  const readThrough = docs.length ? Math.round((readyCount / docs.length) * 100) : 0

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Context & Quality"
        title="Sources & Context"
        description="Papers, files, inputs, and artifacts your background agent reads and cites — organized and searchable."
        action={
          <>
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
          </>
        }
      />

      {/* ── Live storage stats + indexing progress ───────────── */}
      <Card className="p-5">
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatBlock
            label="Sources"
            value={docs.length}
            sub="indexed in MongoDB"
            icon={<FolderOpen size={16} />}
            tone="blue"
          />
          <StatBlock
            label="Ready"
            value={readyCount}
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
            label="Categories"
            value={new Set(docs.map((d) => d.category)).size}
            sub="notes, slides, papers, videos"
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
              aria-label={`Context indexing progress: ${readyCount} of ${docs.length} sources ready`}
            />
          </div>
        </div>
      </Card>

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
