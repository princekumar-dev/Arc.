import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Bot,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  Flag,
  GraduationCap,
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
import {
  agentStatus,
  agentTasks,
  approvals,
  decisions,
  demoNote,
  queueCounts,
  tasksToday,
} from '../../lib/data'
import type { TaskStatus } from '../../lib/data'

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
  const [calloutApproved, setCalloutApproved] = useState(false)
  const [resolved, setResolved] = useState<Record<string, string>>({})

  const running = agentTasks.filter((a) => a.state === 'running').length
  const waitingAgent = agentTasks.find((a) => a.state === 'waiting')
  const pendingDecisions = decisions.filter((d) => d.state === 'pending').length + approvals.length
  const pendingApproval = approvals[0]

  const decisionOutcome = (id: string, state: string) => {
    if (state === 'pending' && !resolved[id]) {
      return (
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status="pending" />
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setResolved((r) => ({ ...r, [id]: 'Approved' }))}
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
      <p className="text-[12.5px] text-muted">{demoNote}</p>

      <PageHeader
        title="Agent Control Center"
        description="Supervise your autonomous learning agents — what they're doing, what they've decided, and what needs you."
        action={
          <Link to="/app/approvals">
            <Button variant="secondary">
              Open approvals
              <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </Link>
        }
      />

      {/* ── Headline numbers ─────────────────────────────────── */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <StatBlock
            label="Active agents"
            value={running}
            sub={`of ${agentTasks.length} configured`}
            icon={<Bot size={18} />}
            tone="blue"
          />
        </Card>
        <Card className="p-5">
          <StatBlock
            label="Completed today"
            value={queueCounts.completed}
            sub={`${tasksToday} tasks planned for today`}
            icon={<CheckCircle2 size={18} />}
            tone="success"
          />
        </Card>
        <Card className="p-5">
          <StatBlock
            label="Pending decisions"
            value={pendingDecisions}
            sub={`${approvals.length} approvals · ${decisions.filter((d) => d.state === 'pending').length} decision`}
            icon={<Flag size={18} />}
          />
        </Card>
        <Card className="p-5">
          <StatBlock
            label="Needs review"
            value={waitingAgent ? 1 : 0}
            sub={waitingAgent ? `${waitingAgent.agent} waiting to publish` : 'Nothing waiting'}
            icon={<ShieldCheck size={18} />}
          />
        </Card>
      </div>

      {/* ── Needs your decision ──────────────────────────────── */}
      <Card className="relative p-5 before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-primary before:rounded-l-card before:content-['']">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3.5">
            <GlyphPlate tone="warning" size={38}>
              <Flag size={17} />
            </GlyphPlate>
            <div className="min-w-0">
              <p className="text-[12.5px] font-bold uppercase tracking-wider text-primary">
                Needs your decision
              </p>
              <p className="mt-1.5 text-[15.5px] font-semibold leading-snug text-ink">
                {pendingApproval.action}: {pendingApproval.detail}
              </p>
              <p className="mt-1.5 max-w-[70ch] text-[13.5px] text-muted">
                {pendingApproval.context}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {calloutApproved ? (
                  <>
                    <StatusBadge status="completed" />
                    <span className="text-[13px] text-muted">
                      Approved — the agent continues from here.
                    </span>
                  </>
                ) : (
                  <>
                    <StatusBadge status="waiting_approval" />
                    <span className="num text-[12.5px] text-muted">
                      {pendingApproval.requestedLabel} · {pendingApproval.risk} action
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
          <Button size="sm" disabled={calloutApproved} onClick={() => setCalloutApproved(true)}>
            {calloutApproved ? 'Approved' : 'Approve'}
          </Button>
        </div>
      </Card>

      {/* ── Agent cards ──────────────────────────────────────── */}
      <div className="grid gap-5 sm:grid-cols-2">
        {agentTasks.map((a) => {
          const Icon = agentIcons[a.agent] ?? Bot
          return (
            <Card key={a.id} className="flex flex-col p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <GlyphPlate tone={stateTone[a.state]} size={36}>
                    <Icon size={16} />
                  </GlyphPlate>
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-ink">{a.agent}</p>
                    <p className="num mt-0.5 text-[12.5px] text-muted">{a.lastActive}</p>
                  </div>
                </div>
                <StatusBadge status={stateBadge[a.state]} />
              </div>

              <p className="mt-3.5 text-[13.5px] text-muted">{a.action}</p>

              <div className="mt-4 space-y-3.5 border-t border-line pt-4">
                {a.tasks.map((t) => (
                  <div key={t.label}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-[13px] text-ink">{t.label}</span>
                      <span className="num shrink-0 text-[12.5px] text-muted">{t.value}%</span>
                    </div>
                    <div className="mt-1.5">
                      <TaskBar value={t.value} live={a.state === 'running'} />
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
          subtitle={`Worker ${agentStatus.state.toLowerCase()} · ${agentStatus.since} · checkpoint ${agentStatus.checkpoint} · retries ${agentStatus.retriesUsed}/${agentStatus.retriesAllowed}`}
        />
        <div className="overflow-x-auto border-t border-line">
          <table className="w-full min-w-[720px] text-left">
            <thead>
              <tr className="border-b border-line text-[12px] font-semibold uppercase tracking-wider text-muted">
                <th scope="col" className="px-5 py-3">Time</th>
                <th scope="col" className="px-5 py-3">Agent</th>
                <th scope="col" className="px-5 py-3">Decision</th>
                <th scope="col" className="px-5 py-3">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {decisions.map((d) => (
                <tr key={d.id} className="transition-colors hover:bg-surface-soft">
                  <td className="num whitespace-nowrap px-5 py-3.5 text-[13px] text-muted">{d.time}</td>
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
        <div className="border-t border-line px-5 py-3.5">
          <p className="text-[12.5px] text-muted">
            Approving a decision only updates this demo — no agent is contacted.
          </p>
        </div>
      </Card>
    </div>
  )
}
