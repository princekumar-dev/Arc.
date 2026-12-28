import { useEffect, useState } from 'react'

/**
 * Live animated autonomous learning DAG centerpiece for Arc.
 * Cycles smoothly through 6 real execution stages:
 *   0: planning   (Teal)    — parses objective & builds task graph
 *   1: executing  (Cobalt)  — live background worker generating notes
 *   2: error      (Crimson) — simulated model timeout + alarm badge + retry
 *   3: checkpoint (Emerald) — automatic recovery & checkpoint persisted
 *   4: approval   (Amber)   — pauses for human approval (clickable Approve/Reject!)
 *   5: approved   (Emerald) — goal hits 100%, or rejected shows red state
 */

type Stage = 'planning' | 'executing' | 'error' | 'checkpoint' | 'approval' | 'approved' | 'rejected'

interface StageConfig {
  color: string
  soft: string
  label: string
  activeCard: 0 | 1 | 2 | 3 | 4
  objPct: number
  objTasks: string
  execTitle: string
  execPct: number
  execBadge: string
  ckptId: string
  ckptSub: string
  healthText: string
  healthColor: string
}

const STAGE_ORDER: Stage[] = ['planning', 'executing', 'error', 'checkpoint', 'approval', 'approved']

const STAGE_META: Record<Stage, StageConfig> = {
  planning: {
    color: 'var(--color-primary)',
    soft: 'var(--color-primary-soft)',
    label: 'PLANNING',
    activeCard: 1,
    objPct: 38,
    objTasks: '3 of 8 tasks queued',
    execTitle: 'Queued for run',
    execPct: 12,
    execBadge: 'QUEUED',
    ckptId: 'ckpt_9f30 ready',
    ckptSub: 'graph validated · awaiting run',
    healthText: '0 FAILURES',
    healthColor: 'var(--color-success)',
  },
  executing: {
    color: 'var(--color-accent)',
    soft: 'var(--color-accent-soft)',
    label: 'RUNNING',
    activeCard: 2,
    objPct: 64,
    objTasks: '5 of 8 tasks complete',
    execTitle: 'Summary Notes',
    execPct: 78,
    execBadge: 'LIVE',
    ckptId: 'ckpt_9f31 pending',
    ckptSub: 'syncing step snapshots…',
    healthText: '0 FAILURES',
    healthColor: 'var(--color-success)',
  },
  error: {
    color: 'var(--color-danger)',
    soft: 'var(--color-danger-fill)',
    label: 'RETRYING',
    activeCard: 2,
    objPct: 64,
    objTasks: '5 of 8 · paused on retry',
    execTitle: 'Timeout · Retry 1/3',
    execPct: 78,
    execBadge: 'ALERT',
    ckptId: 'ckpt_9f31 locked',
    ckptSub: 'state protected on failure',
    healthText: '1 ALARM · RETRY',
    healthColor: 'var(--color-danger)',
  },
  checkpoint: {
    color: 'var(--color-success)',
    soft: 'var(--color-success-fill)',
    label: 'SAVED',
    activeCard: 3,
    objPct: 88,
    objTasks: '7 of 8 tasks complete',
    execTitle: 'Sources Synthesized',
    execPct: 100,
    execBadge: 'DONE',
    ckptId: 'ckpt_a40c saved',
    ckptSub: 'resumable · zero state loss',
    healthText: 'RECOVERED',
    healthColor: 'var(--color-success)',
  },
  approval: {
    color: 'var(--color-warning)',
    soft: 'var(--color-warning-fill)',
    label: 'APPROVAL',
    activeCard: 4,
    objPct: 92,
    objTasks: '7 of 8 · awaiting you',
    execTitle: 'Final Report Ready',
    execPct: 100,
    execBadge: 'READY',
    ckptId: 'ckpt_a40c verified',
    ckptSub: 'audit snapshot locked',
    healthText: 'NEEDS REVIEW',
    healthColor: 'var(--color-warning)',
  },
  approved: {
    color: 'var(--color-primary)',
    soft: 'var(--color-primary-soft)',
    label: 'COMPLETE',
    activeCard: 0,
    objPct: 100,
    objTasks: '8 of 8 tasks complete',
    execTitle: 'Submitted Safely',
    execPct: 100,
    execBadge: 'DONE',
    ckptId: 'ckpt_final saved',
    ckptSub: 'goal archived · report ready',
    healthText: 'ALL CLEAR',
    healthColor: 'var(--color-success)',
  },
  rejected: {
    color: 'var(--color-danger)',
    soft: 'var(--color-danger-fill)',
    label: 'REJECTED',
    activeCard: 4,
    objPct: 92,
    objTasks: 'Held for your edits',
    execTitle: 'Action Cancelled',
    execPct: 100,
    execBadge: 'HELD',
    ckptId: 'ckpt_a40c intact',
    ckptSub: 'no external action taken',
    healthText: 'REJECTED',
    healthColor: 'var(--color-danger)',
  },
}

const STAGE_DURATION_MS: Record<Stage, number> = {
  planning: 2500,
  executing: 2800,
  error: 2400,
  checkpoint: 2500,
  approval: 3200,
  approved: 2600,
  rejected: 2600,
}

export function HeroArt({ className = '' }: { className?: string }) {
  const ticks = Array.from({ length: 24 }, (_, i) => i * 15)
  const [stage, setStage] = useState<Stage>('executing')
  const [barTick, setBarTick] = useState(0)

  // Smooth autonomous state machine cycle
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) return

    const timer = window.setTimeout(() => {
      setStage((current) => {
        if (current === 'rejected') return 'planning'
        const idx = STAGE_ORDER.indexOf(current)
        return STAGE_ORDER[(idx + 1) % STAGE_ORDER.length]
      })
    }, STAGE_DURATION_MS[stage])

    return () => window.clearTimeout(timer)
  }, [stage])

  // Subtle dancing bars when executing
  useEffect(() => {
    if (stage !== 'executing') return
    const id = window.setInterval(() => setBarTick((t) => (t + 1) % 8), 260)
    return () => window.clearInterval(id)
  }, [stage])

  const meta = STAGE_META[stage]
  const isError = stage === 'error'
  const isRejected = stage === 'rejected'
  const isApproved = stage === 'approved'
  const isAllLit = isApproved

  const barHeights = [
    8 + ((barTick * 5) % 10),
    12 + ((barTick * 7 + 3) % 10),
    10 + ((barTick * 3 + 5) % 12),
    15 + ((barTick * 6) % 9),
    9 + ((barTick * 4 + 2) % 11),
  ]

  const pathColor = (card: 1 | 2 | 3 | 4) => {
    if (isAllLit) return 'var(--color-primary)'
    if (meta.activeCard === card) return meta.color
    return 'var(--color-line)'
  }

  const isPathActive = (card: 1 | 2 | 3 | 4) => isAllLit || meta.activeCard === card

  const cardStroke = (card: 1 | 2 | 3 | 4) => {
    if (isAllLit) return 'var(--color-primary)'
    if (meta.activeCard === card) return meta.color
    return 'var(--color-line)'
  }

  const cardStrokeWidth = (card: 1 | 2 | 3 | 4) =>
    isAllLit || meta.activeCard === card ? 1.8 : 1

  const execAccent = isError ? 'var(--color-danger)' : stage === 'executing' ? 'var(--color-accent-deep)' : 'var(--color-success)'
  const execSoft = isError ? 'var(--color-danger-fill)' : stage === 'executing' ? 'var(--color-accent-soft)' : 'var(--color-success-fill)'

  const approvalAccent = isApproved ? 'var(--color-success)' : isRejected ? 'var(--color-danger)' : 'var(--color-warning)'
  const approvalSoft = isApproved ? 'var(--color-success-fill)' : isRejected ? 'var(--color-danger-fill)' : 'var(--color-warning-fill)'

  return (
    <svg
      viewBox="0 0 640 500"
      className={className}
      role="img"
      aria-label={`Live Arc agent workflow currently in ${meta.label} state. Click Approve or Reject on card 4 to interact.`}
    >
      <defs>
        <radialGradient id="nn-hero-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.2" />
          <stop offset="48%" stopColor="var(--color-accent)" stopOpacity="0.1" />
          <stop offset="100%" stopColor="var(--color-surface)" stopOpacity="0" />
        </radialGradient>

        <radialGradient id="nn-core-fill" cx="35%" cy="28%" r="75%">
          <stop offset="0%" stopColor="var(--hero-core-a)" />
          <stop offset="100%" stopColor="var(--hero-core-b)" />
        </radialGradient>

        <filter id="nn-card-elev" x="-25%" y="-25%" width="150%" height="160%">
          <feDropShadow dx="0" dy="10" stdDeviation="14" floodColor="var(--color-ink)" floodOpacity="0.08" />
          <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="var(--color-ink)" floodOpacity="0.045" />
        </filter>

        <filter id="nn-core-elev" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="14" stdDeviation="18" floodColor="var(--color-primary-strong)" floodOpacity="0.26" />
        </filter>

        {/* Named paths for smooth travelling energy pulses */}
        <path id="dag-p1" d="M 218 128 C 254 128, 268 188, 286 210" />
        <path id="dag-p2" d="M 356 212 C 378 178, 392 146, 424 146" />
        <path id="dag-p3" d="M 284 288 C 260 326, 240 356, 212 364" />
        <path id="dag-p4" d="M 354 288 C 378 326, 398 358, 426 364" />
      </defs>

      {/* Ambient halo shifts color dynamically with active workflow stage */}
      <circle
        cx="320"
        cy="250"
        r="236"
        fill="url(#nn-hero-halo)"
        style={{ transition: 'fill 500ms ease' }}
      />

      {/* Architectural crosshair axes */}
      <g stroke="var(--color-line-strong)" strokeWidth="1" strokeDasharray="3 6" opacity="0.8">
        <line x1="320" y1="24" x2="320" y2="476" />
        <line x1="34" y1="250" x2="606" y2="250" />
      </g>

      {/* Slowly rotating outer orbital rings */}
      <g className="nn-orbit" style={{ transformOrigin: '320px 250px' }}>
        <circle cx="320" cy="250" r="196" fill="none" stroke="var(--color-line)" strokeWidth="1.2" />
        <circle
          cx="320"
          cy="250"
          r="150"
          fill="none"
          stroke={isError ? '#E2A2A2' : 'var(--color-line-strong)'}
          strokeWidth="1.15"
          strokeDasharray="5 8"
          style={{ transition: 'stroke 400ms ease' }}
        />
        <circle
          cx="516"
          cy="250"
          r="5"
          fill={meta.color}
          style={{ transition: 'fill 400ms ease' }}
        />
        <circle
          cx="516"
          cy="250"
          r="11"
          fill={meta.color}
          opacity="0.18"
          style={{ transition: 'fill 400ms ease' }}
        />
        <circle cx="170" cy="250" r="3.8" fill="var(--color-accent)" />
        <circle cx="320" cy="54" r="3.5" fill="var(--color-primary)" />
      </g>

      {/* Dynamic workflow DAG connectors */}
      <g fill="none" strokeLinecap="round">
        {/* Base tracks */}
        <use href="#dag-p1" stroke="var(--color-surface-strong)" strokeWidth="4" />
        <use href="#dag-p2" stroke="var(--color-surface-strong)" strokeWidth="4" />
        <use href="#dag-p3" stroke="var(--color-surface-strong)" strokeWidth="4" />
        <use href="#dag-p4" stroke="var(--color-surface-strong)" strokeWidth="4" />

        {/* Live colored strokes */}
        <use
          href="#dag-p1"
          stroke={pathColor(1)}
          strokeWidth={isPathActive(1) ? 2.6 : 1.5}
          style={{ transition: 'stroke 380ms ease, stroke-width 300ms ease' }}
        />
        <use
          href="#dag-p2"
          stroke={pathColor(2)}
          strokeWidth={isPathActive(2) ? 2.6 : 1.5}
          strokeDasharray={isError ? '5 4' : 'none'}
          style={{ transition: 'stroke 380ms ease, stroke-width 300ms ease' }}
        />
        <use
          href="#dag-p3"
          stroke={pathColor(3)}
          strokeWidth={isPathActive(3) ? 2.6 : 1.5}
          style={{ transition: 'stroke 380ms ease, stroke-width 300ms ease' }}
        />
        <use
          href="#dag-p4"
          stroke={pathColor(4)}
          strokeWidth={isPathActive(4) ? 2.6 : 1.5}
          strokeDasharray={stage === 'approval' ? '5 4' : 'none'}
          style={{ transition: 'stroke 380ms ease, stroke-width 300ms ease' }}
        />

        {/* Travelling flowing pulse ONLY on active connector(s) */}
        {isPathActive(1) ? (
          <circle r="4" fill={pathColor(1)}>
            <animateMotion dur="2.1s" repeatCount="indefinite">
              <mpath href="#dag-p1" />
            </animateMotion>
          </circle>
        ) : null}
        {isPathActive(2) ? (
          <circle r="4" fill={pathColor(2)}>
            <animateMotion dur={isError ? '1.1s' : '2s'} repeatCount="indefinite">
              <mpath href="#dag-p2" />
            </animateMotion>
          </circle>
        ) : null}
        {isPathActive(3) ? (
          <circle r="4" fill={pathColor(3)}>
            <animateMotion dur="2.1s" repeatCount="indefinite">
              <mpath href="#dag-p3" />
            </animateMotion>
          </circle>
        ) : null}
        {isPathActive(4) ? (
          <circle r="4" fill={pathColor(4)}>
            <animateMotion dur="2.2s" repeatCount="indefinite">
              <mpath href="#dag-p4" />
            </animateMotion>
          </circle>
        ) : null}
      </g>

      {/* Top telemetry chip (generous width — zero clipping!) */}
      <g filter="url(#nn-card-elev)">
        <rect x="256" y="42" width="128" height="26" rx="13" fill="var(--color-surface-elevated)" stroke="var(--color-line)" />
        <circle
          cx="272"
          cy="55"
          r="3.2"
          fill="#1F6F52"
          className="nn-pulse-soft"
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        />
        <text
          x="282"
          y="58.5"
          fontSize="9.5"
          fontWeight="600"
          letterSpacing="0.55"
          fill="var(--color-muted)"
          fontFamily="JetBrains Mono Variable, ui-monospace, monospace"
        >
          DAG · 8 NODES
        </text>
      </g>

      {/* Bottom dynamic status chip (shifts red on error / emerald on recovery) */}
      <g filter="url(#nn-card-elev)">
        <rect
          x="248"
          y="432"
          width="144"
          height="26"
          rx="13"
          fill={isError || isRejected ? '#FBEAEA' : 'var(--color-surface-elevated)'}
          stroke={isError || isRejected ? '#E2A2A2' : 'var(--color-line)'}
          style={{ transition: 'fill 350ms ease, stroke 350ms ease' }}
        />
        <circle
          cx="265"
          cy="445"
          r="3.2"
          fill={meta.healthColor}
          className="nn-pulse-soft"
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        />
        <text
          x="325"
          y="448.5"
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="600"
          letterSpacing="0.55"
          fill={meta.healthColor}
          fontFamily="JetBrains Mono Variable, ui-monospace, monospace"
          style={{ transition: 'fill 350ms ease' }}
        >
          {meta.healthText}
        </text>
      </g>

      {/* Central Agent Kernel — precision compass bezel glows with stage color */}
      <g filter="url(#nn-core-elev)" transform="translate(320 250)">
        <circle
          r="69"
          fill="var(--color-surface-elevated)"
          stroke={meta.color}
          strokeWidth={isError ? 2 : 1.4}
          strokeOpacity={isError ? 0.85 : 0.45}
          style={{ transition: 'stroke 380ms ease' }}
        />
        {ticks.map((deg) => (
          <line
            key={deg}
            x1="0"
            y1={deg % 90 === 0 ? -64 : -62}
            x2="0"
            y2="-58"
            stroke={deg % 90 === 0 ? meta.color : 'var(--color-line-strong)'}
            strokeWidth={deg % 90 === 0 ? '1.8' : '1'}
            transform={`rotate(${deg})`}
            style={{ transition: 'stroke 380ms ease' }}
          />
        ))}
        <circle r="53" fill="url(#nn-core-fill)" />
        <circle
          r="46"
          fill="none"
          stroke={meta.color}
          strokeOpacity="0.45"
          strokeWidth="1.2"
          style={{ transition: 'stroke 380ms ease' }}
        />

        {/* Geometric Arc mark */}
        <path
          d="M-17 11 L0 -19 L17 11"
          fill="none"
          stroke="#F8FAF9"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M-11 2 C-5.5 -5.5, 5.5 -5.5, 11 2"
          fill="none"
          stroke={isError || isRejected ? '#F47575' : isApproved || stage === 'checkpoint' ? '#52C093' : stage === 'approval' ? '#E8A33D' : 'var(--color-primary)'}
          strokeWidth="2.4"
          strokeLinecap="round"
          style={{ transition: 'stroke 380ms ease' }}
        />
        <circle
          cx="0"
          cy="-19"
          r="3.8"
          fill={isError || isRejected ? '#F47575' : isApproved || stage === 'checkpoint' ? '#52C093' : stage === 'approval' ? '#E8A33D' : 'var(--color-primary)'}
          className="nn-pulse-soft"
          style={{ transformBox: 'fill-box', transformOrigin: 'center', transition: 'fill 380ms ease' }}
        />
        <text
          y="29"
          textAnchor="middle"
          fontSize="8.2"
          fontWeight="600"
          letterSpacing="1.6"
          fill={isError || isRejected ? '#F7A4A4' : '#A9C2C6'}
          fontFamily="JetBrains Mono Variable, ui-monospace, monospace"
        >
          {meta.label}
        </text>
      </g>

      {/* ── Card 1: Top-Left — Objective (clickable to jump) ──── */}
      <g
        filter="url(#nn-card-elev)"
        transform="translate(20 74)"
        onClick={() => setStage('planning')}
        style={{ cursor: 'pointer' }}
      >
        <rect
          width="204"
          height="94"
          rx="16"
          fill="var(--color-surface-elevated)"
          stroke={cardStroke(1)}
          strokeWidth={cardStrokeWidth(1)}
          style={{ transition: 'stroke 380ms ease' }}
        />
        <circle
          cx="198"
          cy="54"
          r="4.5"
          fill={meta.activeCard === 1 ? 'var(--color-primary)' : 'var(--color-surface-elevated)'}
          stroke={isAllLit ? '#1F6F52' : 'var(--color-primary)'}
          strokeWidth="2"
        />

        <circle cx="26" cy="28" r="11" fill="var(--color-primary-soft)" />
        <circle cx="26" cy="28" r="4" fill="var(--color-primary)" />

        <text
          x="46"
          y="24"
          fontSize="9"
          fontWeight="600"
          letterSpacing="0.9"
          fill="var(--color-muted)"
          fontFamily="JetBrains Mono Variable, ui-monospace, monospace"
        >
          01 · OBJECTIVE
        </text>
        <text
          x="46"
          y="41"
          fontSize="13.5"
          fontWeight="600"
          fill="var(--color-ink)"
          fontFamily="Inter Variable, Inter, system-ui, sans-serif"
        >
          Weekly Report · 7d
        </text>

        <rect x="16" y="61" width="172" height="6" rx="3" fill="var(--color-surface-strong)" />
        <rect
          x="16"
          y="61"
          width={(172 * meta.objPct) / 100}
          height="6"
          rx="3"
          fill={isApproved ? '#1F6F52' : 'var(--color-primary)'}
          style={{ transition: 'width 650ms cubic-bezier(0.22,1,0.36,1), fill 380ms ease' }}
        />
        <text
          x="16"
          y="81"
          fontSize="9.5"
          fill="var(--color-muted)"
          fontFamily="JetBrains Mono Variable, ui-monospace, monospace"
        >
          {meta.objTasks}
        </text>
        <text
          x="188"
          y="81"
          textAnchor="end"
          fontSize="9.5"
          fontWeight="600"
          fill={isApproved ? '#1F6F52' : 'var(--color-primary)'}
          fontFamily="JetBrains Mono Variable, ui-monospace, monospace"
        >
          {meta.objPct}%
        </text>
      </g>

      {/* ── Card 2: Top-Right — Execute / Error Alarm State ───── */}
      <g
        filter="url(#nn-card-elev)"
        transform="translate(416 90)"
        onClick={() => setStage(isError ? 'checkpoint' : 'executing')}
        style={{ cursor: 'pointer' }}
      >
        <rect
          width="204"
          height="102"
          rx="16"
          fill={isError ? '#FFF7F7' : 'var(--color-surface-elevated)'}
          stroke={cardStroke(2)}
          strokeWidth={cardStrokeWidth(2)}
          style={{ transition: 'stroke 380ms ease, fill 380ms ease' }}
        />
        <circle
          cx="8"
          cy="56"
          r="4.5"
          fill={meta.activeCard === 2 ? execAccent : '#FFFFFF'}
          stroke={execAccent}
          strokeWidth="2"
        />

        <rect x="16" y="16" width="26" height="26" rx="8" fill={execSoft} style={{ transition: 'fill 350ms ease' }} />
        {isError ? (
          /* Red alarm exclamation mark on failure */
          <path
            d="M29 22.5v7m0 3.5h.01"
            fill="none"
            stroke="#C23030"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M23.5 29h11M29.5 23.5l5.5 5.5-5.5 5.5"
            fill="none"
            stroke={execAccent}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        <text
          x="50"
          y="25"
          fontSize="9"
          fontWeight="600"
          letterSpacing="0.9"
          fill={execAccent}
          fontFamily="JetBrains Mono Variable, ui-monospace, monospace"
        >
          {isError ? '02 · ALARM' : '02 · EXECUTE'}
        </text>
        <text
          x="50"
          y="42"
          fontSize="13.5"
          fontWeight="600"
          fill={isError ? '#E57373' : 'var(--color-ink)'}
          fontFamily="Inter Variable, Inter, system-ui, sans-serif"
        >
          {meta.execTitle}
        </text>

        <line x1="16" y1="56" x2="188" y2="56" stroke={isError ? '#F1D4D4' : '#E4EAE8'} strokeWidth="1" />

        {/* Live dancing equalizer bars */}
        <g transform="translate(16 66)">
          {barHeights.map((h, i) => (
            <rect
              key={i}
              x={i * 7}
              y={24 - (stage === 'executing' ? h : isError ? 6 : 16)}
              width="4"
              height={stage === 'executing' ? h : isError ? 6 : 16}
              rx="2"
              fill={isError ? '#D95353' : stage === 'executing' ? (i % 2 === 0 ? 'var(--color-accent)' : 'var(--color-primary)') : '#52A885'}
              style={{ transition: 'height 220ms ease, y 220ms ease, fill 350ms ease' }}
            />
          ))}
        </g>

        <text
          x="56"
          y="83"
          fontSize="10"
          fill={isError ? 'var(--color-danger)' : 'var(--color-muted)'}
          fontFamily="JetBrains Mono Variable, ui-monospace, monospace"
        >
          {isError ? 'retrying…' : `${meta.execPct}% done`}
        </text>

        {/* Properly spaced status pill — zero dot overlap */}
        <rect
          x="136"
          y="70"
          width="54"
          height="18"
          rx="9"
          fill={execSoft}
          stroke={isError ? '#E6B2B2' : stage === 'executing' ? '#C5DAEA' : '#BCE0D1'}
          style={{ transition: 'fill 350ms ease, stroke 350ms ease' }}
        />
        <circle
          cx="145"
          cy="79"
          r="2.2"
          fill={execAccent}
          className="nn-pulse-soft"
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        />
        <text
          x="151"
          y="82"
          textAnchor="start"
          fontSize="8.2"
          fontWeight="600"
          letterSpacing="0.35"
          fill={execAccent}
          fontFamily="JetBrains Mono Variable, ui-monospace, monospace"
        >
          {meta.execBadge}
        </text>
      </g>

      {/* ── Card 3: Bottom-Left — Checkpoint ──────────────────── */}
      <g
        filter="url(#nn-card-elev)"
        transform="translate(18 320)"
        onClick={() => setStage('checkpoint')}
        style={{ cursor: 'pointer' }}
      >
        <rect
          width="204"
          height="90"
          rx="16"
          fill={stage === 'checkpoint' ? '#F5FBF8' : 'var(--color-surface-elevated)'}
          stroke={cardStroke(3)}
          strokeWidth={cardStrokeWidth(3)}
          style={{ transition: 'stroke 380ms ease, fill 380ms ease' }}
        />
        <circle
          cx="194"
          cy="44"
          r="4.5"
          fill={meta.activeCard === 3 || isAllLit ? '#1F6F52' : '#FFFFFF'}
          stroke="#1F6F52"
          strokeWidth="2"
        />

        <circle cx="27" cy="29" r="11" fill="#E3F2EC" />
        <path
          d="M22.5 29l3 3 6-6"
          fill="none"
          stroke="#1F6F52"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <text
          x="46"
          y="25"
          fontSize="9"
          fontWeight="600"
          letterSpacing="0.9"
          fill="#1F6F52"
          fontFamily="JetBrains Mono Variable, ui-monospace, monospace"
        >
          03 · CHECKPOINT
        </text>
        <text
          x="46"
          y="42"
          fontSize="13.5"
          fontWeight="600"
          fill="var(--color-ink)"
          fontFamily="Inter Variable, Inter, system-ui, sans-serif"
        >
          {meta.ckptId}
        </text>

        <line x1="16" y1="56" x2="188" y2="56" stroke="#E4EAE8" strokeWidth="1" />

        <text
          x="16"
          y="74"
          fontSize="9.5"
          fill="var(--color-muted)"
          fontFamily="JetBrains Mono Variable, ui-monospace, monospace"
        >
          {meta.ckptSub}
        </text>
      </g>

      {/* ── Card 4: Bottom-Right — Approval / Reject (interactive!) */}
      <g filter="url(#nn-card-elev)" transform="translate(418 318)">
        <rect
          width="204"
          height="96"
          rx="16"
          fill={isApproved ? '#F5FBF8' : isRejected ? '#FFF7F7' : 'var(--color-surface-elevated)'}
          stroke={cardStroke(4)}
          strokeWidth={cardStrokeWidth(4)}
          style={{ transition: 'stroke 380ms ease, fill 380ms ease' }}
        />
        <circle
          cx="8"
          cy="46"
          r="4.5"
          fill={meta.activeCard === 4 || isAllLit ? approvalAccent : '#FFFFFF'}
          stroke={approvalAccent}
          strokeWidth="2"
        />

        <circle cx="27" cy="29" r="11" fill={approvalSoft} style={{ transition: 'fill 350ms ease' }} />
        {isApproved ? (
          <path
            d="M22.5 29l3 3 6-6"
            fill="none"
            stroke="#1F6F52"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : isRejected ? (
          <path
            d="M23.5 25.5l7 7m0-7l-7 7"
            fill="none"
            stroke="#C23030"
            strokeWidth="2"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M27 23.5v6.5m0 3.5h.01"
            fill="none"
            stroke="#B4690E"
            strokeWidth="2"
            strokeLinecap="round"
          />
        )}

        <text
          x="46"
          y="25"
          fontSize="9"
          fontWeight="600"
          letterSpacing="0.9"
          fill={approvalAccent}
          fontFamily="JetBrains Mono Variable, ui-monospace, monospace"
        >
          {isApproved ? '04 · APPROVED' : isRejected ? '04 · REJECTED' : '04 · APPROVAL'}
        </text>
        <text
          x="46"
          y="42"
          fontSize="13.5"
          fontWeight="600"
          fill={isRejected ? '#E57373' : 'var(--color-ink)'}
          fontFamily="Inter Variable, Inter, system-ui, sans-serif"
        >
          {isApproved ? 'Report Submitted' : isRejected ? 'Action Blocked' : 'Submit Final Report'}
        </text>

        {/* Interactive Approve button */}
        <g
          onClick={() => setStage('approved')}
          style={{ cursor: 'pointer' }}
        >
          <rect
            x="16"
            y="59"
            width="84"
            height="24"
            rx="12"
            fill={isApproved ? '#1F6F52' : 'var(--color-primary)'}
            style={{ transition: 'fill 300ms ease' }}
          />
          <text
            x="58"
            y="74.5"
            textAnchor="middle"
            fontSize="10"
            fontWeight="600"
            fill="var(--color-on-primary)"
            fontFamily="Inter Variable, Inter, system-ui, sans-serif"
          >
            {isApproved ? 'Approved ✓' : 'Approve'}
          </text>
        </g>

        {/* Interactive Reject button */}
        <g
          onClick={() => setStage('rejected')}
          style={{ cursor: 'pointer' }}
        >
          <rect
            x="108"
            y="59"
            width="80"
            height="24"
            rx="12"
            fill={isRejected ? '#C23030' : 'var(--color-surface-soft)'}
            stroke={isRejected ? '#C23030' : 'var(--color-danger)'}
            strokeOpacity={isRejected ? 1 : 0.4}
            style={{ transition: 'fill 300ms ease, stroke 300ms ease' }}
          />
          <text
            x="148"
            y="74.5"
            textAnchor="middle"
            fontSize="10"
            fontWeight="600"
            fill={isRejected ? '#FFFFFF' : 'var(--color-danger)'}
            fontFamily="Inter Variable, Inter, system-ui, sans-serif"
          >
            {isRejected ? 'Rejected' : 'Reject'}
          </text>
        </g>
      </g>
    </svg>
  )
}

/**
 * Compact geometric brand illustration for Auth split-screen panel.
 */
export function AuthIllustration({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 380 260" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="auth-core-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.28" />
          <stop offset="55%" stopColor="var(--color-accent)" stopOpacity="0.1" />
          <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
        </radialGradient>
        <path id="auth-arc-a" d="M84 184 Q 190 36 296 184" />
        <path id="auth-arc-b" d="M106 88 Q 190 218 274 88" />
      </defs>

      {/* Soft breathing ambient aura */}
      <circle
        cx="190"
        cy="130"
        r="116"
        fill="url(#auth-core-glow)"
        className="nn-pulse-soft"
        style={{ transformBox: 'fill-box', transformOrigin: 'center', animationDuration: '5.5s' }}
      />

      {/* Slowly orbiting architectural rings */}
      <g
        fill="none"
        stroke="var(--color-on-navy)"
        className="nn-orbit"
        style={{ transformOrigin: '190px 130px', animationDuration: '64s' }}
      >
        <circle cx="190" cy="130" r="104" strokeOpacity="0.18" strokeWidth="1" strokeDasharray="3 11" />
      </g>
      <g
        fill="none"
        stroke="var(--color-primary)"
        className="nn-orbit"
        style={{
          transformOrigin: '190px 130px',
          animationDuration: '42s',
          animationDirection: 'reverse',
        }}
      >
        <circle cx="190" cy="130" r="72" strokeOpacity="0.32" strokeWidth="1.2" strokeDasharray="6 8" />
      </g>

      {/* Static hairline outer ring for calm grounding */}
      <circle cx="190" cy="130" r="104" fill="none" stroke="var(--color-on-navy)" strokeOpacity="0.1" strokeWidth="1" />

      {/* Flowing arc trajectories */}
      <use
        href="#auth-arc-a"
        fill="none"
        stroke="var(--color-primary)"
        strokeOpacity="0.65"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <use
        href="#auth-arc-b"
        fill="none"
        stroke="var(--color-accent)"
        strokeOpacity="0.58"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Gentle gliding light pulses along both arcs */}
      <circle r="3.6" fill="var(--color-primary)" opacity="0.95">
        <animateMotion dur="5.2s" repeatCount="indefinite" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines="0.42 0 0.58 1">
          <mpath href="#auth-arc-a" />
        </animateMotion>
      </circle>
      <circle r="6" fill="var(--color-primary)" opacity="0.22">
        <animateMotion dur="5.2s" repeatCount="indefinite" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines="0.42 0 0.58 1">
          <mpath href="#auth-arc-a" />
        </animateMotion>
      </circle>

      <circle r="3.2" fill="var(--color-accent)" opacity="0.92">
        <animateMotion dur="6.4s" begin="-2.2s" repeatCount="indefinite" keyPoints="1;0" keyTimes="0;1" calcMode="spline" keySplines="0.42 0 0.58 1">
          <mpath href="#auth-arc-b" />
        </animateMotion>
      </circle>
      <circle r="5.5" fill="var(--color-accent)" opacity="0.2">
        <animateMotion dur="6.4s" begin="-2.2s" repeatCount="indefinite" keyPoints="1;0" keyTimes="0;1" calcMode="spline" keySplines="0.42 0 0.58 1">
          <mpath href="#auth-arc-b" />
        </animateMotion>
      </circle>

      {/* Central Arc core emblem with soft breathing ring */}
      <circle
        cx="190"
        cy="130"
        r="30"
        fill="none"
        stroke="var(--color-primary)"
        strokeOpacity="0.28"
        strokeWidth="1"
        className="nn-pulse-soft"
        style={{ transformBox: 'fill-box', transformOrigin: 'center', animationDuration: '4s' }}
      />
      <circle cx="190" cy="130" r="24" fill="var(--color-navy-soft)" stroke="var(--color-primary)" strokeWidth="1.6" />
      <path
        d="M180 137.5 L190 119 L200 137.5"
        fill="none"
        stroke="var(--color-on-navy)"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M183.1 132.2c2.3-2.5 4.6-3.7 6.9-3.7s4.6 1.2 6.9 3.7"
        fill="none"
        stroke="var(--color-primary)"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="190" cy="119" r="2.9" fill="var(--color-primary)" />

      {/* Staggered pulsing satellite nodes */}
      {[
        { cx: 84, cy: 184, fill: 'var(--color-primary)', r: 5, delay: '0s' },
        { cx: 296, cy: 184, fill: 'var(--color-accent)', r: 5, delay: '1.1s' },
        { cx: 106, cy: 88, fill: 'var(--color-success)', r: 4.5, delay: '2.2s' },
        { cx: 274, cy: 88, fill: 'var(--color-on-navy)', r: 4.5, delay: '3.1s' },
      ].map((n) => (
        <g key={`${n.cx}-${n.cy}`}>
          <circle
            cx={n.cx}
            cy={n.cy}
            r={n.r + 5}
            fill={n.fill}
            fillOpacity="0.16"
            className="nn-pulse-soft"
            style={{
              transformBox: 'fill-box',
              transformOrigin: 'center',
              animationDelay: n.delay,
              animationDuration: '4.4s',
            }}
          />
          <circle cx={n.cx} cy={n.cy} r={n.r} fill={n.fill} fillOpacity={n.fill === 'var(--color-on-navy)' ? 0.85 : 1} />
        </g>
      ))}
    </svg>
  )
}
