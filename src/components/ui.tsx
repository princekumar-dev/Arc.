import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import {
  Check,
  Clock,
  LoaderCircle,
  Pause,
  ShieldAlert,
  TriangleAlert,
  X,
} from 'lucide-react'
import type { TaskStatus } from '../lib/data'

/* ── Logo: Geometric Arc Emblem + Editorial Wordmark ── */

export function Logo({ size = 28, onDark = false }: { size?: number; onDark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
        <rect
          width="32"
          height="32"
          rx="8"
          fill={onDark ? 'var(--color-on-navy)' : 'var(--color-ink)'}
        />
        <circle
          cx="16"
          cy="16"
          r="9.2"
          fill="none"
          stroke={onDark ? 'var(--color-navy)' : 'var(--color-surface)'}
          strokeOpacity="0.24"
          strokeWidth="1.4"
        />
        <path
          d="M10.5 20.5 16 10l5.5 10.5"
          fill="none"
          stroke={onDark ? 'var(--color-navy)' : 'var(--color-surface)'}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12.2 17.4c1.3-1.4 2.5-2.1 3.8-2.1s2.5.7 3.8 2.1"
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="16" cy="10" r="2.2" fill="var(--color-primary)" />
      </svg>
      <span
        className={`translate-y-[2px] text-[22px] font-semibold leading-[0.85] tracking-[-0.03em] [font-family:var(--font-serif)] ${
          onDark ? 'text-on-navy' : 'text-ink'
        }`}
      >
        Arc<span className="text-primary">.</span>
      </span>
    </span>
  )
}

/* ── Button ───────────────────────────────────────────────── */

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'dark' | 'onDark'
type ButtonSize = 'sm' | 'md' | 'lg'

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-on-primary hover:bg-primary-press active:translate-y-px shadow-[0_1px_2px_rgba(20,20,19,0.14)]',
  dark:
    'bg-ink text-surface hover:opacity-90 active:translate-y-px shadow-[0_1px_2px_rgba(20,20,19,0.16)]',
  secondary:
    'bg-surface-soft text-ink border border-line hover:bg-surface-strong hover:border-line-strong',
  outline:
    'bg-surface-elevated text-ink border border-line-strong hover:border-ink/40 hover:bg-surface-soft',
  ghost: 'text-muted hover:text-ink hover:bg-surface-soft',
  onDark: 'bg-navy-soft text-on-navy border border-navy-line hover:bg-navy-line hover:border-on-navy-muted/40 hover:text-on-navy active:translate-y-px',
  danger: 'bg-danger text-white hover:opacity-90 active:translate-y-px',
}

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-[13.5px] gap-1.5',
  md: 'h-10.5 px-5 text-[14.5px] gap-2',
  lg: 'h-[50px] px-6.5 text-[15.5px] gap-2.5',
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
}) {
  return (
    <button
      {...rest}
      className={`inline-flex cursor-pointer items-center justify-center rounded-full font-medium leading-none transition-[background-color,border-color,color,transform,opacity] duration-150 ease-out-expo disabled:cursor-not-allowed disabled:opacity-45 disabled:pointer-events-none ${buttonVariants[variant]} ${buttonSizes[size]} ${className}`}
    >
      {children}
    </button>
  )
}

/* ── Status badge: colour never carries meaning alone ─────── */

const statusStyles: Record<
  TaskStatus,
  { label: string; className: string; dot: string; Icon: typeof Check }
> = {
  completed: { label: 'Completed', className: 'bg-success-fill text-success border border-success/15', dot: 'bg-success', Icon: Check },
  running: { label: 'Running', className: 'bg-primary-soft text-primary border border-primary/20', dot: 'bg-primary', Icon: LoaderCircle },
  pending: { label: 'Pending', className: 'bg-surface-soft text-muted border border-line', dot: 'bg-muted', Icon: Clock },
  queued: { label: 'Queued', className: 'bg-surface-soft text-muted border border-line', dot: 'bg-muted', Icon: Clock },
  waiting_approval: {
    label: 'Needs approval',
    className: 'bg-warning-fill text-warning border border-warning/20',
    dot: 'bg-warning',
    Icon: ShieldAlert,
  },
  retry_wait: { label: 'Retrying', className: 'bg-warning-fill text-warning border border-warning/20', dot: 'bg-warning', Icon: TriangleAlert },
  paused: { label: 'Paused', className: 'bg-surface-soft text-muted border border-line', dot: 'bg-muted', Icon: Pause },
  blocked: { label: 'Blocked', className: 'bg-warning-fill text-warning border border-warning/20', dot: 'bg-warning', Icon: TriangleAlert },
  failed: { label: 'Failed', className: 'bg-danger-fill text-danger border border-danger/20', dot: 'bg-danger', Icon: X },
  cancelled: { label: 'Cancelled', className: 'bg-surface-soft text-muted border border-line', dot: 'bg-muted', Icon: X },
}

export function StatusBadge({ status, className = '' }: { status: TaskStatus; className?: string }) {
  const s = statusStyles[status]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium ${s.className} ${className}`}
    >
      <s.Icon
        size={11.5}
        strokeWidth={2.4}
        className={status === 'running' ? 'animate-spin [animation-duration:1.6s]' : ''}
        aria-hidden="true"
      />
      {s.label}
    </span>
  )
}

export function Pill({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode
  tone?: 'neutral' | 'blue' | 'success' | 'warning' | 'danger' | 'accent'
  className?: string
}) {
  const tones = {
    neutral: 'bg-surface-soft text-muted border border-line',
    blue: 'bg-primary-soft text-primary border border-primary/20',
    accent: 'bg-accent-soft text-accent-deep border border-accent/20',
    success: 'bg-success-fill text-success border border-success/15',
    warning: 'bg-warning-fill text-warning border border-warning/20',
    danger: 'bg-danger-fill text-danger border border-danger/20',
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

/* ── Eyebrow kicker (editorial serif/mono hybrid) ─────────── */

export function Eyebrow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`num inline-flex items-center gap-2 rounded-full border border-line bg-surface-elevated px-3 py-1 text-[11px] uppercase tracking-[0.09em] text-muted ${className}`}
    >
      {children}
    </span>
  )
}

/* ── Card ─────────────────────────────────────────────────── */

export function Card({
  children,
  className = '',
  as: Tag = 'div',
}: {
  children: ReactNode
  className?: string
  as?: 'div' | 'section' | 'article'
}) {
  return (
    <Tag className={`nn-glass-card rounded-card ${className}`}>
      {children}
    </Tag>
  )
}

export function CardHeader({
  title,
  action,
  subtitle,
}: {
  title: ReactNode
  action?: ReactNode
  subtitle?: ReactNode
}) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 pt-5 pb-4">
      <div className="min-w-0">
        <h2 className="text-[15.5px] font-semibold tracking-[-0.015em] text-ink">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-[13.5px] text-muted">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

/* ── Glyph plate ──────────────────────────────────────────── */

export function GlyphPlate({
  children,
  tone = 'neutral',
  size = 34,
}: {
  children: ReactNode
  tone?: 'neutral' | 'blue' | 'success' | 'warning' | 'danger' | 'accent'
  size?: number
}) {
  const tones = {
    neutral: 'bg-surface-soft text-muted border border-line',
    blue: 'bg-primary text-on-primary',
    accent: 'bg-accent-soft text-accent-deep border border-accent/20',
    success: 'bg-success-fill text-success border border-success/15',
    warning: 'bg-warning-fill text-warning border border-warning/20',
    danger: 'bg-danger-fill text-danger border border-danger/20',
  }
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${tones[tone]}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {children}
    </span>
  )
}

/* ── Form field ───────────────────────────────────────────── */

export function Field({
  label,
  hint,
  error,
  icon,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string
  hint?: string
  error?: string
  icon?: ReactNode
}) {
  const invalid = Boolean(error)
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-ink">{label}</span>
      <span className="relative block">
        {icon ? (
          <span className="pointer-events-none absolute inset-y-0 left-0 flex w-10.5 items-center justify-center text-muted">
            {icon}
          </span>
        ) : null}
        <input
          {...rest}
          aria-invalid={invalid || undefined}
          className={`h-11 w-full rounded-control border bg-surface-elevated text-[14.5px] text-ink placeholder:text-muted/80 transition-colors duration-150 ${
            icon ? 'pl-10.5 pr-4' : 'px-3.5'
          } ${
            invalid
              ? 'border-danger focus:border-danger focus:ring-danger/20'
              : 'border-line hover:border-line-strong focus:border-primary focus:ring-primary/20'
          } focus:outline-none focus:ring-2`}
        />
      </span>
      {error ? (
        <span className="mt-1.5 block text-[12.5px] font-medium text-danger">{error}</span>
      ) : hint ? (
        <span className="mt-1.5 block text-[12.5px] text-muted">{hint}</span>
      ) : null}
    </label>
  )
}

/* ── Page header (editorial serif display heading) ────────── */

export function PageHeader({
  title,
  description,
  action,
  eyebrow,
}: {
  title: string
  description?: string
  action?: ReactNode
  eyebrow?: string
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="num mb-2 text-[11px] uppercase tracking-[0.09em] text-primary">{eyebrow}</p>
        ) : null}
        <h1 className="font-editorial text-[clamp(1.75rem,3vw,2.25rem)] font-normal leading-[1.08] tracking-[-0.03em] text-ink">
          {title}
        </h1>
        {description ? <p className="mt-1.5 text-[14.5px] text-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

/* ── Empty state ──────────────────────────────────────────── */

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span
        className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-line bg-surface-soft text-muted"
        aria-hidden="true"
      >
        {icon}
      </span>
      <p className="font-editorial mt-4 text-[19px] font-medium text-ink">{title}</p>
      <p className="mt-1.5 max-w-[46ch] text-[14px] text-muted">{body}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

/* ── Data label + mono value ──────────────────────────────── */

export function StatBlock({
  label,
  value,
  sub,
  icon,
  tone = 'neutral',
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  icon?: ReactNode
  tone?: 'neutral' | 'blue' | 'success' | 'accent'
}) {
  const tones = {
    neutral: 'text-ink',
    blue: 'text-primary',
    accent: 'text-accent-deep',
    success: 'text-success',
  }
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="num text-[11px] uppercase tracking-[0.07em] text-muted">{label}</p>
        <p className={`font-editorial mt-2 text-[34px] font-normal leading-none tracking-[-0.03em] ${tones[tone]}`}>
          {value}
        </p>
        {sub ? <p className="mt-2.5 text-[13px] text-muted">{sub}</p> : null}
      </div>
      {icon ? (
        <span
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface-soft text-muted"
          aria-hidden="true"
        >
          {icon}
        </span>
      ) : null}
    </div>
  )
}
