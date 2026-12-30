import { useEffect, useRef, useState } from 'react'
import { FastForward, TerminalSquare } from 'lucide-react'
import { RichMessage } from './RichMessage'

const THINKING_PHASES = [
  'Reading context & thread',
  'Structuring execution steps',
  'Checking edge cases & clarity',
  'Composing response',
]

export function ArcThinkingState() {
  const [phaseIdx, setPhaseIdx] = useState(0)
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const start = Date.now()
    const phaseTimer = window.setInterval(() => {
      setPhaseIdx((i) => (i + 1) % THINKING_PHASES.length)
    }, 1850)
    const tickTimer = window.setInterval(() => {
      setElapsed(Math.round((Date.now() - start) / 100) / 10)
    }, 100)
    return () => {
      window.clearInterval(phaseTimer)
      window.clearInterval(tickTimer)
    }
  }, [])

  return (
    <div className="relative overflow-hidden rounded-2xl border border-primary/25 bg-surface px-4.5 py-3.5 shadow-[0_2px_12px_color-mix(in_srgb,var(--color-primary)_10%,transparent)]">
      <style>{`
        @keyframes arcSweep {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(220%); }
        }
        @keyframes arcCaret {
          0%, 48% { opacity: 1; }
          52%, 100% { opacity: 0.2; }
        }
        @keyframes arcBreath {
          0%, 100% { transform: scale(1); opacity: 0.55; }
          50% { transform: scale(1.18); opacity: 0.18; }
        }
      `}</style>

      {/* Signature sweeping shimmer bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] overflow-hidden bg-primary/10">
        <div
          className="h-full w-1/2 bg-gradient-to-r from-transparent via-[var(--color-primary)] to-transparent"
          style={{ animation: 'arcSweep 1.6s cubic-bezier(0.45,0.05,0.55,0.95) infinite' }}
        />
      </div>

      <div className="flex items-center gap-3">
        {/* Breathing Arc emblem */}
        <div className="relative flex h-8 w-8 shrink-0 items-center justify-center">
          <span
            className="absolute inset-0 rounded-full bg-primary/25"
            style={{ animation: 'arcBreath 1.8s ease-in-out infinite' }}
            aria-hidden="true"
          />
          <span className="relative inline-flex h-7 w-7 items-center justify-center rounded-full border border-primary/35 bg-primary-soft text-primary">
            <TerminalSquare size={14} strokeWidth={1.9} aria-hidden="true" />
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold tracking-[-0.01em] text-ink">
              Arc is thinking
            </span>
            <span className="num rounded-full border border-primary/20 bg-primary-soft px-2 py-[1px] text-[10px] font-semibold text-primary">
              {elapsed.toFixed(1)}s
            </span>
          </div>
          <p
            key={phaseIdx}
            className="mt-0.5 truncate text-[12px] text-muted transition-opacity duration-300"
          >
            {THINKING_PHASES[phaseIdx]}…
          </p>
        </div>
      </div>
    </div>
  )
}

export function StreamingRichMessage({
  content,
  onProgress,
  onDone,
}: {
  content: string
  onProgress?: () => void
  onDone?: () => void
}) {
  const [cursor, setCursor] = useState(0)
  const doneCalled = useRef(false)
  const total = content.length

  useEffect(() => {
    setCursor(0)
    doneCalled.current = false
    if (total === 0) {
      onDone?.()
      return
    }

    // Smooth dynamic speed: completes in ~1.6s–4.2s regardless of message length
    const targetDurationMs = Math.min(4200, Math.max(1200, total * 9))
    const start = performance.now()
    let rafId = 0

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / targetDurationMs)
      // Gentle ease-out so the finish lands softly
      const eased = 1 - Math.pow(1 - t, 1.45)
      let nextIdx = Math.ceil(eased * total)
      // Snap forward slightly to a word boundary for buttery readability
      if (nextIdx < total) {
        const nextSpace = content.indexOf(' ', nextIdx)
        if (nextSpace !== -1 && nextSpace - nextIdx <= 8) {
          nextIdx = nextSpace + 1
        }
      }
      setCursor(nextIdx)
      onProgress?.()

      if (t < 1 && nextIdx < total) {
        rafId = requestAnimationFrame(tick)
      } else if (!doneCalled.current) {
        doneCalled.current = true
        setCursor(total)
        onDone?.()
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content, total])

  const isStreaming = cursor < total
  const visible = isStreaming ? content.slice(0, cursor) : content

  function skipToEnd() {
    setCursor(total)
    if (!doneCalled.current) {
      doneCalled.current = true
      onDone?.()
    }
  }

  return (
    <div>
      <style>{`
        @keyframes arcCaret {
          0%, 48% { opacity: 1; }
          52%, 100% { opacity: 0.18; }
        }
      `}</style>
      <RichMessage content={visible} />
      {isStreaming ? (
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span
              className="inline-block h-3.5 w-[5px] rounded-full bg-primary shadow-[0_0_8px_var(--color-primary)]"
              style={{ animation: 'arcCaret 0.75s ease-in-out infinite' }}
              aria-hidden="true"
            />
            <span className="num text-[10.5px] font-medium text-muted">Writing response…</span>
          </div>
          <button
            type="button"
            onClick={skipToEnd}
            className="num inline-flex cursor-pointer items-center gap-1 rounded-full border border-line bg-surface-elevated px-2.5 py-0.5 text-[10px] font-medium text-muted transition-colors hover:border-primary/40 hover:text-primary"
          >
            <FastForward size={10} aria-hidden="true" />
            Skip
          </button>
        </div>
      ) : null}
    </div>
  )
}
