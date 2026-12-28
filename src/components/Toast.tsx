import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'

export type AlertTone = 'error' | 'warning' | 'success' | 'info'

interface ToastItem {
  id: number
  tone: AlertTone
  title: string
  message?: string
  duration: number
  closing?: boolean
}

interface ToastInput {
  title: string
  message?: string
  duration?: number
}

interface ToastContextValue {
  show: (tone: AlertTone, input: string | ToastInput) => void
  error: (input: string | ToastInput) => void
  warning: (input: string | ToastInput) => void
  success: (input: string | ToastInput) => void
  info: (input: string | ToastInput) => void
  dismiss: (id: number) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const toneStyles: Record<
  AlertTone,
  {
    border: string
    bg: string
    iconColor: string
    titleColor: string
    bodyColor: string
    accentBar: string
    Icon: typeof AlertCircle
  }
> = {
  error: {
    border: 'border-danger/30',
    bg: 'bg-danger-fill',
    iconColor: 'text-danger',
    titleColor: 'text-danger',
    bodyColor: 'text-danger/90',
    accentBar: 'bg-danger',
    Icon: AlertCircle,
  },
  warning: {
    border: 'border-warning/30',
    bg: 'bg-warning-fill',
    iconColor: 'text-warning',
    titleColor: 'text-warning',
    bodyColor: 'text-warning/90',
    accentBar: 'bg-warning',
    Icon: AlertTriangle,
  },
  success: {
    border: 'border-success/30',
    bg: 'bg-success-fill',
    iconColor: 'text-success',
    titleColor: 'text-success',
    bodyColor: 'text-success/90',
    accentBar: 'bg-success',
    Icon: CheckCircle2,
  },
  info: {
    border: 'border-primary/25',
    bg: 'bg-primary-soft',
    iconColor: 'text-primary',
    titleColor: 'text-primary-strong',
    bodyColor: 'text-ink/80',
    accentBar: 'bg-primary',
    Icon: Info,
  },
}

function normalizeInput(input: string | ToastInput): ToastInput {
  return typeof input === 'string' ? { title: input } : input
}

export function Alert({
  tone = 'error',
  title,
  message,
  onDismiss,
  className = '',
}: {
  tone?: AlertTone
  title: string
  message?: string
  onDismiss?: () => void
  className?: string
}) {
  const s = toneStyles[tone]
  const Icon = s.Icon

  return (
    <div
      role={tone === 'error' || tone === 'warning' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className={`relative flex items-start gap-2.5 overflow-hidden rounded-control border px-3.5 py-2.5 ${s.border} ${s.bg} ${className}`}
    >
      <span className={`absolute inset-y-0 left-0 w-[3px] ${s.accentBar}`} aria-hidden="true" />
      <Icon size={16} className={`mt-0.5 shrink-0 ${s.iconColor}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className={`text-[13px] font-semibold leading-snug ${s.titleColor}`}>{title}</p>
        {message ? (
          <p className={`mt-0.5 text-[12.5px] leading-relaxed ${s.bodyColor}`}>{message}</p>
        ) : null}
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className={`-mr-1 -mt-0.5 shrink-0 cursor-pointer rounded-md p-1 opacity-70 transition-opacity hover:opacity-100 ${s.iconColor}`}
        >
          <X size={14} />
        </button>
      ) : null}
    </div>
  )
}

function ToastCard({
  item,
  onDismiss,
}: {
  item: ToastItem
  onDismiss: (id: number) => void
}) {
  const [paused, setPaused] = useState(false)
  const s = toneStyles[item.tone]
  const Icon = s.Icon

  useEffect(() => {
    if (paused || item.closing) return
    const timer = window.setTimeout(() => onDismiss(item.id), item.duration)
    return () => window.clearTimeout(timer)
  }, [item.id, item.duration, item.closing, paused, onDismiss])

  return (
    <div
      role={item.tone === 'error' || item.tone === 'warning' ? 'alert' : 'status'}
      aria-live={item.tone === 'error' ? 'assertive' : 'polite'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`pointer-events-auto relative flex w-full max-w-[360px] items-start gap-2.5 overflow-hidden rounded-control border bg-surface-elevated/95 px-3.5 py-3 shadow-lift backdrop-blur-md transition-all duration-300 ease-[var(--ease-expo)] ${s.border} ${
        item.closing
          ? 'translate-x-4 scale-95 opacity-0'
          : 'translate-x-0 scale-100 opacity-100'
      }`}
    >
      <span className={`absolute inset-y-0 left-0 w-[3.5px] ${s.accentBar}`} aria-hidden="true" />
      <span
        className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${s.bg} ${s.iconColor}`}
      >
        <Icon size={14} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-[13px] font-semibold leading-snug text-ink">{item.title}</p>
        {item.message ? (
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">{item.message}</p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label="Close notification"
        className="-mr-1 -mt-0.5 shrink-0 cursor-pointer rounded-md p-1 text-muted transition-colors hover:bg-surface-soft hover:text-ink"
      >
        <X size={14} />
      </button>
    </div>
  )
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const idRef = useRef(1)

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, closing: true } : t)))
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 280)
  }, [])

  const show = useCallback((tone: AlertTone, raw: string | ToastInput) => {
    const input = normalizeInput(raw)
    const id = idRef.current++
    const duration = input.duration ?? (tone === 'error' ? 5500 : 4000)
    setToasts((prev) => [...prev.slice(-3), { id, tone, title: input.title, message: input.message, duration }])
  }, [])

  const value = useMemo<ToastContextValue>(
    () => ({
      show,
      error: (input) => show('error', input),
      warning: (input) => show('warning', input),
      success: (input) => show('success', input),
      info: (input) => show('info', input),
      dismiss,
    }),
    [show, dismiss],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-label="Notifications"
        className="pointer-events-none fixed top-4 right-4 z-[120] flex w-[calc(100vw-2rem)] max-w-[360px] flex-col items-end gap-2.5 sm:top-5 sm:right-5"
      >
        {toasts.map((item) => (
          <ToastCard key={item.id} item={item} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider')
  }
  return ctx
}
