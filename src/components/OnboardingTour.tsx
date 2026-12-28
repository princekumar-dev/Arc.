import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bot,
  CalendarRange,
  Compass,
  Layers,
  Palette,
  RotateCcw,
  Search,
  ShieldCheck,
  Target,
  X,
} from 'lucide-react'
import { Button } from './ui'

interface TourProps {
  userKey: string
  forceOpen?: boolean
  onClose?: () => void
  onStartTask?: () => void
}

interface TourStep {
  id: string
  target?: string
  placement?: 'right' | 'bottom' | 'top' | 'left' | 'center'
  eyebrow: string
  title: string
  description: string
  tip?: string
  icon: typeof Compass
}

const STEPS: TourStep[] = [
  {
    id: 'welcome',
    placement: 'center',
    eyebrow: 'Welcome to Arc.',
    title: 'Your autonomous background task agent',
    description:
      'Give Arc a high-level objective once. Let’s take a quick 10-step spotlight tour of the essential features.',
    tip: 'Use ← / → arrow keys or Esc anytime.',
    icon: Compass,
  },
  {
    id: 'objective',
    target: '[data-tour="objective-creator"]',
    placement: 'bottom',
    eyebrow: 'Start here',
    title: 'Assign an autonomous objective',
    description:
      'Describe any goal in plain English or pick a template. Arc decomposes it into a validated dependency DAG and queues it in MongoDB.',
    tip: 'Press Ctrl + Enter inside the box to launch immediately.',
    icon: Target,
  },
  {
    id: 'agent-strip',
    target: '[data-tour="agent-strip"]',
    placement: 'bottom',
    eyebrow: 'Live execution',
    title: 'Monitor background progress',
    description:
      'Watch tasks advance, checkpoints persist, and transient failures recover automatically in real time.',
    icon: Bot,
  },
  {
    id: 'sidebar',
    target: '[data-tour="sidebar-nav"]',
    placement: 'right',
    eyebrow: 'Navigation',
    title: 'Workspace organized by lifecycle',
    description:
      'Switch smoothly between Execution, Context & Quality, and Oversight. Collapse the rail anytime into the bottom-left Arc logo dock.',
    icon: Layers,
  },
  {
    id: 'planner',
    target: '[data-tour="nav-planner"]',
    placement: 'right',
    eyebrow: 'Execution',
    title: 'Task Scheduler',
    description:
      'Manage deadlines, delayed runs, and dependency-ordered schedules across every active objective.',
    icon: CalendarRange,
  },
  {
    id: 'agent',
    target: '[data-tour="nav-agent"]',
    placement: 'right',
    eyebrow: 'Execution',
    title: 'Agent Center',
    description:
      'Pause or resume workers, inspect decision logs, and test Simulate Failure & Recovery.',
    icon: Bot,
  },
  {
    id: 'analytics',
    target: '[data-tour="nav-analytics"]',
    placement: 'right',
    eyebrow: 'Metrics',
    title: 'Evaluation Metrics',
    description:
      'Track all 5 PS09 criteria live: completion rate, recovery rate, scheduling accuracy, deadline SLA, and human interventions.',
    icon: BarChart3,
  },
  {
    id: 'approvals',
    target: '[data-tour="nav-approvals"]',
    placement: 'right',
    eyebrow: 'Oversight',
    title: 'Approval Gates',
    description:
      'Sensitive or external actions pause here with SHA-256 verification until you approve or dismiss them.',
    icon: ShieldCheck,
  },
  {
    id: 'search',
    target: '[data-tour="topbar-search"]',
    placement: 'bottom',
    eyebrow: 'Fast navigation',
    title: 'Quick Search',
    description:
      'Press ⌘K (or Ctrl+K) from anywhere to jump straight to any page, gate, or running task.',
    icon: Search,
  },
  {
    id: 'theme',
    target: '[data-tour="topbar-theme"]',
    placement: 'bottom',
    eyebrow: 'Personalize',
    title: 'Themes & fluid wave',
    description:
      'Toggle light and dark mode with the organic liquid wave. Open Settings → Appearance for all 6 gradient palettes and ambient drift.',
    icon: Palette,
  },
]

interface Rect {
  top: number
  left: number
  width: number
  height: number
}

const PAD = 8
const TOOLTIP_GAP = 14
const TOOLTIP_WIDTH = 360

function storageKey(userKey: string) {
  return `arc-tour-completed:${userKey || 'guest'}`
}

function getVisibleRect(selector?: string): Rect | null {
  if (!selector) return null
  const el = document.querySelector<HTMLElement>(selector)
  if (!el) return null
  const r = el.getBoundingClientRect()
  if (r.width === 0 || r.height === 0) return null
  return {
    top: r.top - PAD,
    left: r.left - PAD,
    width: r.width + PAD * 2,
    height: r.height + PAD * 2,
  }
}

export function OnboardingTour({ userKey, forceOpen = false, onClose, onStartTask }: TourProps) {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState(0)
  const [rect, setRect] = useState<Rect | null>(null)
  const [viewport, setViewport] = useState({ w: 1280, h: 720 })
  const [cardHeight, setCardHeight] = useState(250)
  const cardRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (forceOpen) {
      setStep(0)
      setOpen(true)
      return
    }
    try {
      const done = window.localStorage.getItem(storageKey(userKey)) === 'true'
      if (!done) setOpen(true)
    } catch {
      setOpen(true)
    }
  }, [userKey, forceOpen])

  const dismiss = useCallback(() => {
    try {
      window.localStorage.setItem(storageKey(userKey), 'true')
    } catch {
      // ignore storage errors
    }
    setOpen(false)
    onClose?.()
  }, [userKey, onClose])

  const finishAndFocus = useCallback(() => {
    dismiss()
    onStartTask?.()
  }, [dismiss, onStartTask])

  const current = STEPS[step]

  const measure = useCallback(() => {
    setViewport({ w: window.innerWidth, h: window.innerHeight })
    setRect(getVisibleRect(current.target))
    if (cardRef.current) {
      setCardHeight(cardRef.current.offsetHeight || 250)
    }
  }, [current.target])

  // Scroll target cleanly into view whenever step changes, then measure
  useLayoutEffect(() => {
    if (!open) return
    if (!current.target) {
      setViewport({ w: window.innerWidth, h: window.innerHeight })
      setRect(null)
      return
    }
    const el = document.querySelector<HTMLElement>(current.target)
    const isChrome =
      current.target.includes('topbar-') ||
      current.target.includes('sidebar-nav') ||
      current.target.includes('nav-')
    if (el && !isChrome) {
      const r = el.getBoundingClientRect()
      const offscreen = r.top < 64 || r.bottom > window.innerHeight - 40
      if (offscreen && r.height < window.innerHeight * 0.85) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    }
    measure()
    const t1 = window.setTimeout(measure, 180)
    const t2 = window.setTimeout(measure, 420)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [open, current.target, measure])

  useEffect(() => {
    if (!open) return
    window.addEventListener('resize', measure, { passive: true })
    window.addEventListener('scroll', measure, { passive: true, capture: true })
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [open, measure])

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') dismiss()
      else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        if (step < STEPS.length - 1) setStep((s) => s + 1)
        else finishAndFocus()
      } else if (e.key === 'ArrowLeft') {
        if (step > 0) setStep((s) => s - 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, step, dismiss, finishAndFocus])

  if (!open) return null

  const Icon = current.icon
  const isLast = step === STEPS.length - 1
  const isCentered = !rect || current.placement === 'center'

  // Smart clamped tooltip positioning relative to spotlight rect (zero offscreen clipping)
  const cardWidth = Math.min(TOOLTIP_WIDTH, viewport.w - 32)
  const estHeight = Math.min(cardHeight, viewport.h - 32)
  const margin = 16
  let cardStyle: React.CSSProperties = {}
  let arrowSide: 'left' | 'top' | 'bottom' | 'right' | null = null

  if (!isCentered && rect) {
    const pref = current.placement && current.placement !== 'center' ? current.placement : 'bottom'
    const spaceRight = viewport.w - (rect.left + rect.width) - margin
    const spaceLeft = rect.left - margin
    const spaceBottom = viewport.h - (rect.top + rect.height) - margin
    const spaceTop = rect.top - margin
    const needV = estHeight + TOOLTIP_GAP
    const needH = cardWidth + TOOLTIP_GAP

    let chosen: 'left' | 'right' | 'top' | 'bottom' | 'dock' = pref
    if (pref === 'right' && spaceRight < needH) {
      if (spaceLeft >= needH) chosen = 'left'
      else if (spaceBottom >= needV) chosen = 'bottom'
      else if (spaceTop >= needV) chosen = 'top'
      else chosen = 'dock'
    } else if (pref === 'left' && spaceLeft < needH) {
      if (spaceRight >= needH) chosen = 'right'
      else if (spaceBottom >= needV) chosen = 'bottom'
      else if (spaceTop >= needV) chosen = 'top'
      else chosen = 'dock'
    } else if (pref === 'bottom' && spaceBottom < needV) {
      if (spaceTop >= needV) chosen = 'top'
      else if (spaceRight >= needH) chosen = 'right'
      else if (spaceLeft >= needH) chosen = 'left'
      else chosen = 'dock'
    } else if (pref === 'top' && spaceTop < needV) {
      if (spaceBottom >= needV) chosen = 'bottom'
      else if (spaceRight >= needH) chosen = 'right'
      else if (spaceLeft >= needH) chosen = 'left'
      else chosen = 'dock'
    }

    if (chosen === 'right') {
      const idealTop = rect.top + rect.height / 2 - estHeight / 2
      const top = Math.max(margin, Math.min(viewport.h - estHeight - margin, idealTop))
      const left = Math.max(margin, Math.min(viewport.w - cardWidth - margin, rect.left + rect.width + TOOLTIP_GAP))
      cardStyle = { top, left, width: cardWidth }
      arrowSide = 'left'
    } else if (chosen === 'left') {
      const idealTop = rect.top + rect.height / 2 - estHeight / 2
      const top = Math.max(margin, Math.min(viewport.h - estHeight - margin, idealTop))
      const left = Math.max(margin, Math.min(viewport.w - cardWidth - margin, rect.left - cardWidth - TOOLTIP_GAP))
      cardStyle = { top, left, width: cardWidth }
      arrowSide = 'right'
    } else if (chosen === 'top') {
      const left = Math.max(margin, Math.min(viewport.w - cardWidth - margin, rect.left + rect.width / 2 - cardWidth / 2))
      const top = Math.max(margin, rect.top - TOOLTIP_GAP - estHeight)
      cardStyle = { top, left, width: cardWidth }
      arrowSide = 'bottom'
    } else if (chosen === 'bottom') {
      const left = Math.max(margin, Math.min(viewport.w - cardWidth - margin, rect.left + rect.width / 2 - cardWidth / 2))
      const top = Math.max(margin, Math.min(viewport.h - estHeight - margin, rect.top + rect.height + TOOLTIP_GAP))
      cardStyle = { top, left, width: cardWidth }
      arrowSide = 'top'
    } else {
      const dockWidth = Math.min(400, viewport.w - 32)
      const left = Math.max(margin, viewport.w - dockWidth - 20)
      const top = Math.max(margin, viewport.h - estHeight - 20)
      cardStyle = { top, left, width: dockWidth }
      arrowSide = null
    }
  }

  return (
    <div
      className="fixed inset-0 z-[90]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-tour-title"
    >
      {/* Dimmed backdrop / real cutout spotlight */}
      {isCentered ? (
        <div
          className="fixed inset-0 bg-black/55 backdrop-blur-[2px] transition-opacity duration-300"
          onClick={dismiss}
          aria-hidden="true"
        />
      ) : (
        <>
          <div className="fixed inset-0" onClick={dismiss} aria-hidden="true" />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed rounded-[14px] ring-2 ring-primary transition-[top,left,width,height] duration-350 ease-[cubic-bezier(0.16,1,0.3,1)]"
            style={{
              top: rect!.top,
              left: rect!.left,
              width: rect!.width,
              height: rect!.height,
              boxShadow:
                '0 0 0 9999px rgba(8, 15, 18, 0.56), 0 0 0 6px color-mix(in srgb, var(--color-primary) 26%, transparent)',
            }}
          />
        </>
      )}

      {/* Floating coachmark popover / intro card */}
      <div
        ref={cardRef}
        style={isCentered ? undefined : cardStyle}
        className={`fixed z-[91] rounded-2xl border border-line bg-surface-elevated shadow-lift transition-[top,left,transform,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isCentered
            ? 'left-1/2 top-1/2 w-[calc(100vw-2rem)] max-w-[460px] -translate-x-1/2 -translate-y-1/2'
            : ''
        }`}
      >
        {/* Subtle directional arrow */}
        {arrowSide === 'left' ? (
          <span
            aria-hidden="true"
            className="absolute -left-[7px] top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 rotate-45 border-b border-l border-line bg-surface-elevated"
          />
        ) : arrowSide === 'top' ? (
          <span
            aria-hidden="true"
            className="absolute -top-[7px] left-1/2 z-10 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-l border-t border-line bg-surface-elevated"
          />
        ) : arrowSide === 'bottom' ? (
          <span
            aria-hidden="true"
            className="absolute -bottom-[7px] left-1/2 z-10 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-b border-r border-line bg-surface-elevated"
          />
        ) : arrowSide === 'right' ? (
          <span
            aria-hidden="true"
            className="absolute -right-[7px] top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 rotate-45 border-r border-t border-line bg-surface-elevated"
          />
        ) : null}

        <div className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl">
          {/* Thin progress bar */}
          <div className="h-1 w-full overflow-hidden rounded-t-2xl bg-surface-soft">
            <div
              className="h-full bg-primary transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
              style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
            />
          </div>

          <button
            type="button"
            onClick={dismiss}
            aria-label="Close guided tour"
            className="absolute right-3.5 top-3.5 inline-flex h-7.5 w-7.5 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-muted transition-colors hover:border-line-strong hover:text-ink"
          >
            <X size={14} aria-hidden="true" />
          </button>

          <div className="p-5 sm:p-6">
            <div className="flex items-start gap-3 pr-7">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary-soft text-primary">
                <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="num text-[10px] uppercase tracking-[0.11em] text-primary">
                  {current.eyebrow} · {step + 1} / {STEPS.length}
                </p>
                <h2
                  id="onboarding-tour-title"
                  className="font-editorial mt-0.5 text-[21px] leading-snug text-ink"
                >
                  {current.title}
                </h2>
              </div>
            </div>

            <p className="mt-3 text-[13.5px] leading-relaxed text-muted">{current.description}</p>

            {current.tip ? (
              <p className="mt-3 rounded-control border border-line bg-surface px-3 py-2 text-[12px] text-ink/80">
                <span className="num mr-1.5 font-semibold uppercase tracking-[0.06em] text-primary">
                  Tip
                </span>
                {current.tip}
              </p>
            ) : null}

            <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-3.5">
              <div className="flex items-center gap-1" aria-label="Tour progress">
                {STEPS.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStep(idx)}
                    aria-label={`Go to step ${idx + 1}: ${s.title}`}
                    className={`h-1.5 cursor-pointer rounded-full transition-all duration-200 ${
                      idx === step ? 'w-5 bg-primary' : 'w-1.5 bg-line-strong hover:bg-primary/50'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                {step === 0 ? (
                  <button
                    type="button"
                    onClick={dismiss}
                    className="cursor-pointer px-2.5 py-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
                  >
                    Skip
                  </button>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setStep((s) => Math.max(0, s - 1))}
                  >
                    <ArrowLeft size={13} aria-hidden="true" />
                    Back
                  </Button>
                )}

                {isLast ? (
                  <Button size="sm" onClick={finishAndFocus}>
                    Start creating
                    <ArrowRight size={13} aria-hidden="true" />
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>
                    Next
                    <ArrowRight size={13} aria-hidden="true" />
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function ReplayTourButton({ onClick }: { onClick: () => void }) {
  return (
    <Button size="sm" variant="secondary" onClick={onClick}>
      <RotateCcw size={14} aria-hidden="true" />
      Quick tour
    </Button>
  )
}
