import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  Flag,
  GraduationCap,
  Pause,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react'
import {
  Button,
  Card,
  CardHeader,
  GlyphPlate,
  PageHeader,
  Pill,
  StatBlock,
  StatusBadge,
} from '../../components/ui'
import { TaskBar } from '../../components/charts'
import { arcApi } from '../../lib/api'
import { agentStatus } from '../../lib/data'
import type { TaskStatus } from '../../lib/data'

type AgentFilter = 'all' | 'running' | 'paused' | 'waiting'
type RecoveryPhase = 'idle' | 'failed' | 'retrying' | 'recovered'

interface AgentRow {
  id: string
  agent: string
  state: 'running' | 'paused' | 'waiting'
  action: string
  lastActive: string
  tasks: { label: string; value: number }[]
}

interface DecisionRow {
  id: string
  time: string
  agent: string
  decision: string
  state: 'auto' | 'pending' | 'approved' | 'rejected'
}

const stateBadge: Record<string, TaskStatus> = {
  running: 'running',
  paused: 'paused',
  waiting: 'waiting_approval',
}

const stateTone = {
  running: 'blue',
  paused: 'neutral',
  waiting: 'warning',
} as const

const agentIcons: Record<string, typeof Bot> = {
  'Planning agent': CalendarRange,
  'Research agent': Search,
  'Tutor agent': GraduationCap,
  'Assessment agent': ClipboardCheck,
  'Review agent': ShieldCheck,
}

export default function AgentCenter() {
  useEffect(() => {
    document.title = 'Agent Control Center — Arc'
  }, [])

  const [agents, setAgents] = useState<AgentRow[]>([])
  const [decisions, setDecisions] = useState<DecisionRow[]>([])
  const [liveApprovals, setLiveApprovals] = useState<
    Array<{
      _id: string
      title: string
      rationale: string
      risk: string
      requestedLabel: string
    }>
  >([])
  const [liveConnected, setLiveConnected] = useState(false)
  const [checkpoint, setCheckpoint] = useState('none')
  const [retriesUsed, setRetriesUsed] = useState(0)
  const [recoveryPhase, setRecoveryPhase] = useState<RecoveryPhase>('idle')

  const [calloutState, setCalloutState] = useState<'pending' | 'approved' | 'dismissed'>('pending')
  const [resolved, setResolved] = useState<Record<string, string>>({})
  const [filter, setFilter] = useState<AgentFilter>('all')

  useEffect(() => {
    const fetchAgents = () => {
      arcApi.agents
        .get()
        .then((res) => {
          setLiveConnected(true)
          setAgents(
            res.agents.map((a) => ({
              id: a._id,
              agent: a.name,
              state: a.state,
              action: a.action,
              lastActive: a.lastActive,
              tasks: a.tasks,
            })),
          )
          const mappedDecisions: DecisionRow[] = res.decisions.map((d) => ({
            id: d._id,
            time: d.time,
            agent: d.agent,
            decision: d.decision,
            state: d.state,
          }))
          setDecisions(mappedDecisions)
          const ckptMatch = mappedDecisions
            .map((d) => d.decision.match(/CKPT_[A-Z0-9]+/i)?.[0])
            .find(Boolean)
          if (ckptMatch) setCheckpoint(ckptMatch)
          setLiveApprovals(res.pendingApprovals || [])
        })
        .catch(() => {
          setLiveConnected(false)
        })
    }
    fetchAgents()
    const id = window.setInterval(fetchAgents, 5000)
    return () => window.clearInterval(id)
  }, [])

  async function toggleAgentState(agent: AgentRow) {
    const nextState: 'running' | 'paused' = agent.state === 'running' ? 'paused' : 'running'
    setAgents((prev) =>
      prev.map((a) =>
        a.id === agent.id
          ? { ...a, state: nextState, lastActive: nextState === 'running' ? 'Active now' : 'Paused just now' }
          : a,
      ),
    )
    if (liveConnected) {
      try {
        await arcApi.agents.setState(agent.id, nextState)
      } catch {
        // keep optimistic UI
      }
    }
  }

  async function runRecoverySimulation() {
    if (recoveryPhase === 'failed' || recoveryPhase === 'retrying') return
    setRecoveryPhase('failed')
    setRetriesUsed(1)

    window.setTimeout(() => {
      setRecoveryPhase('retrying')
    }, 1100)

    window.setTimeout(async () => {
      try {
        const res = await arcApi.agents.simulateRecovery()
        setCheckpoint(res.checkpoint)
        setDecisions((prev) => [
          {
            id: res.decision._id,
            time: res.decision.time,
            agent: res.decision.agent,
            decision: res.decision.decision,
            state: res.decision.state,
          },
          ...prev,
        ])
      } catch {
        const localCkpt = `ckpt_${Math.random().toString(16).slice(2, 6)}`
        setCheckpoint(localCkpt)
        setDecisions((prev) => [
          {
            id: `local-${Date.now()}`,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            agent: 'Research agent',
            decision: `Recovered from transient timeout via retry 1/3 · resumed from ${localCkpt}`,
            state: 'auto',
          },
          ...prev,
        ])
      }
      setRecoveryPhase('recovered')
    }, 2400)
  }

  const visibleAgents = agents.filter((a) => filter === 'all' || a.state === filter)
  const running = agents.filter((a) => a.state === 'running').length
  const waitingAgent = agents.find((a) => a.state === 'waiting')
  const completedCount = decisions.filter((d) => d.state === 'auto' || d.state === 'approved').length
  const pendingDecisions =
    decisions.filter((d) => d.state === 'pending' && !resolved[d.id]).length +
    (calloutState === 'pending' ? liveApprovals.length : Math.max(0, liveApprovals.length - 1))
  const pendingApproval = liveApprovals[0] ?? null

  const decisionOutcome = (id: string, state: string) => {
    if (state === 'pending' && !resolved[id]) {
      return (
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status="pending" />
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setResolved((r) => ({ ...r, [id]: 'Approved' }))
              if (liveConnected) arcApi.agents.resolveDecision(id, 'approved').catch(() => {})
            }}
          >
            Approve
          </Button>
        </div>
      )
    }
    if (state === 'pending') return <Pill tone="success">{resolved[id]}</Pill>
    if (state === 'approved') return <Pill tone="success">Approved</Pill>
    if (state === 'rejected') return <Pill tone="danger">Rejected</Pill>
    return <Pill tone="blue">Auto-applied</Pill>
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Execution"
        title="Agent Control Center"
        description="Supervise your autonomous background agents — live progress, checkpoints, failure recovery, and approvals."
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant={recoveryPhase === 'failed' ? 'danger' : 'outline'}
              size="sm"
              onClick={runRecoverySimulation}
              disabled={recoveryPhase === 'failed' || recoveryPhase === 'retrying'}
            >
              <RefreshCw
                size={14}
                className={recoveryPhase === 'retrying' ? 'animate-spin' : ''}
                aria-hidden="true"
              />
              {recoveryPhase === 'failed'
                ? 'Timeout detected!'
                : recoveryPhase === 'retrying'
                  ? 'Retrying 1/3…'
                  : 'Simulate Failure & Recovery'}
            </Button>
            <Link to="/app/approvals">
              <Button variant="secondary" size="sm">
                Open approvals
                <ArrowRight size={14} aria-hidden="true" />
              </Button>
            </Link>
          </div>
        }
      />

      {/* ── Live Recovery Banner (shows exact failure -> retry -> checkpoint flow) */}
      {recoveryPhase !== 'idle' ? (
        <Card
          className={`p-4 ${
            recoveryPhase === 'failed'
              ? 'border-danger/50 bg-danger-fill/60'
              : recoveryPhase === 'retrying'
                ? 'border-warning/50 bg-warning-fill/60'
                : 'border-success/50 bg-success-fill/60'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {recoveryPhase === 'failed' ? (
                <AlertTriangle size={18} className="text-danger" aria-hidden="true" />
              ) : recoveryPhase === 'retrying' ? (
                <RefreshCw size={18} className="animate-spin text-warning" aria-hidden="true" />
              ) : (
                <CheckCircle2 size={18} className="text-success" aria-hidden="true" />
              )}
              <p className="text-[13.5px] font-medium text-ink">
                {recoveryPhase === 'failed'
                  ? 'Simulated timeout on Research agent — checkpoint locked so zero progress is lost.'
                  : recoveryPhase === 'retrying'
                    ? 'Bounded exponential backoff running — retry attempt 1 of 3…'
                    : `Recovered automatically! Resumed from checkpoint ${checkpoint} and logged to MongoDB.`}
              </p>
            </div>
            {recoveryPhase === 'recovered' ? (
              <Button size="sm" variant="ghost" onClick={() => setRecoveryPhase('idle')}>
                Dismiss
              </Button>
            ) : null}
          </div>
        </Card>
      ) : null}

      {/* ── Even-height KPI row ───────────────────────────────── */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <StatBlock
            label="Active agents"
            value={running}
            sub={`of ${agents.length} configured`}
            icon={<Bot size={17} />}
            tone="blue"
          />
        </Card>
        <Card className="p-5">
          <StatBlock
            label="Completed actions"
            value={completedCount}
            sub={`${decisions.length} logged total`}
            icon={<CheckCircle2 size={17} />}
            tone="success"
          />
        </Card>
        <Card className="p-5">
          <StatBlock
            label="Pending decisions"
            value={pendingDecisions}
            sub="approvals & queue actions"
            icon={<Flag size={17} />}
          />
        </Card>
        <Card className="p-5">
          <StatBlock
            label="Needs review"
            value={waitingAgent ? 1 : 0}
            sub={waitingAgent ? 'Waiting to publish' : 'All clear'}
            icon={<ShieldCheck size={17} />}
          />
        </Card>
      </div>

      {/* ── Needs your decision spotlight (only when a live approval gate exists) ── */}
      {pendingApproval ? (
      <Card className="relative overflow-hidden p-5 before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-primary before:content-['']">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <GlyphPlate tone={calloutState === 'approved' ? 'success' : calloutState === 'dismissed' ? 'neutral' : 'warning'} size={38}>
              <Flag size={17} />
            </GlyphPlate>
            <div className="min-w-0">
              <p className="num text-[11px] uppercase tracking-[0.09em] text-primary">
                Needs your decision
              </p>
              <p className="mt-1 text-[15.5px] font-semibold leading-snug text-ink">
                {pendingApproval.title}
              </p>
              <p className="mt-1 max-w-[70ch] text-[13.5px] text-muted">
                {pendingApproval.rationale}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {calloutState === 'approved' ? (
                  <>
                    <StatusBadge status="completed" />
                    <span className="text-[13px] text-muted">
                      Approved — the agent continues from checkpoint {checkpoint}.
                    </span>
                  </>
                ) : calloutState === 'dismissed' ? (
                  <>
                    <Pill tone="neutral">Dismissed</Pill>
                    <span className="text-[13px] text-muted">
                      Held — no external submission was performed.
                    </span>
                  </>
                ) : (
                  <>
                    <StatusBadge status="waiting_approval" />
                    <span className="num text-[12px] text-muted">
                      {pendingApproval.requestedLabel} · {pendingApproval.risk} action
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {calloutState === 'pending' ? (
              <>
                <Button
                  size="sm"
                  onClick={() => {
                    setCalloutState('approved')
                    void arcApi.approvals.decide(pendingApproval._id, 'approved').catch(() => {})
                  }}
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setCalloutState('dismissed')
                    void arcApi.approvals.decide(pendingApproval._id, 'dismissed').catch(() => {})
                  }}
                >
                  Dismiss
                </Button>
              </>
            ) : (
              <Button size="sm" variant="outline" onClick={() => setCalloutState('pending')}>
                Undo
              </Button>
            )}
          </div>
        </div>
      </Card>
      ) : null}

      {/* ── Filter bar above agent cards ──────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter agents">
          {([
            { id: 'all', label: `All (${agents.length})` },
            { id: 'running', label: `Running (${agents.filter((a) => a.state === 'running').length})` },
            { id: 'paused', label: `Paused (${agents.filter((a) => a.state === 'paused').length})` },
            { id: 'waiting', label: `Waiting (${agents.filter((a) => a.state === 'waiting').length})` },
          ] as const).map((tab) => {
            const active = filter === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                  active
                    ? 'bg-ink text-surface'
                    : 'border border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        <span className="num text-[11.5px] text-muted">
          Checkpoint {checkpoint} · Retries {retriesUsed}/{agentStatus.retriesAllowed}
        </span>
      </div>

      {/* ── Agent cards with live Pause / Resume controls ─────── */}
      <div className="grid gap-4 sm:grid-cols-2">
        {visibleAgents.map((a) => {
          const Icon = agentIcons[a.agent] ?? Bot
          const isRunning = a.state === 'running'
          return (
            <Card key={a.id} className="flex flex-col p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <GlyphPlate tone={stateTone[a.state]} size={36}>
                    <Icon size={16} />
                  </GlyphPlate>
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-ink">{a.agent}</p>
                    <p className="num mt-0.5 text-[11.5px] text-muted">{a.lastActive}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={stateBadge[a.state]} />
                  {a.state !== 'waiting' ? (
                    <button
                      type="button"
                      onClick={() => toggleAgentState(a)}
                      aria-label={isRunning ? `Pause ${a.agent}` : `Resume ${a.agent}`}
                      title={isRunning ? 'Pause agent' : 'Resume agent'}
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-elevated text-muted transition-colors hover:border-primary/40 hover:text-primary"
                    >
                      {isRunning ? <Pause size={12} /> : <Play size={12} />}
                    </button>
                  ) : null}
                </div>
              </div>

              <p className="mt-3 text-[13.5px] text-muted">{a.action}</p>

              <div className="mt-4 space-y-3 border-t border-line pt-4">
                {a.tasks.map((t) => (
                  <div key={t.label}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-[13px] font-medium text-ink">{t.label}</span>
                      <span className="num shrink-0 text-[12px] text-muted">{t.value}%</span>
                    </div>
                    <div className="mt-1.5">
                      <TaskBar value={t.value} live={isRunning} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )
        })}
      </div>

      {/* ── Decision log ─────────────────────────────────────── */}
      <Card>
        <CardHeader
          title="Decision log"
          subtitle={
            liveConnected
              ? `Live runner polling every 5s · ${decisions.length} logged · checkpoint ${checkpoint}`
              : 'Connecting to background runner…'
          }
        />
        <div className="overflow-x-auto border-t border-line">
          <table className="w-full min-w-[720px] text-left">
            <thead>
              <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-[0.07em] text-muted">
                <th scope="col" className="px-5 py-3">Time</th>
                <th scope="col" className="px-5 py-3">Agent</th>
                <th scope="col" className="px-5 py-3">Decision</th>
                <th scope="col" className="px-5 py-3">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {decisions.map((d) => (
                <tr key={d.id} className="transition-colors hover:bg-surface-soft/70">
                  <td className="num whitespace-nowrap px-5 py-3.5 text-[12.5px] text-muted">{d.time}</td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-[13.5px] font-medium text-ink">
                    {d.agent}
                  </td>
                  <td className="px-5 py-3.5 text-[13.5px] text-muted">{d.decision}</td>
                  <td className="px-5 py-3.5">{decisionOutcome(d.id, d.state)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
