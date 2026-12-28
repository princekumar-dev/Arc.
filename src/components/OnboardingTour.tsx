import { useEffect, useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Workflow,
  X,
} from 'lucide-react'
import { Button } from './ui'

interface TourProps {
  userKey: string
  forceOpen?: boolean
  onClose?: () => void
  onStartTask?: () => void
}

const STEPS = [
  {
    eyebrow: 'Welcome to Arc.',
    title: 'Your autonomous background task agent',
    description:
      'Instead of prompting an AI step-by-step, give Arc a high-level objective. It plans the workflow, runs tasks in the background, saves checkpoints, and notifies you only when approval is needed.',
    icon: Sparkles,
    highlights: [
      { label: 'Task DAGs', detail: 'Breaks goals into dependency-ordered steps' },
      { label: 'Checkpoints', detail: 'Recovers cleanly from interruptions' },
      { label: 'Approval Gates', detail: 'Pauses before sensitive or external actions' },
    ],
  },
  {
    eyebrow: 'How it works',
    title: 'Everything you need in one workspace',
    description:
      'Track every run across your sidebar: schedule recurring or delayed jobs, inspect live agent activity, verify outputs, review approvals, and download completion reports.',
    icon: Workflow,
    highlights: [
      { label: 'Task Scheduler', detail: 'Manage deadlines & delayed workflows' },
      { label: 'Agent Center', detail: 'Pause, resume, or inspect live execution' },
      { label: 'Completion Reports', detail: 'Auto-generated summaries when goals finish' },
    ],
  },
  {
    eyebrow: 'Safety & oversight',
    title: 'You stay in control of sensitive actions',
    description:
      'Whenever a task involves sending, publishing, or finalizing an output, Arc pauses at an Approval Gate with SHA-256 verification. You only get notified when something actually needs you.',
    icon: ShieldCheck,
    highlights: [
      { label: 'Zero noise', detail: 'No fake or irrelevant notifications' },
      { label: 'Hash verified', detail: 'Approvals are cryptographically locked' },
      { label: 'Full audit trail', detail: 'Every autonomous decision is logged' },
    ],
  },
  {
    eyebrow: 'First step',
    title: 'Create your first objective',
    description:
      'Start right below in the "Assign an Autonomous Objective" card. Pick a template like Weekly Research Summary or type your own goal, then click Plan & Queue to launch the background agent.',
    icon: Compass,
    highlights: [
      { label: '1. Describe goal', detail: 'Use plain English or click a template chip' },
      { label: '2. Set schedule', detail: 'Run now, tomorrow, daily, or weekly' },
      { label: '3. Watch it run', detail: 'Arc validates the DAG and executes automatically' },
    ],
  },
] as const

function storageKey(userKey: string) {
  return `arc-tour-completed:${userKey || 'guest'}`
}

export function OnboardingTour({ userKey, forceOpen = false, onClose, onStartTask }: TourProps) {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState(0)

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
  const Icon = current.icon
  const isLast = step === STEPS.length - 1

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-navy-deep/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-tour-title"
    >
      <div className="relative w-full max-w-[560px] overflow-hidden rounded-2xl border border-line bg-surface-elevated shadow-lift">
        {/* Top accent bar */}
        <div className="h-1.5 w-full bg-surface-soft">
          <div
            className="h-full bg-primary transition-[width] duration-300"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>

        <button
          type="button"
          onClick={dismiss}
          aria-label="Close guided tour"
          className="absolute right-4 top-4 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-muted transition-colors hover:border-line-strong hover:text-ink"
        >
          <X size={15} aria-hidden="true" />
        </button>

        <div className="p-6 sm:p-7">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <div>
              <p className="num text-[10.5px] uppercase tracking-[0.1em] text-primary">
                {current.eyebrow} · Step {step + 1} of {STEPS.length}
              </p>
              <h2
                id="onboarding-tour-title"
                className="font-editorial mt-0.5 text-[25px] leading-tight text-ink"
              >
                {current.title}
              </h2>
            </div>
          </div>

          <p className="mt-4 text-[14.5px] leading-relaxed text-muted">{current.description}</p>

          <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
            {current.highlights.map((item) => (
              <div
                key={item.label}
                className="rounded-control border border-line bg-surface px-3.5 py-3"
              >
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 size={13} className="shrink-0 text-primary" aria-hidden="true" />
                  <p className="text-[12.5px] font-semibold text-ink">{item.label}</p>
                </div>
                <p className="mt-1 text-[11.5px] leading-snug text-muted">{item.detail}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <div className="flex items-center gap-1.5" aria-label="Tour progress">
              {STEPS.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setStep(idx)}
                  aria-label={`Go to step ${idx + 1}`}
                  className={`h-2 cursor-pointer rounded-full transition-all ${
                    idx === step ? 'w-6 bg-primary' : 'w-2 bg-line-strong hover:bg-primary/50'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              {step === 0 ? (
                <button
                  type="button"
                  onClick={dismiss}
                  className="cursor-pointer px-3 py-1.5 text-[12.5px] font-medium text-muted transition-colors hover:text-ink"
                >
                  Skip tour
                </button>
              ) : (
                <Button size="sm" variant="secondary" onClick={() => setStep((s) => Math.max(0, s - 1))}>
                  Back
                </Button>
              )}

              {isLast ? (
                <Button size="sm" onClick={finishAndFocus}>
                  Create my first task
                  <ArrowRight size={14} aria-hidden="true" />
                </Button>
              ) : (
                <Button size="sm" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>
                  Next
                  <ArrowRight size={14} aria-hidden="true" />
                </Button>
              )}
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
