import { useEffect, useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Workflow,
  X,
} from 'lucide-react'

export type VisualNode = {
  id: string
  label: string
  state: 'pending' | 'active' | 'done'
}

export type VisualStep = {
  step: number
  title: string
  detail: string
  tag: string
  nodes: VisualNode[]
}

export type VisualStoryboard = {
  source: 'ai' | 'parsed'
  title: string
  summary: string
  steps: VisualStep[]
}

const SPEEDS = [
  { label: '0.5×', ms: 1900 },
  { label: '1×', ms: 1200 },
  { label: '2×', ms: 650 },
]

export function ConceptWhiteboard({
  data,
  loading,
  onClose,
}: {
  data: VisualStoryboard | null
  loading: boolean
  onClose: () => void
}) {
  const [stepIdx, setStepIdx] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speedIdx, setSpeedIdx] = useState(1)

  const steps = data?.steps ?? []
  const current = steps[stepIdx] ?? null
  const isAtEnd = steps.length > 0 && stepIdx >= steps.length - 1

  useEffect(() => {
    if (!data) return
    setStepIdx(0)
    setPlaying(data.steps.length > 1)
  }, [data])

  useEffect(() => {
    if (!playing || steps.length === 0) return
    if (stepIdx >= steps.length - 1) {
      setPlaying(false)
      return
    }
    const timer = window.setTimeout(() => {
      setStepIdx((i) => Math.min(steps.length - 1, i + 1))
    }, SPEEDS[speedIdx].ms)
    return () => window.clearTimeout(timer)
  }, [playing, stepIdx, steps.length, speedIdx])

  if (loading) {
    return (
      <div className="bg-surface-elevated/90 px-6 py-10">
        <div className="flex items-center justify-center gap-2.5 text-[13px] font-medium text-muted">
          <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
          Building visual whiteboard storyboard…
        </div>
      </div>
    )
  }

  if (!data || !current) return null

  return (
    <div
      className="bg-surface text-ink"
      style={{
        backgroundImage:
          'radial-gradient(color-mix(in srgb, var(--color-primary) 15%, transparent) 1px, transparent 1px)',
        backgroundSize: '18px 18px',
      }}
    >
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface/92 px-3.5 py-2 backdrop-blur-sm">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-5.5 shrink-0 items-center gap-1.5 rounded-full border border-primary/30 bg-primary-soft px-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-primary">
            <Workflow size={11} aria-hidden="true" />
            Whiteboard
          </span>
          <span className="truncate text-[12px] font-semibold text-ink">{data.title}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setPlaying(false)
              setStepIdx(0)
            }}
            title="Reset"
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-elevated text-muted transition-colors hover:border-primary/40 hover:text-ink"
          >
            <RotateCcw size={12} />
          </button>
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => {
              setPlaying(false)
              setStepIdx((i) => Math.max(0, i - 1))
            }}
            title="Previous step"
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-elevated text-muted transition-colors hover:border-primary/40 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft size={13} />
          </button>
          <button
            type="button"
            onClick={() => {
              if (isAtEnd) {
                setStepIdx(0)
                setPlaying(true)
              } else {
                setPlaying((p) => !p)
              }
            }}
            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full bg-primary px-3 text-[11px] font-semibold text-on-primary transition-opacity hover:opacity-90"
          >
            {playing ? (
              <>
                <Pause size={11} fill="currentColor" /> Pause
              </>
            ) : (
              <>
                <Play size={11} fill="currentColor" /> {isAtEnd ? 'Replay' : 'Play'}
              </>
            )}
          </button>
          <button
            type="button"
            disabled={isAtEnd}
            onClick={() => {
              setPlaying(false)
              setStepIdx((i) => Math.min(steps.length - 1, i + 1))
            }}
            title="Next step"
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-elevated text-muted transition-colors hover:border-primary/40 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight size={13} />
          </button>
          <button
            type="button"
            onClick={() => setSpeedIdx((i) => (i + 1) % SPEEDS.length)}
            title="Playback speed"
            className="num ml-1 inline-flex h-7 cursor-pointer items-center rounded-full border border-line bg-surface-elevated px-2.5 text-[10.5px] font-semibold text-muted transition-colors hover:border-primary/40 hover:text-ink"
          >
            {SPEEDS[speedIdx].label}
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close whiteboard"
            className="ml-1 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-elevated text-muted transition-colors hover:border-line-strong hover:text-ink"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {/* Animated node-flow diagram canvas */}
      <div className="space-y-3.5 p-4">
        {data.summary ? (
          <p className="text-[12px] text-muted">{data.summary}</p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          {current.nodes.map((node, idx) => {
            const isActive = node.state === 'active'
            const isDone = node.state === 'done'
            return (
              <div key={node.id} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false)
                    setStepIdx(idx)
                  }}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-left transition-all duration-300 ${isActive
                      ? 'scale-[1.03] border-primary bg-primary-soft text-primary-strong shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-primary)_16%,transparent)]'
                      : isDone
                        ? 'border-ok/35 bg-ok-fill text-ink'
                        : 'border-line bg-surface-elevated/85 text-muted hover:border-line-strong'
                    }`}
                >
                  <span
                    className={`num inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${isActive
                        ? 'bg-primary text-on-primary'
                        : isDone
                          ? 'bg-ok/20 text-ok'
                          : 'bg-surface-soft text-muted'
                      }`}
                  >
                    {isDone ? <CheckCircle2 size={12} /> : idx + 1}
                  </span>
                  <span className="max-w-[160px] truncate text-[12px] font-semibold">
                    {node.label}
                  </span>
                </button>
                {idx < current.nodes.length - 1 ? (
                  <ArrowRight
                    size={14}
                    className={`shrink-0 transition-colors duration-300 ${isDone ? 'text-primary' : 'text-line-strong'
                      }`}
                    aria-hidden="true"
                  />
                ) : null}
              </div>
            )
          })}
        </div>

        {/* Active step detail card */}
        <div className="rounded-xl border border-primary/30 bg-surface-elevated/95 p-3.5 shadow-sm transition-all duration-200">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="num rounded-full border border-primary/30 bg-primary-soft px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.08em] text-primary">
                Step {current.step} of {steps.length}
              </span>
              <span className="num rounded-full border border-line bg-surface-soft px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.06em] text-muted">
                {current.tag}
              </span>
            </div>
            {playing ? (
              <span className="num inline-flex items-center gap-1.5 text-[10px] font-medium text-primary">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                Playing
              </span>
            ) : null}
          </div>
          <h4 className="font-editorial text-[19px] font-normal leading-snug text-ink">
            {current.title}
          </h4>
          <p className="mt-1 text-[13px] leading-relaxed text-ink/85">{current.detail}</p>
        </div>

        {/* Step progress bar */}
        <div className="flex items-center gap-1.5">
          {steps.map((s, i) => (
            <button
              key={s.step}
              type="button"
              aria-label={`Go to step ${s.step}`}
              onClick={() => {
                setPlaying(false)
                setStepIdx(i)
              }}
              className={`h-1.5 flex-1 cursor-pointer rounded-full transition-all duration-300 ${i < stepIdx
                  ? 'bg-primary/60'
                  : i === stepIdx
                    ? 'bg-primary'
                    : 'bg-line hover:bg-line-strong'
                }`}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
