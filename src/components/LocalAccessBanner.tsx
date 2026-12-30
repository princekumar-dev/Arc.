import { useState } from 'react'
import {
  Check,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Lock,
  Music,
  ShieldCheck,
  Video,
  X,
} from 'lucide-react'
import { arcApi } from '../lib/api'
import { Button } from './ui'

interface FolderChoice {
  downloads: boolean
  documents: boolean
  desktop: boolean
  pictures: boolean
  videos: boolean
  music: boolean
}

const FOLDER_OPTIONS = [
  { key: 'downloads', label: 'Downloads', hint: 'PDFs, notes & zips', icon: FolderOpen },
  { key: 'documents', label: 'Documents', hint: 'Docs & reports', icon: FileText },
  { key: 'desktop', label: 'Desktop', hint: 'Quick files', icon: FolderOpen },
  { key: 'pictures', label: 'Pictures', hint: 'Images & snaps', icon: ImageIcon },
  { key: 'videos', label: 'Videos', hint: 'Recordings & clips', icon: Video },
  { key: 'music', label: 'Music', hint: 'Audio files', icon: Music },
] as const

export function LocalAccessBanner({
  variant = 'card',
  folderHint,
  onResolved,
  onDismiss,
}: {
  variant?: 'card' | 'modal'
  folderHint?: string
  onResolved?: (status: 'granted' | 'denied', learnedCount?: number) => void
  onDismiss?: () => void
}) {
  const [folders, setFolders] = useState<FolderChoice>({
    downloads: true,
    documents: true,
    desktop: false,
    pictures: false,
    videos: false,
    music: false,
  })
  const [busy, setBusy] = useState<'grant' | 'deny' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const selectedCount = Object.values(folders).filter(Boolean).length

  async function decide(next: 'granted' | 'denied') {
    setBusy(next === 'granted' ? 'grant' : 'deny')
    setError(null)
    try {
      const res = await arcApi.arcTools.updatePrivacy({
        status: next,
        autoLearn: true,
        folders,
      })
      onResolved?.(next, res?.learned?.learnedCount ?? res?.localAccess?.learnedCount ?? 0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save permission choice.')
    } finally {
      setBusy(null)
    }
  }

  const cardBody = (
    <div
      role="dialog"
      aria-modal={variant === 'modal' ? true : undefined}
      aria-labelledby="arc-privacy-title"
      className={`relative w-full overflow-hidden rounded-[20px] border border-line-strong bg-surface-elevated text-ink shadow-[0_24px_70px_-16px_rgba(0,0,0,0.45)] ${
        variant === 'modal' ? 'max-w-[540px]' : ''
      }`}
    >
      {/* Subtle Arc theme accent wash along the top edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-primary/14 via-primary/5 to-transparent"
      />

      {variant === 'modal' && onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close permission dialog"
          className="absolute right-4 top-4 z-10 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-line bg-surface/80 text-muted transition-colors hover:border-line-strong hover:text-ink"
        >
          <X size={15} />
        </button>
      ) : null}

      <div className="relative p-6">
        {/* Header */}
        <div className="flex items-start gap-3.5 pr-8">
          <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-primary/30 bg-primary-soft text-primary shadow-sm">
            <ShieldCheck size={22} strokeWidth={1.85} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="num text-[10.5px] font-semibold uppercase tracking-[0.12em] text-primary">
              Privacy &amp; Permissions
            </p>
            <h2
              id="arc-privacy-title"
              className="font-editorial mt-0.5 text-[23px] font-normal leading-tight text-ink"
            >
              {folderHint
                ? `Allow Arc to read ${folderHint}?`
                : 'Let Arc learn from your local files'}
            </h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
              Choose which folders Arc may read so it can answer questions from your PDFs, notes,
              code, and archives. You can change or revoke access anytime in{' '}
              <span className="font-semibold text-ink">Settings → Privacy &amp; Files</span>.
            </p>
          </div>
        </div>

        {/* Folder selection grid */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="num text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
              Select folders to allow
            </span>
            <span className="num text-[11px] font-medium text-primary">
              {selectedCount} selected
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {FOLDER_OPTIONS.map((f) => {
              const Icon = f.icon
              const checked = folders[f.key]
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() =>
                    setFolders((prev) => ({ ...prev, [f.key]: !prev[f.key] }))
                  }
                  className={`group flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all ${
                    checked
                      ? 'border-primary/45 bg-primary-soft/80 text-ink shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-primary)_18%,transparent)]'
                      : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
                  }`}
                >
                  <span
                    className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                      checked
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-line-strong bg-surface-elevated text-transparent'
                    }`}
                  >
                    <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 text-[12.5px] font-semibold text-ink">
                      <Icon size={12} className={checked ? 'text-primary' : 'text-muted'} aria-hidden="true" />
                      <span className="truncate">{f.label}</span>
                    </p>
                    <p className="mt-0.5 truncate text-[10.5px] text-muted">{f.hint}</p>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Privacy guarantees */}
        <div className="mt-4 grid gap-2 rounded-xl border border-line bg-surface/75 px-3.5 py-3 text-[12px] text-muted sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <Lock size={13.5} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              <strong className="font-medium text-ink">Secrets always blocked</strong> —{' '}
              <code className="text-[11px]">.env</code>, SSH keys &amp;{' '}
              <code className="text-[11px]">.pem</code> never leave disk.
            </span>
          </div>
          <div className="flex items-start gap-2">
            <ShieldCheck size={13.5} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              <strong className="font-medium text-ink">Read-only learning</strong> — deletions
              always pause at an Approval Gate.
            </span>
          </div>
        </div>

        {error ? (
          <p className="mt-3 rounded-lg border border-danger/30 bg-danger-fill px-3 py-2 text-[12px] font-medium text-danger">
            {error}
          </p>
        ) : null}

        {/* Actions */}
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5 border-t border-line/80 pt-4">
          <Button
            size="sm"
            variant="secondary"
            disabled={busy !== null}
            onClick={() => void decide('denied')}
          >
            {busy === 'deny' ? 'Saving…' : 'Keep workspace only'}
          </Button>
          <Button
            size="sm"
            disabled={busy !== null || selectedCount === 0}
            onClick={() => void decide('granted')}
          >
            {busy === 'grant' ? 'Saving & learning…' : `Allow & learn (${selectedCount})`}
          </Button>
        </div>
      </div>
    </div>
  )

  if (variant === 'modal') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md"
        style={{ backgroundColor: 'rgba(6, 14, 18, 0.62)' }}
        onClick={(e) => {
          if (e.target === e.currentTarget && onDismiss) onDismiss()
        }}
      >
        {cardBody}
      </div>
    )
  }

  return cardBody
}
