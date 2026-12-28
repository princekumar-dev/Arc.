import type { ReactNode } from 'react'

/* ── Progress ring ────────────────────────────────────────── */

export function ProgressRing({
  value,
  size = 132,
  stroke = 11,
  label = 'complete',
  children,
}: {
  value: number
  size?: number
  stroke?: number
  label?: string
  children?: ReactNode
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = c * (1 - value / 100)
  return (
    <span className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-surface-strong)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(0.16,1,0.3,1)' }}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        {children ?? (
          <>
            <span className="font-editorial text-[32px] leading-none tracking-[-0.03em] text-ink">{value}%</span>
            <span className="num mt-1 text-[10.5px] uppercase tracking-[0.06em] text-muted">{label}</span>
          </>
        )}
      </span>
      <span className="sr-only">{`${value}% ${label}`}</span>
    </span>
  )
}

/* ── Line series with hairline grid ───────────────────────── */

export interface SeriesPoint {
  label: string
  you: number
  classAvg?: number
}

export function LineSeries({
  data,
  height = 190,
  min = 0,
  max = 100,
  showLegend = true,
  markerLabel,
}: {
  data: SeriesPoint[]
  height?: number
  min?: number
  max?: number
  showLegend?: boolean
  markerLabel?: string
}) {
  if (!data || data.length === 0) {
    return (
      <div
        className="flex w-full items-center justify-center rounded-control border border-dashed border-line bg-surface-soft/40 px-4 text-center"
        style={{ height }}
      >
        <p className="text-[13px] text-muted">
          No progress data yet — start an objective to track daily completion.
        </p>
      </div>
    )
  }

  const w = 640
  const padX = 36
  const padTop = 18
  const padBottom = 26
  const innerW = w - padX * 2
  const innerH = height - padTop - padBottom

  const x = (i: number) => padX + (innerW * i) / Math.max(1, data.length - 1)
  const y = (v: number) => padTop + innerH * (1 - (v - min) / (max - min))

  const path = (key: 'you' | 'classAvg') =>
    data
      .filter((d) => d[key] !== undefined)
      .map((d) => `${data.indexOf(d) === 0 ? 'M' : 'L'}${x(data.indexOf(d)).toFixed(1)},${y(d[key] as number).toFixed(1)}`)
      .join(' ')

  const youPath = path('you')
  const avgPath = data.some((d) => d.classAvg !== undefined) ? path('classAvg') : ''
  const areaPath = `${youPath} L${x(data.length - 1).toFixed(1)},${(padTop + innerH).toFixed(1)} L${padX},${(padTop + innerH).toFixed(1)} Z`
  const last = data[data.length - 1]

  const gridLines = [0, 0.5, 1].map((t) => ({
    y: padTop + innerH * t,
    v: Math.round(max - (max - min) * t),
  }))

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${w} ${height}`}
        className="w-full"
        style={{ height }}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Weekly progress. Latest ${last.you} percent${last.classAvg !== undefined ? `, class average ${last.classAvg} percent` : ''}.`}
      >
        <defs>
          <linearGradient id="nn-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.16" />
            <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {gridLines.map((g) => (
          <g key={g.v}>
            <line
              x1={padX}
              x2={w - padX}
              y1={g.y}
              y2={g.y}
              stroke="var(--color-line)"
              strokeWidth="1"
              strokeDasharray={g.v === min ? '0' : '3 4'}
            />
            <text
              x={padX - 8}
              y={g.y + 3.5}
              textAnchor="end"
              className="num"
              fontSize="10"
              fill="var(--color-muted)"
            >
              {g.v}%
            </text>
          </g>
        ))}

        <path d={areaPath} fill="url(#nn-area)" />

        {avgPath ? (
          <path
            d={avgPath}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="2"
            strokeDasharray="5 5"
            strokeLinecap="round"
          />
        ) : null}

        <path
          d={youPath}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {data.map((d, i) => (
          <circle
            key={d.label}
            cx={x(i)}
            cy={y(d.you)}
            r={i === data.length - 1 ? 4.5 : 2.5}
            fill={i === data.length - 1 ? 'var(--color-primary)' : 'var(--color-surface-elevated)'}
            stroke="var(--color-primary)"
            strokeWidth="2"
          />
        ))}

        {data.map((d, i) => (
          <text
            key={d.label}
            x={x(i)}
            y={height - 7}
            textAnchor="middle"
            className="num"
            fontSize="10.5"
            fill="var(--color-muted)"
          >
            {d.label}
          </text>
        ))}

        {markerLabel ? (
          <g>
            <rect
              x={x(data.length - 1) - 46}
              y={Math.max(4, y(last.you) - 30)}
              width="46"
              height="21"
              rx="10"
              fill="var(--color-primary)"
            />
            <text
              x={x(data.length - 1) - 23}
              y={Math.max(4, y(last.you) - 30) + 14.5}
              textAnchor="middle"
              className="num"
              fontSize="10.5"
              fill="var(--color-on-primary)"
            >
              {markerLabel}
            </text>
          </g>
        ) : null}
      </svg>

      {showLegend ? (
        <div className="mt-3 flex flex-wrap items-center gap-5 text-[12.5px] text-muted">
          <span className="inline-flex items-center gap-2">
            <span className="h-[2.5px] w-5 rounded-full bg-primary" aria-hidden="true" />
            Your progress
          </span>
          {avgPath ? (
            <span className="inline-flex items-center gap-2">
              <span
                className="h-[2.5px] w-5 rounded-full [background-image:repeating-linear-gradient(90deg,var(--color-accent)_0_5px,transparent_5px_9px)]"
                aria-hidden="true"
              />
              Class average
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/* ── Mastery bars ─────────────────────────────────────────── */

export function MasteryBars({
  rows,
}: {
  rows: { topic: string; mastery: number }[]
}) {
  const barColors = ['bg-primary', 'bg-accent', 'bg-success', 'bg-ink/75']
  return (
    <ul className="space-y-4">
      {rows.map((r, i) => (
        <li key={r.topic}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[14px] font-medium text-ink">{r.topic}</span>
            <span className="num text-[13px] text-muted">{r.mastery}%</span>
          </div>
          <div
            className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-strong"
            role="img"
            aria-label={`${r.topic} mastery ${r.mastery} percent`}
          >
            <div
              className={`h-full rounded-full transition-[width] duration-700 ease-out-expo ${barColors[i % barColors.length]}`}
              style={{ width: `${r.mastery}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}

/* ── Compact bar column (reports) ─────────────────────────── */

export function MiniBars({
  data,
  height = 96,
}: {
  data: { label: string; value: number }[]
  height?: number
}) {
  const max = Math.max(...data.map((d) => d.value), 1)
  return (
    <div className="flex items-end gap-2.5" style={{ height }} role="img" aria-label="Tasks completed per day this week">
      {data.map((d) => (
        <div key={d.label} className="flex flex-1 flex-col items-center gap-2">
          <div
            className="w-full rounded-t-[6px] bg-primary/85 transition-[height] duration-700 ease-out-expo hover:bg-primary"
            style={{ height: `${Math.max(8, (d.value / max) * (height - 26))}px` }}
            title={`${d.label}: ${d.value} tasks`}
          />
          <span className="num text-[10.5px] text-muted">{d.label}</span>
        </div>
      ))}
    </div>
  )
}

/* ── Thin task progress bar ───────────────────────────────── */

export function TaskBar({ value, live = false }: { value: number; live?: boolean }) {
  return (
    <div
      className="h-1.5 w-full overflow-hidden rounded-full bg-surface-strong"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full rounded-full ${live ? 'bg-primary' : 'bg-ink/70'} transition-[width] duration-500 ease-out-expo`}
        style={{ width: `${value}%` }}
      />
    </div>
  )
}

export const ProgressBar = TaskBar
