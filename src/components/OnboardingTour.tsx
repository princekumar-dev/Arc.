import { useEffect, useState } from 'react'
import { ArrowRight, RotateCcw, X } from 'lucide-react'
import { Button } from './ui'

interface TourProps {
  userKey: string
  forceOpen?: boolean
  onClose?: () => void
  onStartTask?: () => void
}

interface TourStep {
  selector: string
  eyebrow: string
  title: string
  description: string
}

const STEPS: TourStep[] = [
  {
    selector: '#first-objective-card',
    eyebrow: 'Start here',
    title: 'Assign an Autonomous Objective',
    description:
      'Type any goal in plain English, pick a schedule and priority, and click Plan & Queue. Arc builds a dependency graph and executes each step with the LLM in the background.',
  },
  {
    selector: 'aside nav a[href="/app"]',
    eyebrow: 'Execution',
    title: 'Dashboard',
    description:
      'Your home screen: live agent status, active goal progress, next deadline, and the objective creator.',
  },
  {
    selector: 'aside nav a[href="/app/planner"]',
    eyebrow: 'Execution',
    title: 'Task Scheduler',
    description:
      'Manage deadlines, delayed jobs, and scheduled sessions for your objectives.',
  },
  {
    selector: 'aside nav a[href="/app/agent"]',
    eyebrow: 'Execution',
    title: 'Agent Center',
    description:
      'Monitor every background agent, pause or resume execution, read the live decision log, and test checkpoint recovery.',
  },
  {
    selector: 'aside nav a[href="/app/tutor"]',
    eyebrow: 'Execution',
    title: 'Agent Console',
    description:
      'Chat directly with the connected LLM (OpenRouter) in persistent multi-thread conversations saved to MongoDB.',
  },
  {
    selector: 'aside nav a[href="/app/documents"]',
    eyebrow: 'Context & Quality',
    title: 'Sources & Context',
    description:
      'Upload your own PDF, DOCX, or TXT files so Arc can extract key topics and store your workspace inputs.',
  },
  {
    selector: 'aside nav a[href="/app/assessments"]',
    eyebrow: 'Context & Quality',
    title: 'Checks & Validation',
    description:
      'Track verification checks, record scores, and validate output quality.',
  },
  {
    selector: 'aside nav a[href="/app/analytics"]',
    eyebrow: 'Context & Quality',
    title: 'Evaluation Metrics',
    description:
      'Real MongoDB-aggregated metrics: completion rate, recovery rate, scheduling correctness, deadline adherence, and human interventions.',
  },
  {
    selector: 'aside nav a[href="/app/approvals"]',
    eyebrow: 'Oversight',
    title: 'Approval Gates',
    description:
      'Sensitive or external actions pause here automatically with SHA-256 verification. Approve or dismiss only when Arc needs you.',
  },
  {
    selector: 'aside nav a[href="/app/reports"]',
    eyebrow: 'Oversight',
    title: 'Completion Reports',
    description:
      'Read the full step-by-step AI output inside View outcome, or download a formatted Markdown (.md) report.',
  },
  {
    selector: 'aside nav a[href="/app/settings"]',
    eyebrow: 'Oversight',
    title: 'Settings',
    description:
      'Configure autonomy level, notification preferences, appearance themes, and your account.',
  },
]

function storageKey(userKey: string) {
  return `arc-spotlight-tour-v2:${userKey || 'guest'}`
}

interface Rect {
  top: number
  left: number
  width: number
  height: number
}

export function OnboardingTour({ userKey, forceOpen = false, onClose, onStartTask }: TourProps) {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState(0)
  const [rect, setRect] = useState<Rect | null>(null)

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

  useEffect(() => {
    if (!open) return
    const current = STEPS[step]

    function measure() {
      const el = document.querySelector(current.selector) as HTMLElement | null
      if (!el) {
        setRect(null)
        return
      }
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) {
        setRect(null)
        return
      }
      const pad = 6
      setRect({
        top: Math.max(4, r.top - pad),
        left: Math.max(4, r.left - pad),
        width: Math.min(window.innerWidth - 8, r.width + pad * 2),
        height: r.height + pad * 2,
      })
    }

    measure()
    const t = window.setTimeout(measure, 220)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [open, step])

  function dismiss() {
    try {
      window.localStorage.setItem(storageKey(userKey), 'true')
    } catch {
      // ignore storage errors
    }
    setOpen(false)
    onClose?.()
  }

  function finishAndFocus() {
    dismiss()
    onStartTask?.()
  }

  if (!open) return null

  const current = STEPS[step]
  const isLast = step === STEPS.length - 1

  // Position tooltip beside or below the highlighted bounding box
  const tooltipStyle: React.CSSProperties = (() => {
    if (!rect || window.innerWidth < 768) {
      return {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
      }
    }
    const isSidebar = rect.left < 260 && rect.width < 320
    if (isSidebar) {
      return {
        top: Math.min(window.innerHeight - 260, Math.max(20, rect.top - 10)),
        left: Math.min(window.innerWidth - 360, rect.left + rect.width + 18),
      }
    }
    const belowTop = rect.top + rect.height + 16
    if (belowTop + 230 < window.innerHeight) {
      return {
        top: belowTop,
        left: Math.min(window.innerWidth - 360, Math.max(20, rect.left)),
      }
    }
    return {
      top: Math.max(20, rect.top - 230),
      left: Math.min(window.innerWidth - 360, Math.max(20, rect.left)),
    }
  })()

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-labelledby="tour-step-title">
      {/* Clickable dimmer */}
      <button
        type="button"
        aria-label="Close guided tour"
        onClick={dismiss}
        className="absolute inset-0 cursor-default bg-navy-deep/45"
      />

      {/* Moving spotlight bounding box */}
      {rect ? (
        <div
          className="pointer-events-none fixed rounded-xl border-2 border-primary shadow-[0_0_0_9999px_rgba(9,16,20,0.48),0_0_24px_color-mix(in_srgb,var(--color-primary)_55%,transparent)] transition-all duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          }}
        />
      ) : null}

      {/* Floating tooltip card */}
      <div
        className="fixed z-[81] w-[336px] max-w-[calc(100vw-24px)] rounded-2xl border border-line bg-surface-elevated p-5 shadow-lift transition-all duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={tooltipStyle}
      >
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close guided tour"
          className="absolute right-3.5 top-3.5 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-muted transition-colors hover:text-ink"
        >
          <X size={13.5} aria-hidden="true" />
        </button>

        <p className="num text-[10px] uppercase tracking-[0.1em] text-primary">
          {current.eyebrow} · {step + 1} / {STEPS.length}
        </p>
        <h3 id="tour-step-title" className="font-editorial mt-1 pr-6 text-[21px] leading-tight text-ink">
          {current.title}
        </h3>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{current.description}</p>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3.5">
          <button
            type="button"
            onClick={dismiss}
            className="cursor-pointer text-[12px] font-medium text-muted transition-colors hover:text-ink"
          >
            Skip
          </button>

          <div className="flex items-center gap-2">
            {step > 0 ? (
              <Button size="sm" variant="secondary" onClick={() => setStep((s) => Math.max(0, s - 1))}>
                Back
              </Button>
            ) : null}
            {isLast ? (
              <Button size="sm" onClick={finishAndFocus}>
                Start first task
                <ArrowRight size={13.5} aria-hidden="true" />
              </Button>
            ) : (
              <Button size="sm" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>
                Next
                <ArrowRight size={13.5} aria-hidden="true" />
              </Button>
            )}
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
