import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  FileText,
  FolderOpen,
  Presentation,
  Search,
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
import { demoNote, documents, type DocFile } from '../../lib/data'

/**
 * Document Library — every note, slide deck, and past paper the agent has read.
 * Source of truth is `documents` in lib/data; read state and page counts are
 * local demo enrichment layered on top of that shared dataset.
 */

type DocType = 'Notes' | 'Slides' | 'Past papers' | 'Videos'
type Filter = 'All' | DocType
type ReadState = 'read' | 'reading' | 'unread'

const filters: Filter[] = ['All', 'Notes', 'Slides', 'Past papers', 'Videos']

const typeByCategory: Record<NonNullable<DocFile['category']>, DocType> = {
  notes: 'Notes',
  slides: 'Slides',
  papers: 'Past papers',
  videos: 'Videos',
}

const typeIcon: Record<DocType, typeof FileText> = {
  Notes: FileText,
  Slides: Presentation,
  'Past papers': ClipboardList,
  Videos: Video,
}

const typeTone: Record<DocType, 'blue' | 'accent' | 'success' | 'neutral'> = {
  Notes: 'blue',
  Slides: 'accent',
  'Past papers': 'success',
  Videos: 'neutral',
}

interface DocEnrichment {
  subject: string
  pages?: number
  duration?: string
  /** Days since upload — drives the "added this week" stat. */
  addedDaysAgo: number
  read: ReadState
}

const enrichment: Record<string, DocEnrichment> = {
  d1: { subject: 'DSA', pages: 48, addedDaysAgo: 7, read: 'read' },
  d2: { subject: 'ML', pages: 62, addedDaysAgo: 5, read: 'read' },
  d3: { subject: 'DBMS', pages: 31, addedDaysAgo: 0, read: 'unread' },
  d4: { subject: 'DSA', pages: 24, addedDaysAgo: 1, read: 'reading' },
  d5: { subject: 'DSA', pages: 18, addedDaysAgo: 4, read: 'read' },
  d6: { subject: 'DSA', pages: 6, addedDaysAgo: 2, read: 'unread' },
}

const fallbackEnrichment: DocEnrichment = { subject: 'General', addedDaysAgo: 0, read: 'unread' }

const readStatus: Record<ReadState, 'completed' | 'running' | 'pending'> = {
  read: 'completed',
  reading: 'running',
  unread: 'pending',
}

export default function Documents() {
  useEffect(() => {
    document.title = 'Sources & Context — Arc'
  }, [])

  const [filter, setFilter] = useState<Filter>('All')
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState<string | null>(null)

  const metaFor = (doc: DocFile): DocEnrichment => enrichment[doc.id] ?? fallbackEnrichment

  const docType = (doc: DocFile): DocType =>
    doc.category ? typeByCategory[doc.category] : 'Notes'

  const visible = documents.filter((doc) => {
    const matchesFilter = filter === 'All' || docType(doc) === filter
    const q = query.trim().toLowerCase()
    const matchesQuery =
      !q ||
      doc.name.toLowerCase().includes(q) ||
      doc.topics.some((t) => t.toLowerCase().includes(q)) ||
      metaFor(doc).subject.toLowerCase().includes(q)
    return matchesFilter && matchesQuery
  })

  const readCount = documents.filter((doc) => metaFor(doc).read === 'read').length
  const addedThisWeek = documents.filter((doc) => metaFor(doc).addedDaysAgo <= 6).length
  const totalPages = documents.reduce((n, doc) => n + (metaFor(doc).pages ?? 0), 0)
  const readThrough = Math.round((readCount / documents.length) * 100)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Context & Quality"
        title="Sources & Context"
        description="Papers, files, inputs, and artifacts your background agent reads and cites — organized and searchable."
        action={
          <Button
            onClick={() => setNotice('Upload is simulated in this demo build — no file leaves your browser.')}
          >
            <Upload size={15} aria-hidden="true" />
            Upload document
          </Button>
        }
      />

      <p className="num text-[11.5px] text-muted">{demoNote}</p>

      {notice ? (
        <p
          role="status"
          className="rounded-control border border-primary/20 bg-primary-soft px-4 py-3 text-[13.5px] font-medium text-primary"
        >
          {notice}
        </p>
      ) : null}

      {/* ── Storage stats + read-through ─────────────────────── */}
      <Card className="p-5">
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatBlock
            label="Documents"
            value={documents.length}
            sub="indexed in your library"
            icon={<FolderOpen size={16} />}
            tone="blue"
          />
          <StatBlock
            label="Read"
            value={readCount}
            sub={`${documents.length - readCount} reading or unread`}
            icon={<CheckCircle2 size={16} />}
            tone="success"
          />
          <StatBlock
            label="Added this week"
            value={addedThisWeek}
            sub="in the last 7 days"
            icon={<Calendar size={16} />}
          />
          <StatBlock
            label="Total pages"
            value={totalPages}
            sub="across notes, slides, and papers"
            icon={<FileText size={16} />}
          />
        </div>

        <div className="mt-6 border-t border-line pt-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[13.5px] font-medium text-muted">Library read-through</p>
            <p className="num text-[13.5px] text-ink">{readThrough}%</p>
          </div>
          <div className="mt-2.5">
            <ProgressBar
              value={readThrough}
              aria-label={`Library read-through: ${readCount} of ${documents.length} documents read`}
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
            placeholder="Search documents…"
            icon={<Search size={15} aria-hidden="true" />}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div role="group" aria-label="Filter documents by type" className="flex flex-wrap gap-2 pb-1">
          {filters.map((f) => {
            const active = filter === f
            return (
              <button
                key={f}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(f)}
                className={`cursor-pointer rounded-full border px-4 py-2 text-[13.5px] font-medium transition-colors ${
                  active
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
                }`}
              >
                {f}
              </button>
            )
          })}
        </div>
      </div>

      {/* ── Document grid ────────────────────────────────────── */}
      {visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Search size={20} aria-hidden="true" />}
            title="No sources match"
            body={
              query.trim()
                ? `Nothing in the library matches “${query.trim()}”. Try another title, subject, or topic.`
                : `No ${filter.toLowerCase()} in the library yet. Switch back to All to see everything.`
            }
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setFilter('All')
                  setQuery('')
                }}
              >
                Clear search and filters
              </Button>
            }
          />
        </Card>
      ) : (
        <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((doc) => {
            const meta = metaFor(doc)
            const type = docType(doc)
            const Icon = typeIcon[type]
            const detail = meta.duration ?? (meta.pages ? `${meta.pages} pages` : doc.size)
            return (
              <li key={doc.id}>
                <Card className="flex h-full flex-col p-5">
                  <div className="flex items-start gap-3.5">
                    <GlyphPlate tone={typeTone[type]} size={40}>
                      <Icon size={17} aria-hidden="true" />
                    </GlyphPlate>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14.5px] font-semibold leading-snug text-ink">{doc.name}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Pill tone="blue">{meta.subject}</Pill>
                        <Pill>{type}</Pill>
                      </div>
                    </div>
                  </div>

                  <p className="num mt-3.5 text-[11.5px] uppercase tracking-[0.04em] text-muted">
                    {detail} · uploaded {doc.addedLabel}
                  </p>

                  {doc.topics.length > 0 ? (
                    <p className="mt-2 truncate text-[12.5px] text-muted">{doc.topics.join(' · ')}</p>
                  ) : (
                    <p className="mt-2 text-[12.5px] italic text-muted">Extracting topics…</p>
                  )}

                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
                    <StatusBadge status={readStatus[meta.read]} />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setNotice(`Opening “${doc.name}” — preview is stubbed in this demo build.`)}
                    >
                      Open
                      <ArrowRight size={14} aria-hidden="true" />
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
