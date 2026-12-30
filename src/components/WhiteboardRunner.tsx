import { useEffect, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Cpu,
  HardDrive,
  Pause,
  Play,
  RotateCcw,
  Terminal,
  X,
} from 'lucide-react'

export type TraceLocal = {
  name: string
  value: string
  changed?: boolean
}

export type TraceFrame = {
  id: string
  name: string
  line: number
  isActive: boolean
  locals: TraceLocal[]
  returnValue?: string
}

export type TraceHeapObj = {
  addr: string
  type: string
  size: number
  length: number
  labels: string[]
  entries: { k: string; v: string }[]
  mutated?: boolean
  status?: 'alloc' | 'updated' | 'live'
}

export type TraceStep = {
  step: number
  event: 'call' | 'line' | 'return' | 'exception'
  line: number
  source?: 'user' | 'entry'
  func: string
  note: string
  stack: TraceFrame[]
  heap: TraceHeapObj[]
  memoryBytes: number
  stdout: string
  changed: string[]
}

export type TraceResult = {
  ok: boolean
  lang: string
  entryCall?: string
  steps: TraceStep[]
  stdout: string
  returnValue?: string | null
  error?: string | null
  truncated?: boolean
  totalSteps: number
}

// Calm, readable tutor speeds
const SPEEDS = [
  { label: '0.5×', ms: 2000 },
  { label: '1×', ms: 1200 },
  { label: '2×', ms: 600 },
]

function eventBadgeStyle(event: TraceStep['event']) {
  if (event === 'call') return 'border-primary/35 bg-primary-soft text-primary'
  if (event === 'return') return 'border-ok/35 bg-ok-fill text-ok'
  if (event === 'exception') return 'border-danger/35 bg-danger-fill text-danger'
  return 'border-line bg-surface-soft text-muted'
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  return `${(bytes / 1024).toFixed(1)} KB`
}

function estimateScalarBytes(val: string): { bytes: number; kind: string } {
  if (/^-?\d+$/.test(val)) return { bytes: 28, kind: 'int' }
  if (/^-?\d+\.\d+/.test(val)) return { bytes: 24, kind: 'float' }
  if (val === 'True' || val === 'False') return { bytes: 28, kind: 'bool' }
  if (val === 'None') return { bytes: 16, kind: 'NoneType' }
  if (val.startsWith("'") || val.startsWith('"')) return { bytes: 49 + val.length, kind: 'str' }
  if (val.startsWith('fn ')) return { bytes: 144, kind: 'function' }
  if (val.startsWith('dict(')) return { bytes: 224, kind: 'dict ref' }
  if (val.startsWith('list(')) return { bytes: 88, kind: 'list ref' }
  return { bytes: 32, kind: 'object' }
}

function buildTutorExplanation(step: TraceStep): string {
  const active = step.stack.find((f) => f.isActive) ?? step.stack[step.stack.length - 1]
  const fnName = active ? active.name : step.func
  const changedVars = active ? active.locals.filter((l) => l.changed) : []
  const mutatedHeap = step.heap.find((h) => h.mutated)

  if (step.event === 'call') {
    const args = active?.locals.map((l) => `${l.name} = ${l.value}`).join(', ')
    return args
      ? `Pushed a new ${fnName}() frame onto the Call Stack with ${args}. Execution now jumps into this function while the caller waits.`
      : `Started executing ${fnName}() on the Call Stack. Local variables created here will appear in this frame.`
  }
  if (step.event === 'return') {
    const rv = active?.returnValue ?? 'None'
    return `${fnName}() finished and returned ${rv} back to its caller. This frame is now ready to pop off the Call Stack.`
  }
  if (step.event === 'exception') {
    return `Runtime error raised in ${fnName}(): ${step.note}. Check variable types or imports on line ${step.line}.`
  }
  if (mutatedHeap) {
    const lbl = mutatedHeap.labels[0] || mutatedHeap.type
    if (mutatedHeap.status === 'alloc') {
      return `Allocated a new ${mutatedHeap.type} (${lbl}) on the Heap at ${mutatedHeap.addr} taking ${formatBytes(mutatedHeap.size)}.`
    }
    return `Updated ${lbl} (${mutatedHeap.addr}) in memory — it now holds ${mutatedHeap.length} ${mutatedHeap.length === 1 ? 'item' : 'items'}.`
  }
  if (changedVars.length > 0) {
    const v = changedVars[0]
    return `Updated variable ${v.name} to ${v.value} inside ${fnName}() on line ${step.line}.`
  }
  return `Running line ${step.line} inside ${fnName}(): ${step.note}.`
}

export function WhiteboardRunner({
  trace,
  loading,
  hideClose = false,
  onActiveLineChange,
  onRerun,
  onClose,
}: {
  trace: TraceResult | null
  loading: boolean
  hideClose?: boolean
  onActiveLineChange: (line: number | null) => void
  onRerun: (entryCall: string) => void
  onClose: () => void
}) {
  const [stepIdx, setStepIdx] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speedIdx, setSpeedIdx] = useState(1) // 1× = 1200ms tutor pace
  const [entryDraft, setEntryDraft] = useState('')

  const steps = trace?.steps ?? []
  const current = steps[stepIdx] ?? null
  const isAtEnd = steps.length > 0 && stepIdx >= steps.length - 1

  // Reset & start smooth tutor playback when a fresh trace arrives
  useEffect(() => {
    if (!trace) return
    setEntryDraft(trace.entryCall || '')
    setStepIdx(0)
    setPlaying(trace.steps.length > 1)
  }, [trace])

  // Report active executing line up to code block highlighter
  useEffect(() => {
    if (!current || current.line < 1) {
      onActiveLineChange(null)
    } else {
      onActiveLineChange(current.line)
    }
  }, [current, onActiveLineChange])

  // Auto-advance timer at tutor speed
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
      <div className="flex min-h-[420px] items-center justify-center bg-surface-elevated/95 px-6 py-10">
        <div className="flex items-center gap-2.5 text-[13px] font-medium text-muted">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-primary" />
          Tracing execution &amp; memory allocation…
        </div>
      </div>
    )
  }

  if (!trace) return null

  // Combine heap bytes with active scalar stack objects so memory is never misleadingly 0 B
  const scalarItems =
    current?.stack.flatMap((frame) =>
      frame.locals
        .filter((l) => !l.value.startsWith('dict(') && !l.value.startsWith('list(') && !l.value.startsWith('set('))
        .map((l) => {
          const est = estimateScalarBytes(l.value)
          return {
            key: `${frame.id}:${l.name}`,
            frame: frame.name,
            name: l.name,
            value: l.value,
            bytes: est.bytes,
            kind: est.kind,
            changed: Boolean(l.changed),
          }
        }),
    ) ?? []

  const totalMemoryBytes =
    (current?.memoryBytes ?? 0) +
    scalarItems.reduce((sum, s) => sum + s.bytes, 0) +
    (current ? current.stack.length * 64 : 0) // frame overhead

  return (
    <div
      className="bg-surface text-ink"
      style={{
        backgroundImage:
          'radial-gradient(color-mix(in srgb, var(--color-primary) 14%, transparent) 1px, transparent 1px)',
        backgroundSize: '18px 18px',
      }}
    >
      {/* Top whiteboard toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface/92 px-4 py-2.5 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5.5 items-center gap-1.5 rounded-full border border-primary/30 bg-primary-soft px-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-primary">
            <Cpu size={11} aria-hidden="true" />
            Live Whiteboard
          </span>
          {current ? (
            <span className="num text-[11px] font-medium text-muted">
              Step {current.step} / {steps.length}
              {trace.truncated ? ' (capped)' : ''}
            </span>
          ) : null}
        </div>

        {/* Playback controls */}
        {steps.length > 0 ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setPlaying(false)
                setStepIdx(0)
              }}
              title="Reset"
              className="inline-flex h-7.5 w-7.5 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-elevated text-muted transition-colors hover:border-primary/40 hover:text-ink"
            >
              <RotateCcw size={12.5} />
            </button>
            <button
              type="button"
              disabled={stepIdx === 0}
              onClick={() => {
                setPlaying(false)
                setStepIdx((i) => Math.max(0, i - 1))
              }}
              title="Previous step"
              className="inline-flex h-7.5 w-7.5 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-elevated text-muted transition-colors hover:border-primary/40 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={13.5} />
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
              className="inline-flex h-7.5 cursor-pointer items-center gap-1 rounded-full bg-primary px-3.5 text-[11px] font-semibold text-on-primary transition-opacity hover:opacity-90"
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
              className="inline-flex h-7.5 w-7.5 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-elevated text-muted transition-colors hover:border-primary/40 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={13.5} />
            </button>
            <button
              type="button"
              onClick={() => setSpeedIdx((i) => (i + 1) % SPEEDS.length)}
              title="Playback speed"
              className="num ml-1 inline-flex h-7.5 cursor-pointer items-center rounded-full border border-line bg-surface-elevated px-2.5 text-[10.5px] font-semibold text-muted transition-colors hover:border-primary/40 hover:text-ink"
            >
              {SPEEDS[speedIdx].label}
            </button>
          </div>
        ) : null}

        {!hideClose ? (
          <button
            type="button"
            onClick={onClose}
            title="Close whiteboard"
            className="inline-flex h-7.5 w-7.5 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-elevated text-muted transition-colors hover:border-line-strong hover:text-ink"
          >
            <X size={13} />
          </button>
        ) : null}
      </div>

      {/* Entry call bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onRerun(entryDraft.trim())
        }}
        className="flex flex-wrap items-center gap-2 border-b border-line/80 bg-surface-soft/65 px-4 py-2"
      >
        <span className="num text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
          Entry
        </span>
        <input
          value={entryDraft}
          onChange={(e) => setEntryDraft(e.target.value)}
          placeholder="Optional call, e.g. fib(6)"
          className="num h-7 min-w-[160px] flex-1 rounded-full border border-line bg-surface-elevated px-3 text-[11.5px] text-ink outline-none transition-colors focus:border-primary"
        />
        <button
          type="submit"
          className="h-7 cursor-pointer rounded-full border border-primary/35 bg-primary-soft px-3 text-[11px] font-semibold text-primary transition-colors hover:bg-primary hover:text-on-primary"
        >
          Re-run
        </button>
      </form>

      {/* Scrubber slider */}
      {steps.length > 1 ? (
        <div className="border-b border-line/70 bg-surface/80 px-4 py-2">
          <input
            type="range"
            min={0}
            max={steps.length - 1}
            value={stepIdx}
            onChange={(e) => {
              setPlaying(false)
              setStepIdx(Number(e.target.value))
            }}
            aria-label="Execution step"
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-line accent-[var(--color-primary)]"
          />
        </div>
      ) : null}

      {/* Error banner if runtime failed */}
      {trace.error && steps.length === 0 ? (
        <div className="p-4 text-[12px] text-danger">
          <p className="num mb-1 text-[10px] font-semibold uppercase tracking-[0.08em]">
            Runtime Error
          </p>
          <pre className="num whitespace-pre-wrap rounded-lg border border-danger/25 bg-danger-fill px-3 py-2 text-[11.5px]">
            {trace.error}
          </pre>
        </div>
      ) : null}

      {/* Fixed-height whiteboard panels so boxes NEVER jump/fluctuate */}
      {current ? (
        <div className="space-y-3 p-4">
          {/* Calm Tutor Explanation Card (fixed min-height) */}
          <div className="min-h-[76px] rounded-xl border border-primary/25 bg-surface-elevated/95 px-3.5 py-2.5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`num shrink-0 rounded-full border px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.08em] ${eventBadgeStyle(current.event)}`}
                >
                  {current.event}
                </span>
                <span className="num text-[11.5px] font-semibold text-ink">
                  {current.func}() · Line {current.line > 0 ? current.line : 'entry'}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="num inline-flex items-center gap-1 rounded-full border border-line bg-surface-soft px-2 py-0.5 text-[10px] font-semibold text-muted">
                  <HardDrive size={10} className="text-primary" aria-hidden="true" />
                  {formatBytes(totalMemoryBytes)}
                </span>
                <span className="num rounded-full border border-line bg-surface-soft px-2 py-0.5 text-[10px] font-semibold text-muted">
                  {current.stack.length} {current.stack.length === 1 ? 'frame' : 'frames'}
                </span>
              </div>
            </div>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink/85">
              {buildTutorExplanation(current)}
            </p>
          </div>

          {/* Two-column FIXED-HEIGHT whiteboard panels: Call Stack | Memory & Heap */}
          <div className="grid gap-3 md:grid-cols-2">
            {/* Call Stack (fixed height + inner scroll) */}
            <div className="flex h-[248px] flex-col rounded-xl border border-line bg-surface-elevated/95 p-3 shadow-sm">
              <div className="mb-2 flex shrink-0 items-center justify-between">
                <span className="num text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                  Call Stack
                </span>
                <span className="num text-[10px] text-muted">
                  LIFO · {current.stack.length} active
                </span>
              </div>

              <div className="flex flex-1 flex-col-reverse gap-2 overflow-y-auto pr-1 [scrollbar-width:thin]">
                {current.stack.map((frame) => (
                  <div
                    key={frame.id}
                    className={`shrink-0 rounded-lg border px-3 py-2 transition-colors duration-200 ${frame.isActive
                        ? 'border-primary/45 bg-primary-soft/55'
                        : 'border-line bg-surface/80 opacity-85'
                      }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="num text-[11.5px] font-semibold text-ink">
                        {frame.isActive ? '▸ ' : ''}
                        {frame.name}()
                      </span>
                      <span className="num text-[10px] text-muted">line {frame.line}</span>
                    </div>

                    {frame.locals.length > 0 ? (
                      <div className="mt-1.5 space-y-1 border-t border-line/60 pt-1.5">
                        {frame.locals.map((loc) => (
                          <div
                            key={loc.name}
                            className={`flex items-center justify-between gap-2 rounded px-1.5 py-0.5 text-[11px] transition-colors ${loc.changed
                                ? 'bg-primary-soft font-semibold text-primary-strong'
                                : 'text-ink/85'
                              }`}
                          >
                            <span className="num font-medium">{loc.name}</span>
                            <span className="num truncate text-right">{loc.value}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="num mt-1 text-[10.5px] italic text-muted">no locals yet</p>
                    )}

                    {frame.returnValue !== undefined ? (
                      <div className="num mt-1.5 flex items-center justify-between rounded bg-ok-fill px-2 py-0.5 text-[10.5px] font-semibold text-ok">
                        <span>return</span>
                        <span>{frame.returnValue}</span>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>

            {/* Memory & Heap (fixed height + inner scroll + shows real scalar memory too!) */}
            <div className="flex h-[248px] flex-col rounded-xl border border-line bg-surface-elevated/95 p-3 shadow-sm">
              <div className="mb-2 flex shrink-0 items-center justify-between">
                <span className="num text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                  Memory &amp; Heap
                </span>
                <span className="num text-[10px] text-muted">
                  {current.heap.length + scalarItems.length} objects ·{' '}
                  {formatBytes(totalMemoryBytes)}
                </span>
              </div>

              <div className="flex-1 space-y-2 overflow-y-auto pr-1 [scrollbar-width:thin]">
                {/* Mutable Heap Objects (dict, list, set) */}
                {current.heap.map((obj) => (
                  <div
                    key={obj.addr}
                    className={`rounded-lg border px-3 py-2 transition-colors duration-200 ${obj.mutated
                        ? 'border-primary/50 bg-primary-soft/55'
                        : 'border-line bg-surface/85'
                      }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="num rounded bg-navy-soft px-1.5 py-0.5 text-[10px] font-bold text-primary">
                          {obj.addr}
                        </span>
                        <span className="num text-[11px] font-semibold text-ink">
                          {obj.type}
                        </span>
                        {obj.labels.length > 0 ? (
                          <span className="num text-[10px] text-muted">
                            ({obj.labels[0]})
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {obj.status === 'alloc' ? (
                          <span className="num rounded-full border border-ok/35 bg-ok-fill px-1.5 py-0.5 text-[9px] font-bold uppercase text-ok">
                            alloc
                          </span>
                        ) : obj.status === 'updated' ? (
                          <span className="num rounded-full border border-primary/35 bg-primary-soft px-1.5 py-0.5 text-[9px] font-bold uppercase text-primary">
                            updated
                          </span>
                        ) : null}
                        <span className="num text-[10px] text-muted">
                          {formatBytes(obj.size)}
                        </span>
                      </div>
                    </div>

                    {obj.entries.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1.5 border-t border-line/60 pt-2">
                        {obj.entries.map((entry, idx) => (
                          <div
                            key={`${entry.k}-${idx}`}
                            className="num inline-flex items-center overflow-hidden rounded-md border border-line bg-surface-elevated text-[11px]"
                          >
                            <span className="border-r border-line bg-surface-soft px-1.5 py-0.5 font-semibold text-muted">
                              {entry.k}
                            </span>
                            <span className="px-2 py-0.5 font-semibold text-ink">
                              {entry.v}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="num mt-1.5 text-[10.5px] italic text-muted">
                        empty {obj.type} ({obj.addr})
                      </p>
                    )}
                  </div>
                ))}

                {/* Live Stack / Scalar Values in Memory (always populated!) */}
                {scalarItems.length > 0 ? (
                  <div className="rounded-lg border border-line bg-surface/85 px-3 py-2">
                    <p className="num mb-1.5 text-[9.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                      Active Variables
                    </p>
                    <div className="space-y-1">
                      {scalarItems.map((s) => (
                        <div
                          key={s.key}
                          className={`num flex items-center justify-between gap-2 rounded px-1.5 py-1 text-[11px] transition-colors ${s.changed
                              ? 'bg-primary-soft font-semibold text-primary-strong'
                              : 'text-ink/85'
                            }`}
                        >
                          <span className="truncate">
                            <span className="font-semibold">{s.name}</span>{' '}
                            <span className="text-[10px] text-muted">({s.kind})</span>
                          </span>
                          <span className="shrink-0">
                            {s.value}{' '}
                            <span className="ml-1 text-[10px] text-muted">
                              · {formatBytes(s.bytes)}
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {current.heap.length === 0 && scalarItems.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center rounded-lg border border-dashed border-line bg-surface-soft/50 text-center">
                    <p className="text-[12px] font-medium text-muted">
                      Waiting for first allocation
                    </p>
                    <p className="num mt-0.5 text-[10px] text-muted/80">
                      variables, dicts, lists &amp; sets appear here live
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {/* Fixed-height Live Output console */}
          <div className="flex h-[92px] flex-col rounded-xl border border-line bg-navy/95 px-3.5 py-2.5 text-on-navy">
            <div className="mb-1 flex shrink-0 items-center justify-between">
              <span className="num inline-flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-on-navy-muted">
                <Terminal size={10.5} className="text-primary" aria-hidden="true" />
                Live Output
              </span>
              {trace.returnValue !== undefined && trace.returnValue !== null ? (
                <span className="num text-[10.5px] font-semibold text-primary">
                  return → {trace.returnValue}
                </span>
              ) : null}
            </div>
            <pre className="num flex-1 overflow-y-auto whitespace-pre-wrap text-[11.5px] leading-relaxed text-on-navy [scrollbar-width:thin]">
              {current.stdout
                ? current.stdout.trimEnd()
                : trace.error
                  ? `Error: ${trace.error}`
                  : 'Waiting for output…'}
            </pre>
          </div>
        </div>
      ) : null}
    </div>
  )
}
